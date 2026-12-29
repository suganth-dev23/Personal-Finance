import {
  Transaction,
  Category,
  Budget,
  Investment,
  DreamGoal,
  Contact,
  SettlementRecord,
  RecurringPayment,
  RecurringPaymentLog,
  AIHealthReport,
  EmergencyFund,
  AISettings,
  Account,
} from '../types/finance';
import {
  ArrayStoreName,
  getCachedDB,
  persistDiff,
  persistDiffSync,
  saveAllToStore,
  saveSingleRecord,
} from '../utils/db';
import { PERSIST_MODE } from '../constants/uiFlags';
import type { FinanceEvent, FinanceEventListener, FinanceStore } from './types';

export const SESSION_TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab-${Math.random().toString(36).substring(2)}-${Date.now()}`;

let sharedBroadcastChannel: BroadcastChannel | null = null;
export function getSharedBroadcastChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedBroadcastChannel) {
    try {
      sharedBroadcastChannel = new BroadcastChannel('dhanveda-data');
    } catch {
      // Ignore BroadcastChannel restriction errors
    }
  }
  return sharedBroadcastChannel;
}

export function broadcastDataChange(store: string): void {
  try {
    getSharedBroadcastChannel()?.postMessage({
      type: 'data_changed',
      store,
      senderTabId: SESSION_TAB_ID,
      at: Date.now(),
    });
  } catch {
    // Ignore post errors
  }
}

// Pub/Sub Event Bus
const eventListeners = new Set<FinanceEventListener>();

export function subscribeFinanceEvent(listener: FinanceEventListener): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

export function emitFinanceEvent(event: FinanceEvent): void {
  eventListeners.forEach((listener) => {
    try {
      listener(event);
    } catch (err) {
      console.error('[FinanceStore] Event listener error:', err);
    }
  });
}

// Previous persisted snapshots for diff-based IDB writes
export interface PrevPersistedState {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  investments: Investment[];
  dreams: DreamGoal[];
  contacts: Contact[];
  settlements: SettlementRecord[];
  recurringPayments: RecurringPayment[];
  recurringPaymentLogs: RecurringPaymentLog[];
  aiReports: AIHealthReport[];
  accounts: Account[];
  emergencyFund: EmergencyFund;
  aiSettings: AISettings;
}

export const prevPersisted: PrevPersistedState = {
  transactions: [],
  categories: [],
  budgets: [],
  investments: [],
  dreams: [],
  contacts: [],
  settlements: [],
  recurringPayments: [],
  recurringPaymentLogs: [],
  aiReports: [],
  accounts: [],
  emergencyFund: { targetMonths: 6, monthlyExpenseBaseline: 50000, currentSaved: 0, contributions: [] },
  aiSettings: { provider: 'gemini', apiKey: '', model: 'gemini-2.5-flash' },
};

const pendingWrites = new Map<string, () => Promise<void>>();
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
const dirtyStores = new Set<string>();
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryBackoffMs = 1000;
let storeGetter: (() => FinanceStore) | null = null;
let storeSetter: ((partial: Partial<FinanceStore>) => void) | null = null;

export function bindStoreAccessors(
  get: () => FinanceStore,
  set: (partial: Partial<FinanceStore>) => void
): void {
  storeGetter = get;
  storeSetter = set;
}

function getArrayStoreItems(state: FinanceStore, storeName: ArrayStoreName): Array<{ id: string }> {
  return state[storeName];
}

function setPrevArrayStore<K extends ArrayStoreName>(storeName: K, items: PrevPersistedState[K]): void {
  prevPersisted[storeName] = items;
}

export function scheduleRetry(): void {
  if (retryTimer !== null) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  const delay = retryBackoffMs;
  retryBackoffMs = delay === 1000 ? 3000 : delay === 3000 ? 10000 : 30000;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    void retryAllDirty();
  }, delay);
}

export function scheduleArrayPersist<K extends ArrayStoreName>(
  storeName: K,
  items: PrevPersistedState[K],
  delayMs = 50
): void {
  const existingTimer = debounceTimers.get(storeName);
  if (existingTimer !== undefined) clearTimeout(existingTimer);

  const task = async () => {
    try {
      const prev = prevPersisted[storeName];
      let didChange = false;
      if (PERSIST_MODE === 'diff') {
        didChange = await persistDiff(storeName, prev, items);
      } else {
        await saveAllToStore(storeName, items);
        didChange = true;
      }
      setPrevArrayStore(storeName, items);
      dirtyStores.delete(storeName);
      if (didChange) broadcastDataChange(storeName);
      if (dirtyStores.size === 0) {
        retryBackoffMs = 1000;
        storeSetter?.({ saveError: null });
      }
    } catch (err: unknown) {
      console.error(`[FinanceStore] Failed saving ${storeName}:`, err);
      dirtyStores.add(storeName);
      storeSetter?.({ saveError: err instanceof Error ? err.message : 'Storage write failed' });
      scheduleRetry();
    }
  };

  pendingWrites.set(storeName, task);
  const timer = setTimeout(() => {
    debounceTimers.delete(storeName);
    pendingWrites.delete(storeName);
    void task();
  }, delayMs);
  debounceTimers.set(storeName, timer);
}

export function scheduleSinglePersist(
  storeName: 'emergencyFund' | 'aiSettings',
  data: EmergencyFund | AISettings,
  delayMs = 50
): void {
  const existingTimer = debounceTimers.get(storeName);
  if (existingTimer !== undefined) clearTimeout(existingTimer);

  const task = async () => {
    try {
      const prev = prevPersisted[storeName];
      if (JSON.stringify(prev) !== JSON.stringify(data)) {
        if (storeName === 'emergencyFund') {
          await saveSingleRecord('emergencyFund', { ...(data as EmergencyFund), id: 'current' });
          prevPersisted.emergencyFund = data as EmergencyFund;
        } else {
          await saveSingleRecord('aiSettings', { ...(data as AISettings), id: 'current' });
          prevPersisted.aiSettings = data as AISettings;
        }
        broadcastDataChange(storeName);
      }
      dirtyStores.delete(storeName);
      if (dirtyStores.size === 0) {
        retryBackoffMs = 1000;
        storeSetter?.({ saveError: null });
      }
    } catch (err: unknown) {
      console.error(`[FinanceStore] Failed saving ${storeName}:`, err);
      dirtyStores.add(storeName);
      storeSetter?.({ saveError: err instanceof Error ? err.message : 'Storage write failed' });
      scheduleRetry();
    }
  };

  pendingWrites.set(storeName, task);
  const timer = setTimeout(() => {
    debounceTimers.delete(storeName);
    pendingWrites.delete(storeName);
    void task();
  }, delayMs);
  debounceTimers.set(storeName, timer);
}

export function savePreferencesRecord(): void {
  const state = storeGetter?.();
  if (!state || !state.isInitialized) return;
  saveSingleRecord('userPreferences', {
    id: 'general',
    darkMode: state.darkMode,
    notRecurringTxIds: Array.from(state.notRecurringTxIds),
    updatedAt: new Date().toISOString(),
  }).catch((err: unknown) => {
    console.error('[FinanceStore] Failed saving userPreferences:', err);
  });
}

const ARRAY_STORES: readonly ArrayStoreName[] = [
  'transactions',
  'categories',
  'budgets',
  'investments',
  'dreams',
  'contacts',
  'settlements',
  'recurringPayments',
  'recurringPaymentLogs',
  'aiReports',
  'accounts',
];

export function flushPendingSync(): void {
  debounceTimers.forEach((timer) => clearTimeout(timer));
  debounceTimers.clear();

  const state = storeGetter?.();
  const cachedDB = getCachedDB();

  if (state && cachedDB) {
    for (const storeName of ARRAY_STORES) {
      const current = getArrayStoreItems(state, storeName);
      const prev = prevPersisted[storeName];
      if (current !== prev || pendingWrites.has(storeName) || dirtyStores.has(storeName)) {
        try {
          persistDiffSync(cachedDB, storeName, prev, current);
          if (current !== prev) broadcastDataChange(storeName);
          setPrevArrayStore(storeName, current as never);
          pendingWrites.delete(storeName);
          dirtyStores.delete(storeName);
        } catch (err: unknown) {
          console.error(`[FinanceStore] Sync flush failed for ${storeName}:`, err);
          dirtyStores.add(storeName);
          storeSetter?.({ saveError: err instanceof Error ? err.message : 'Storage write failed' });
        }
      }
    }

    if (
      (state.emergencyFund !== prevPersisted.emergencyFund ||
        pendingWrites.has('emergencyFund') ||
        dirtyStores.has('emergencyFund')) &&
      JSON.stringify(state.emergencyFund) !== JSON.stringify(prevPersisted.emergencyFund)
    ) {
      const em = state.emergencyFund;
      saveSingleRecord('emergencyFund', { ...em, id: 'current' })
        .then(() => {
          prevPersisted.emergencyFund = em;
          dirtyStores.delete('emergencyFund');
        })
        .catch(() => {
          dirtyStores.add('emergencyFund');
        });
      pendingWrites.delete('emergencyFund');
    } else {
      prevPersisted.emergencyFund = state.emergencyFund;
      pendingWrites.delete('emergencyFund');
    }

    if (
      (state.aiSettings !== prevPersisted.aiSettings ||
        pendingWrites.has('aiSettings') ||
        dirtyStores.has('aiSettings')) &&
      JSON.stringify(state.aiSettings) !== JSON.stringify(prevPersisted.aiSettings)
    ) {
      const ai = state.aiSettings;
      saveSingleRecord('aiSettings', { ...ai, id: 'current' })
        .then(() => {
          prevPersisted.aiSettings = ai;
          dirtyStores.delete('aiSettings');
        })
        .catch(() => {
          dirtyStores.add('aiSettings');
        });
      pendingWrites.delete('aiSettings');
    } else {
      prevPersisted.aiSettings = state.aiSettings;
      pendingWrites.delete('aiSettings');
    }
  }
}

export async function flushPendingPersistence(): Promise<void> {
  flushPendingSync();
  const tasks = Array.from(pendingWrites.values());
  pendingWrites.clear();
  if (tasks.length > 0) {
    await Promise.allSettled(tasks.map((fn) => fn()));
  }
}

export async function retryAllDirty(): Promise<void> {
  const state = storeGetter?.();
  if (!state || dirtyStores.size === 0) return;
  const targets = Array.from(dirtyStores);
  for (const name of targets) {
    if ((ARRAY_STORES as readonly string[]).includes(name)) {
      const storeName = name as ArrayStoreName;
      try {
        const current = getArrayStoreItems(state, storeName);
        await persistDiff(storeName, prevPersisted[storeName], current);
        setPrevArrayStore(storeName, current as never);
        dirtyStores.delete(storeName);
      } catch (err: unknown) {
        storeSetter?.({ saveError: err instanceof Error ? err.message : 'Storage write failed' });
        scheduleRetry();
      }
    } else if (name === 'emergencyFund') {
      try {
        await saveSingleRecord('emergencyFund', { ...state.emergencyFund, id: 'current' });
        prevPersisted.emergencyFund = state.emergencyFund;
        dirtyStores.delete('emergencyFund');
      } catch {
        scheduleRetry();
      }
    } else if (name === 'aiSettings') {
      try {
        await saveSingleRecord('aiSettings', { ...state.aiSettings, id: 'current' });
        prevPersisted.aiSettings = state.aiSettings;
        dirtyStores.delete('aiSettings');
      } catch {
        scheduleRetry();
      }
    }
  }
  if (dirtyStores.size === 0) {
    retryBackoffMs = 1000;
    storeSetter?.({ saveError: null });
  }
}

export function clearPersistenceTimers(): void {
  debounceTimers.forEach((timer) => clearTimeout(timer));
  debounceTimers.clear();
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

export function hasDirtyStores(): boolean {
  return dirtyStores.size > 0;
}
