import {
  Transaction,
  Category,
  Budget,
  EmergencyFund,
  Investment,
  DreamGoal,
  Contact,
  SettlementRecord,
  RecurringPayment,
  RecurringPaymentLog,
  AISettings,
  AIHealthReport,
  SyncStatus,
  OwedDirection,
  PaymentMethod,
  SyncableStoreName,
  Account,
} from '../types/finance';
import { FinancialAggregates } from '../services/aiService';
import type { PeriodMode } from '../utils/date';

export type AppView =
  | 'dashboard'
  | 'accounts'
  | 'transactions'
  | 'budgets'
  | 'recurring'
  | 'categories'
  | 'emergency'
  | 'investments'
  | 'tax'
  | 'dreams'
  | 'people'
  | 'ai'
  | 'import'
  | 'settings'
  | 'badges';

export type FinanceEvent =
  | { type: 'transaction_added'; tx: Transaction; silent?: boolean }
  | { type: 'transaction_deleted'; count: number }
  | { type: 'budget_exceeded'; category: string; spent: number; limit: number }
  | { type: 'dream_contributed'; dreamId: string; dreamName: string; amount: number; isCompleted: boolean }
  | { type: 'dream_completed'; dream: DreamGoal }
  | { type: 'emergency_contributed'; amount: number; fundType: 'deposit' | 'withdrawal'; isFullyFunded: boolean }
  | { type: 'recurring_paid'; paymentName: string; amount: number }
  | { type: 'settlement_recorded'; contactName: string; amount: number; allSettled: boolean }
  | { type: 'investment_updated'; totalValue: number }
  | { type: 'streak_continued'; days: number }
  | { type: 'streak_broken' }
  | { type: 'badge_earned'; badge: { id: string; name: string; description: string; icon: string } }
  | { type: 'recurring_overdue_detected'; count: number; paymentName?: string }
  | { type: 'bulk_data_loaded' };

export type FinanceEventListener = (event: FinanceEvent) => void;

export interface DeleteTransactionSnapshot {
  transaction: Transaction;
  settlements: SettlementRecord[];
  tombstoneIds: Array<{ store: SyncableStoreName; id: string }>;
  tombstones?: Array<{ store: SyncableStoreName; id: string }>;
}

export interface BackupImportOptions {
  onToast?: (
    variant: 'success' | 'danger' | 'warning' | 'info',
    title: string,
    message?: string,
    duration?: number,
    action?: { label: string; onClick: () => void }
  ) => void;
  skipConfirm?: boolean;
}

export type MotionPreference = 'system' | 'standard' | 'reduced';
export type PerfMode = 'auto' | 'lite' | 'full';

export interface PreferencesSlice {
  darkMode: boolean;
  setDarkMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  privacyMode: boolean;
  setPrivacyMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  calmMode: boolean;
  setCalmMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  motionPref: MotionPreference;
  setMotionPref: (pref: MotionPreference) => void;
  perfMode: PerfMode;
  setPerfMode: (mode: PerfMode) => void;
  periodMode: PeriodMode;
  setPeriodMode: (mode: PeriodMode) => void;
  autoHideOnBlur: boolean;
  setAutoHideOnBlur: (enabled: boolean) => void;
  setupChecklistDismissed: boolean;
  setSetupChecklistDismissed: (dismissed: boolean) => void;
  resetSetupChecklist: () => void;
}

export interface UiSlice {
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  isInitialized: boolean;
  unreadableRecordCount: number;
  isUnreadableBannerDismissed: boolean;
  dismissUnreadableBanner: () => void;
  saveError: string | null;
  retrySave: () => void;
  clearSaveError: () => void;
  crossTabStale: boolean;
  dismissCrossTabStale: () => void;
  subscribeFinanceEvent: (listener: FinanceEventListener) => () => void;
  emitFinanceEvent: (event: FinanceEvent) => void;
}

export interface TransactionsSlice {
  transactions: Transaction[];
  byMonth: Map<string, Transaction[]>;
  getTransactionsByMonth: (monthKey: string) => Transaction[];
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>, options?: { silent?: boolean }) => Transaction;
  addMultipleTransactions: (txs: Omit<Transaction, 'id' | 'createdAt'>[]) => void;
  updateTransaction: (id: string, tx: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  deleteMultipleTransactions: (ids: string[]) => void;
  captureDeleteSnapshot: (id: string) => DeleteTransactionSnapshot | null;
  restoreTransactions: (snapshots: DeleteTransactionSnapshot[]) => void;
}

export interface BudgetsSlice {
  budgets: Budget[];
  setBudgetForCategory: (category: string, monthlyLimit: number) => void;
  deleteBudget: (id: string) => void;
}

export interface CategoriesSlice {
  categories: Category[];
  addCategory: (cat: Omit<Category, 'id'>) => Category;
  updateCategory: (id: string, cat: Partial<Category>) => void;
  deleteCategory: (id: string, reassignTo?: string) => void;
}

export interface InvestmentsSlice {
  investments: Investment[];
  addInvestment: (inv: Omit<Investment, 'id' | 'lastUpdated'>) => Investment;
  updateInvestment: (id: string, inv: Partial<Investment>) => void;
  deleteInvestment: (id: string) => void;
}

export interface PeopleSlice {
  contacts: Contact[];
  settlements: SettlementRecord[];
  addContact: (contact: Omit<Contact, 'id' | 'createdAt'>) => Contact;
  updateContact: (id: string, contact: Partial<Contact>) => void;
  deleteContact: (id: string) => void;
  recordSettlement: (
    contactId: string,
    amount: number,
    note?: string,
    date?: string,
    sourceTransactionId?: string,
    sourceSplitEntryId?: string,
    linkedTransactionId?: string,
    direction?: OwedDirection
  ) => SettlementRecord;
  updateSettlement: (id: string, updated: Partial<SettlementRecord>) => void;
  deleteSettlement: (id: string) => void;
  linkSettlementToTransaction: (settlementId: string, transactionId?: string) => void;
  quickToggleSettleTransaction: (transactionId: string, splitEntryId?: string) => SettlementRecord | undefined;
  assignSplitToContact: (transactionId: string, splitEntryId: string, contactId: string) => void;
  settleSplitEntry: (
    transactionId: string,
    splitEntryId: string,
    options: {
      settled: boolean;
      settledAmount?: number;
      linkedTransactionId?: string;
      note?: string;
      date?: string;
    }
  ) => SettlementRecord | undefined;
}

export interface RecurringSlice {
  recurringPayments: RecurringPayment[];
  recurringPaymentLogs: RecurringPaymentLog[];
  notRecurringTxIds: Set<string>;
  addRecurringPayment: (payment: Omit<RecurringPayment, 'id' | 'createdAt' | 'updatedAt'>) => RecurringPayment;
  updateRecurringPayment: (id: string, payment: Partial<RecurringPayment>) => void;
  deleteRecurringPayment: (id: string) => void;
  pauseRecurringPayment: (id: string) => void;
  markRecurringPaymentPaid: (
    recurringPaymentId: string,
    dueDate: string,
    actualAmount?: number,
    linkedTransactionId?: string,
    createTransaction?: boolean,
    paymentMethod?: PaymentMethod,
    paidDate?: string
  ) => void;
  toggleNotRecurring: (txId: string | string[]) => void;
}

export interface GoalsSlice {
  emergencyFund: EmergencyFund;
  dreams: DreamGoal[];
  updateEmergencySettings: (targetMonths: number, manualTargetAmount?: number) => void;
  addEmergencyContribution: (amount: number, type: 'deposit' | 'withdrawal', note?: string, date?: string) => void;
  addDream: (dream: Omit<DreamGoal, 'id' | 'createdAt' | 'contributions' | 'currentSaved'> & { initialSaved?: number }) => DreamGoal;
  updateDream: (id: string, dream: Partial<DreamGoal>) => void;
  deleteDream: (id: string) => void;
  addDreamContribution: (dreamId: string, amount: number, note?: string, date?: string) => void;
}

export interface AiSlice {
  aiSettings: AISettings;
  aiReports: AIHealthReport[];
  updateAISettings: (settings: Partial<AISettings>) => void;
  saveAIReport: (report: Omit<AIHealthReport, 'id' | 'createdAt'>) => void;
  deleteAIReport: (id: string) => void;
  getAggregatesForAI: () => FinancialAggregates;
}

export interface SyncSlice {
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  isDriveConnected: boolean;
  driveUserEmail: string | null;
  triggerSync: (showFeedback?: boolean) => Promise<boolean>;
  connectDrive: () => Promise<boolean>;
  disconnectDrive: () => Promise<void>;
  reloadFromDB: () => Promise<void>;
  resetToDemoData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  exportBackupJSON: () => string;
  importBackupJSON: (jsonStr: string, options?: BackupImportOptions) => boolean;
}

export interface AccountsSlice {
  accounts: Account[];
  addAccount: (account: Omit<Account, 'id' | 'updatedAt'>) => Account;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
}

export type FinanceStore = PreferencesSlice &
  UiSlice &
  TransactionsSlice &
  AccountsSlice &
  BudgetsSlice &
  CategoriesSlice &
  InvestmentsSlice &
  PeopleSlice &
  RecurringSlice &
  GoalsSlice &
  AiSlice &
  SyncSlice;

export const EMPTY_EMERGENCY_FUND: EmergencyFund = {
  targetMonths: 6,
  monthlyExpenseBaseline: 50000,
  currentSaved: 0,
  contributions: [],
};

export const VALID_APP_VIEWS: readonly AppView[] = [
  'dashboard',
  'accounts',
  'transactions',
  'budgets',
  'recurring',
  'categories',
  'emergency',
  'investments',
  'tax',
  'dreams',
  'people',
  'ai',
  'import',
  'settings',
  'badges',
];
