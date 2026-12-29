import type { StateCreator } from 'zustand';
import { AISettings } from '../../types/finance';
import { DEFAULT_CATEGORIES } from '../../constants/defaultCategories';
import { DEFAULT_AI_MODELS } from '../../services/aiService';
import { rebaseDemoData } from '../../utils/rebaseDemoDates';
import {
  clearAllStores,
  loadAllStoresFromDB,
  saveAllToStore,
  saveSingleRecord,
} from '../../utils/db';
import {
  normalizeAccount,
  normalizeBudget,
  normalizeCategory,
  normalizeContact,
  normalizeDream,
  normalizeInvestment,
  normalizeRecurringPayment,
  normalizeRecurringPaymentLog,
  normalizeSettlement,
  normalizeTransaction,
  validateStoreRecords,
} from '../../utils/recordValidation';
import { seedAccountsFromTransactions } from '../../utils/accountHelpers';
import { persistDiff } from '../../utils/db';
import { googleAuthService } from '../../services/googleAuth';
import { driveSyncService } from '../../services/driveSync';
import { emitFinanceEvent, flushPendingPersistence, prevPersisted } from '../persistence';
import { buildTransactionsByMonthIndex } from '../selectors';
import { buildBackupJSON, performBackupImport } from '../backupHelpers';
import { EMPTY_EMERGENCY_FUND, FinanceStore, SyncSlice } from '../types';

export const createSyncSlice: StateCreator<FinanceStore, [], [], SyncSlice> = (set, get) => ({
  syncStatus: 'disconnected',
  lastSyncedAt: driveSyncService.getLastSyncedAt(),
  syncError: null,
  isDriveConnected: false,
  driveUserEmail: null,

  reloadFromDB: async () => {
    try {
      const dbData = await loadAllStoresFromDB();
      let totalInvalid = 0;
      const patch: Partial<FinanceStore> = {};

      if (Array.isArray(dbData.dbTx)) {
        const res = validateStoreRecords(dbData.dbTx, normalizeTransaction);
        totalInvalid += res.invalidCount;
        prevPersisted.transactions = res.valid;
        patch.transactions = res.valid;
        patch.byMonth = buildTransactionsByMonthIndex(res.valid);
      }
      if (Array.isArray(dbData.dbCat)) {
        const res = validateStoreRecords(dbData.dbCat, normalizeCategory);
        totalInvalid += res.invalidCount;
        if (res.valid.length > 0) {
          prevPersisted.categories = res.valid;
          patch.categories = res.valid;
        }
      }
      if (Array.isArray(dbData.dbBudgets)) {
        const res = validateStoreRecords(dbData.dbBudgets, normalizeBudget);
        totalInvalid += res.invalidCount;
        prevPersisted.budgets = res.valid;
        patch.budgets = res.valid;
      }
      if (dbData.dbEm) {
        const { id: _id, ...cleanEm } = dbData.dbEm;
        prevPersisted.emergencyFund = cleanEm;
        patch.emergencyFund = cleanEm;
      }
      if (Array.isArray(dbData.dbInv)) {
        const res = validateStoreRecords(dbData.dbInv, normalizeInvestment);
        totalInvalid += res.invalidCount;
        prevPersisted.investments = res.valid;
        patch.investments = res.valid;
      }
      if (Array.isArray(dbData.dbDreams)) {
        const res = validateStoreRecords(dbData.dbDreams, normalizeDream);
        totalInvalid += res.invalidCount;
        prevPersisted.dreams = res.valid;
        patch.dreams = res.valid;
      }
      if (Array.isArray(dbData.dbContacts)) {
        const res = validateStoreRecords(dbData.dbContacts, normalizeContact);
        totalInvalid += res.invalidCount;
        prevPersisted.contacts = res.valid;
        patch.contacts = res.valid;
      }
      if (Array.isArray(dbData.dbSettlements)) {
        const res = validateStoreRecords(dbData.dbSettlements, normalizeSettlement);
        totalInvalid += res.invalidCount;
        prevPersisted.settlements = res.valid;
        patch.settlements = res.valid;
      }
      if (Array.isArray(dbData.dbRecPay)) {
        const res = validateStoreRecords(dbData.dbRecPay, normalizeRecurringPayment);
        totalInvalid += res.invalidCount;
        prevPersisted.recurringPayments = res.valid;
        patch.recurringPayments = res.valid;
      }
      if (Array.isArray(dbData.dbRecLogs)) {
        const res = validateStoreRecords(dbData.dbRecLogs, normalizeRecurringPaymentLog);
        totalInvalid += res.invalidCount;
        prevPersisted.recurringPaymentLogs = res.valid;
        patch.recurringPaymentLogs = res.valid;
      }
      {
        const existingRes = Array.isArray(dbData.dbAccounts)
          ? validateStoreRecords(dbData.dbAccounts, normalizeAccount)
          : { valid: [], invalidCount: 0 };
        totalInvalid += existingRes.invalidCount;
        const txsForSeed = patch.transactions ?? get().transactions;
        const seeded = seedAccountsFromTransactions(txsForSeed, existingRes.valid);
        prevPersisted.accounts = seeded.accounts;
        patch.accounts = seeded.accounts;
        if (seeded.created.length > 0) {
          void persistDiff('accounts', existingRes.valid, seeded.accounts).catch((err: unknown) => {
            console.error('[FinanceStore] Failed seeding default accounts:', err);
          });
        }
      }

      patch.unreadableRecordCount = totalInvalid;

      if (dbData.dbAiSet) {
        const { id: _id, ...cleanAi } = dbData.dbAiSet;
        const provider = cleanAi.provider || 'gemini';
        const normalizedAi: AISettings = {
          provider,
          apiKey: cleanAi.apiKey || '',
          model: cleanAi.model || DEFAULT_AI_MODELS[provider],
        };
        prevPersisted.aiSettings = normalizedAi;
        patch.aiSettings = normalizedAi;
      }
      if (Array.isArray(dbData.dbAiReports)) {
        prevPersisted.aiReports = dbData.dbAiReports;
        patch.aiReports = dbData.dbAiReports;
      }
      set(patch);

      if (dbData.dbPrefs) {
        if (dbData.dbPrefs.darkMode !== undefined) get().setDarkMode(dbData.dbPrefs.darkMode);
        if (Array.isArray(dbData.dbPrefs.notRecurringTxIds)) {
          set({ notRecurringTxIds: new Set(dbData.dbPrefs.notRecurringTxIds) });
        }
      }
    } catch (err) {
      console.error('[FinanceStore] Error reloading from IndexedDB:', err);
    }
  },

  triggerSync: async (_showFeedback = true) => {
    try {
      await flushPendingPersistence();
      const ok = await driveSyncService.sync();
      if (ok) {
        await get().reloadFromDB();
        set({ lastSyncedAt: driveSyncService.getLastSyncedAt(), syncError: null });
      }
      return ok;
    } catch (err: unknown) {
      set({ syncError: err instanceof Error ? err.message : 'Sync failed' });
      return false;
    }
  },

  connectDrive: async () => {
    try {
      await googleAuthService.requestAccessToken(true);
      return await get().triggerSync(true);
    } catch (err: unknown) {
      set({
        syncError: err instanceof Error ? err.message : 'Failed to connect Google Drive',
        syncStatus: 'error',
      });
      return false;
    }
  },

  disconnectDrive: async () => {
    googleAuthService.disconnect();
    set({ isDriveConnected: false, driveUserEmail: null, syncStatus: 'disconnected' });
  },

  resetToDemoData: async () => {
    emitFinanceEvent({ type: 'bulk_data_loaded' });
    const {
      INITIAL_TRANSACTIONS,
      INITIAL_BUDGETS,
      INITIAL_EMERGENCY_FUND,
      INITIAL_INVESTMENTS,
      INITIAL_DREAMS,
      INITIAL_RECURRING_PAYMENTS,
      INITIAL_RECURRING_PAYMENT_LOGS,
    } = await import('../../utils/sampleData');

    const rebased = rebaseDemoData({
      transactions: INITIAL_TRANSACTIONS,
      emergencyFund: INITIAL_EMERGENCY_FUND,
      investments: INITIAL_INVESTMENTS,
      dreams: INITIAL_DREAMS,
      recurringPayments: INITIAL_RECURRING_PAYMENTS,
      recurringPaymentLogs: INITIAL_RECURRING_PAYMENT_LOGS,
    });

    const seededDemoAccounts = seedAccountsFromTransactions(rebased.transactions, []).accounts;

    await Promise.all([
      saveAllToStore('transactions', rebased.transactions),
      saveAllToStore('categories', DEFAULT_CATEGORIES),
      saveAllToStore('budgets', INITIAL_BUDGETS),
      saveSingleRecord('emergencyFund', { ...rebased.emergencyFund, id: 'current' }),
      saveAllToStore('investments', rebased.investments),
      saveAllToStore('dreams', rebased.dreams),
      saveAllToStore('contacts', []),
      saveAllToStore('settlements', []),
      saveAllToStore('recurringPayments', rebased.recurringPayments),
      saveAllToStore('recurringPaymentLogs', rebased.recurringPaymentLogs),
      saveAllToStore('aiReports', []),
      saveAllToStore('accounts', seededDemoAccounts),
    ]).catch(console.error);

    prevPersisted.transactions = rebased.transactions;
    prevPersisted.categories = DEFAULT_CATEGORIES;
    prevPersisted.budgets = INITIAL_BUDGETS;
    prevPersisted.emergencyFund = rebased.emergencyFund;
    prevPersisted.investments = rebased.investments;
    prevPersisted.dreams = rebased.dreams;
    prevPersisted.contacts = [];
    prevPersisted.settlements = [];
    prevPersisted.recurringPayments = rebased.recurringPayments;
    prevPersisted.recurringPaymentLogs = rebased.recurringPaymentLogs;
    prevPersisted.aiReports = [];
    prevPersisted.accounts = seededDemoAccounts;

    set({
      transactions: rebased.transactions,
      byMonth: buildTransactionsByMonthIndex(rebased.transactions),
      categories: DEFAULT_CATEGORIES,
      budgets: INITIAL_BUDGETS,
      emergencyFund: rebased.emergencyFund,
      investments: rebased.investments,
      dreams: rebased.dreams,
      contacts: [],
      settlements: [],
      recurringPayments: rebased.recurringPayments,
      recurringPaymentLogs: rebased.recurringPaymentLogs,
      aiReports: [],
      accounts: seededDemoAccounts,
      notRecurringTxIds: new Set(),
    });

    get().resetSetupChecklist();
  },

  clearAllData: async () => {
    const defaultFreshAccounts = seedAccountsFromTransactions([], []).accounts;
    prevPersisted.transactions = [];
    prevPersisted.categories = DEFAULT_CATEGORIES;
    prevPersisted.budgets = [];
    prevPersisted.emergencyFund = EMPTY_EMERGENCY_FUND;
    prevPersisted.investments = [];
    prevPersisted.dreams = [];
    prevPersisted.contacts = [];
    prevPersisted.settlements = [];
    prevPersisted.recurringPayments = [];
    prevPersisted.recurringPaymentLogs = [];
    prevPersisted.aiReports = [];
    prevPersisted.accounts = defaultFreshAccounts;

    set({
      transactions: [],
      byMonth: new Map(),
      categories: DEFAULT_CATEGORIES,
      budgets: [],
      investments: [],
      dreams: [],
      contacts: [],
      settlements: [],
      recurringPayments: [],
      recurringPaymentLogs: [],
      aiReports: [],
      accounts: defaultFreshAccounts,
      emergencyFund: EMPTY_EMERGENCY_FUND,
      notRecurringTxIds: new Set(),
    });

    get().resetSetupChecklist();

    await clearAllStores();
    await Promise.all([
      saveAllToStore('categories', DEFAULT_CATEGORIES),
      saveAllToStore('accounts', defaultFreshAccounts),
    ]);
  },

  exportBackupJSON: () => buildBackupJSON(get()),
  importBackupJSON: (jsonStr, options) => performBackupImport(jsonStr, get(), set, options),
});
