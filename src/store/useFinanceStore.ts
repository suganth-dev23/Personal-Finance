import { create } from 'zustand';
import { migrateFromLocalStorage } from '../utils/db';
import { googleAuthService } from '../services/googleAuth';
import { driveSyncService } from '../services/driveSync';
import {
  bindStoreAccessors,
  clearPersistenceTimers,
  emitFinanceEvent,
  flushPendingSync,
  getSharedBroadcastChannel,
  hasDirtyStores,
  retryAllDirty,
  SESSION_TAB_ID,
} from './persistence';
import {
  computeCategorySpendingThisMonth,
  computeMonthlyMetrics,
  computeRecurringMetrics,
} from './selectors';
import { AppView, FinanceStore, VALID_APP_VIEWS } from './types';
import { createPreferencesSlice, applyCalmDOM, applyMotionDOM, applyPrivacyDOM } from './slices/preferencesSlice';
import { createUiSlice } from './slices/uiSlice';
import { createTransactionsSlice } from './slices/transactionsSlice';
import { createAccountsSlice } from './slices/accountsSlice';
import { createBudgetsSlice } from './slices/budgetsSlice';
import { createCategoriesSlice } from './slices/categoriesSlice';
import { createInvestmentsSlice } from './slices/investmentsSlice';
import { createPeopleSlice } from './slices/peopleSlice';
import { createRecurringSlice } from './slices/recurringSlice';
import { createGoalsSlice } from './slices/goalsSlice';
import { createAiSlice } from './slices/aiSlice';
import { createSyncSlice } from './slices/syncSlice';
import { PREF_KEYS } from '../utils/preferencesStorage';

export const useFinanceStore = create<FinanceStore>()((...args) => {
  const [set, get] = args;
  bindStoreAccessors(get, set);
  return {
    ...createPreferencesSlice(...args),
    ...createUiSlice(...args),
    ...createTransactionsSlice(...args),
    ...createAccountsSlice(...args),
    ...createBudgetsSlice(...args),
    ...createCategoriesSlice(...args),
    ...createInvestmentsSlice(...args),
    ...createPeopleSlice(...args),
    ...createRecurringSlice(...args),
    ...createGoalsSlice(...args),
    ...createAiSlice(...args),
    ...createSyncSlice(...args),
  };
});

export function initFinanceStore(): () => void {
  let active = true;
  const cleanups: Array<() => void> = [];

  // 1. Hash routing sync
  const handleHashChange = () => {
    const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase() as AppView;
    if ((VALID_APP_VIEWS as readonly string[]).includes(raw)) {
      if (useFinanceStore.getState().currentView !== raw) {
        useFinanceStore.setState({ currentView: raw });
      }
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    cleanups.push(() => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    });
  }

  // 1b. Cross-tab preferences sync
  const handleStorageSync = (e: StorageEvent) => {
    if (e.key === PREF_KEYS.PRIVACY) {
      const on = e.newValue === 'on';
      applyPrivacyDOM(on);
      useFinanceStore.setState({ privacyMode: on });
    } else if (e.key === PREF_KEYS.CALM_MODE) {
      const calm = e.newValue === 'true';
      applyCalmDOM(calm);
      useFinanceStore.setState({ calmMode: calm });
    } else if (e.key === PREF_KEYS.MOTION) {
      const pref = e.newValue === 'off' ? 'reduced' : e.newValue === 'on' ? 'standard' : 'system';
      applyMotionDOM(pref);
      useFinanceStore.setState({ motionPref: pref });
    } else if (e.key === PREF_KEYS.SETUP_CHECKLIST_DISMISSED) {
      useFinanceStore.setState({ setupChecklistDismissed: e.newValue === 'true' });
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageSync);
    cleanups.push(() => window.removeEventListener('storage', handleStorageSync));
  }

  // 2. Cross-tab stale listeners
  const handleCrossTab = () => useFinanceStore.setState({ crossTabStale: true });
  if (typeof window !== 'undefined') {
    window.addEventListener('dhanveda:crossTabStale', handleCrossTab);
    cleanups.push(() => window.removeEventListener('dhanveda:crossTabStale', handleCrossTab));
  }
  const bc = getSharedBroadcastChannel();
  if (bc) {
    const onMessage = (ev: MessageEvent) => {
      const msg = ev.data as { type?: string; senderTabId?: string } | null;
      if (msg?.type === 'data_changed' && msg.senderTabId !== SESSION_TAB_ID) {
        useFinanceStore.setState({ crossTabStale: true });
      }
    };
    bc.addEventListener('message', onMessage);
    cleanups.push(() => bc.removeEventListener('message', onMessage));
  }

  // 3. Google Auth & Drive Sync subscriptions
  cleanups.push(
    googleAuthService.subscribe((connected, profile) => {
      useFinanceStore.setState({
        isDriveConnected: connected,
        driveUserEmail: profile?.email ?? null,
        syncStatus: connected ? useFinanceStore.getState().syncStatus : 'disconnected',
      });
    })
  );
  cleanups.push(
    driveSyncService.subscribe((isSyncing, lastSyncedAt, error) => {
      const connected = useFinanceStore.getState().isDriveConnected;
      useFinanceStore.setState({
        syncStatus: isSyncing
          ? 'syncing'
          : error
          ? 'error'
          : connected
          ? 'synced'
          : 'disconnected',
        lastSyncedAt,
        syncError: error,
      });
    })
  );

  // 4. Budget-exceeded detector & overdue alert watcher
  let prevSpending = new Map<string, number>();
  let budgetDetectorInit = false;
  let alertedOverdue = false;

  const unsubscribeWatcher = useFinanceStore.subscribe((state, prev) => {
    if (!state.isInitialized) return;
    if (
      state.transactions !== prev.transactions ||
      state.budgets !== prev.budgets ||
      state.categories !== prev.categories ||
      state.isInitialized !== prev.isInitialized
    ) {
      const monthly = computeMonthlyMetrics(state.transactions, state.byMonth);
      const catSpend = computeCategorySpendingThisMonth(
        monthly.currentMonthTransactions,
        state.budgets,
        state.categories
      );
      if (!budgetDetectorInit) {
        budgetDetectorInit = true;
        prevSpending = new Map(catSpend.map((c) => [(c.category || '').toLowerCase(), c.percentUsed]));
      } else {
        catSpend.forEach((cat) => {
          if (cat.budget > 0) {
            const prevPct = prevSpending.get((cat.category || '').toLowerCase()) ?? 0;
            if (prevPct <= 100 && cat.percentUsed > 100) {
              emitFinanceEvent({
                type: 'budget_exceeded',
                category: cat.category,
                spent: cat.spent,
                limit: cat.budget,
              });
            }
          }
        });
        prevSpending = new Map(catSpend.map((c) => [(c.category || '').toLowerCase(), c.percentUsed]));
      }
    }

    if (!alertedOverdue && state.isInitialized) {
      const rec = computeRecurringMetrics(state.recurringPayments, state.recurringPaymentLogs);
      if (rec.overdueRecurringPayments.length > 0) {
        alertedOverdue = true;
        const first = rec.overdueRecurringPayments[0];
        const fire = () => {
          emitFinanceEvent({
            type: 'recurring_overdue_detected',
            count: rec.overdueRecurringPayments.length,
            paymentName: first?.name,
          });
        };
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          const handle = window.requestIdleCallback(fire, { timeout: 1500 });
          cleanups.push(() => window.cancelIdleCallback(handle));
        } else {
          const timer = setTimeout(fire, 500);
          cleanups.push(() => clearTimeout(timer));
        }
      }
    }
  });
  cleanups.push(unsubscribeWatcher);

  // 5. Lifecycle flush & recovery
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flushPendingSync();
    else if (hasDirtyStores()) void retryAllDirty();
  };
  const onPageHide = () => flushPendingSync();
  const onOnline = () => {
    if (googleAuthService.isSyncEnabled()) void useFinanceStore.getState().triggerSync(false);
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
    cleanups.push(() => document.removeEventListener('visibilitychange', onVisibilityChange));
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    window.addEventListener('online', onOnline);
    cleanups.push(() => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      window.removeEventListener('online', onOnline);
    });
  }

  // 6. Auto-sync polling (3 min)
  const syncInterval = setInterval(() => {
    if (
      document.visibilityState === 'visible' &&
      navigator.onLine &&
      googleAuthService.isSyncEnabled() &&
      useFinanceStore.getState().syncStatus !== 'syncing'
    ) {
      void useFinanceStore.getState().triggerSync(false);
    }
  }, 3 * 60 * 1000);
  cleanups.push(() => clearInterval(syncInterval));

  // 7. Startup IDB migration & hydration
  (async () => {
    try {
      await migrateFromLocalStorage();
      if (active) await useFinanceStore.getState().reloadFromDB();
    } catch (err) {
      console.error('[FinanceStore] Startup init error:', err);
    } finally {
      if (active) {
        useFinanceStore.setState({ isInitialized: true });
        if (googleAuthService.isSyncEnabled()) {
          const kickSync = () => {
            if (active) void useFinanceStore.getState().triggerSync(false);
          };
          if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
            const handle = window.requestIdleCallback(kickSync, { timeout: 2000 });
            cleanups.push(() => window.cancelIdleCallback(handle));
          } else {
            const timer = setTimeout(kickSync, 1000);
            cleanups.push(() => clearTimeout(timer));
          }
        }
      }
    }
  })();

  return () => {
    active = false;
    flushPendingSync();
    clearPersistenceTimers();
    cleanups.forEach((fn) => fn());
  };
}
