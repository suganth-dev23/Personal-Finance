import {
  Transaction,
  Contact,
  SettlementRecord,
  Budget,
  Investment,
  DreamGoal,
  Category,
  RecurringPayment,
  RecurringPaymentLog,
  SplitEntry,
  EmergencyFund,
  AIHealthReport,
  PaymentMethod,
  InvestmentType,
  InvestmentLog,
  DreamContribution,
  RecurrenceFrequency,
  EmergencyContribution,
  Account,
  AccountType,
} from '../types/finance';
import { getTodayString } from './date';
import { MAX_AMOUNT, isValidAmount, isValidDate, roundMoney } from './validation';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFloat(val);
  return NaN;
}

/**
 * Normalizes and validates a transaction record.
 * Returns a repaired Transaction object or null if critically invalid.
 */
export function normalizeTransaction(raw: unknown): Transaction | null {
  if (!isRecord(raw)) return null;

  // ID must be a non-empty string
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  if (!id) return null;

  // Amount must be a valid positive number up to MAX_AMOUNT
  const amount = parseNumber(raw.amount);
  if (!isValidAmount(amount)) return null;

  // Type must be credit or debit (mapping income->credit, expense->debit for backward-compatibility)
  let type: 'credit' | 'debit';
  if (raw.type === 'credit' || raw.type === 'income') {
    type = 'credit';
  } else if (raw.type === 'debit' || raw.type === 'expense') {
    type = 'debit';
  } else {
    return null;
  }

  // Date validation: must match valid ISO date range or fall back to createdAt date
  let date: string;
  if (typeof raw.date === 'string' && isValidDate(raw.date)) {
    date = raw.date;
  } else if (typeof raw.createdAt === 'string' && isValidDate(raw.createdAt.slice(0, 10))) {
    date = raw.createdAt.slice(0, 10);
  } else {
    return null;
  }

  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : new Date().toISOString();
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : createdAt;
  const description = typeof raw.description === 'string' ? raw.description : '';
  const category = typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : 'Others';
  const paymentMethod = (
    typeof raw.paymentMethod === 'string' && raw.paymentMethod.trim() ? raw.paymentMethod : 'Other'
  ) as PaymentMethod;
  const source = raw.source === 'imported' ? 'imported' : 'manual';
  const person = typeof raw.person === 'string' && raw.person.trim() ? raw.person.trim() : undefined;
  const referenceId = typeof raw.referenceId === 'string' && raw.referenceId.trim() ? raw.referenceId.trim() : undefined;
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string') : undefined;
  const kind = raw.kind === 'transfer' ? ('transfer' as const) : undefined;
  const accountId = typeof raw.accountId === 'string' && raw.accountId.trim() ? raw.accountId.trim() : undefined;
  const toAccountId = typeof raw.toAccountId === 'string' && raw.toAccountId.trim() ? raw.toAccountId.trim() : undefined;

  // Normalize splits if present
  let splitWith: SplitEntry[] | undefined = undefined;
  const rawSplits = raw.splitWith || raw.splits;
  if (isRecord(rawSplits)) {
    const splitAmount = parseNumber(rawSplits.amount) || 0;
    if (isValidAmount(splitAmount)) {
      const roundedAmount = roundMoney(splitAmount);
      const settledAmount = typeof rawSplits.settledAmount === 'number' && rawSplits.settledAmount >= 0
        ? Math.min(roundMoney(rawSplits.settledAmount), roundedAmount)
        : undefined;
      splitWith = [
        {
          id: typeof rawSplits.id === 'string' && rawSplits.id ? rawSplits.id : `split-${id}-1`,
          contactId: rawSplits.contactId ? String(rawSplits.contactId).trim() : undefined,
          label: typeof rawSplits.label === 'string' && rawSplits.label
            ? rawSplits.label
            : (!rawSplits.contactId ? 'Unnamed Person' : undefined),
          amount: roundedAmount,
          direction: rawSplits.direction === 'i_owe_them' ? 'i_owe_them' : 'they_owe_me',
          settled: Boolean(rawSplits.settled),
          settledAmount,
          linkedTransactionId: typeof rawSplits.linkedTransactionId === 'string' && rawSplits.linkedTransactionId
            ? rawSplits.linkedTransactionId
            : undefined,
        },
      ];
    }
  } else if (Array.isArray(rawSplits)) {
    const validEntries: SplitEntry[] = [];
    rawSplits.forEach((entry: unknown, idx: number) => {
      if (!isRecord(entry)) return;
      const splitAmount = parseNumber(entry.amount) || 0;
      if (isValidAmount(splitAmount)) {
        const roundedAmount = roundMoney(splitAmount);
        const settledAmount = typeof entry.settledAmount === 'number' && entry.settledAmount >= 0
          ? Math.min(roundMoney(entry.settledAmount), roundedAmount)
          : undefined;
        validEntries.push({
          id: typeof entry.id === 'string' && entry.id ? entry.id : `split-${id}-${idx + 1}`,
          contactId: entry.contactId ? String(entry.contactId).trim() : undefined,
          label: typeof entry.label === 'string' && entry.label
            ? entry.label
            : (!entry.contactId ? `Person ${idx + 1}` : undefined),
          amount: roundedAmount,
          direction: entry.direction === 'i_owe_them' ? 'i_owe_them' : 'they_owe_me',
          settled: Boolean(entry.settled),
          settledAmount,
          linkedTransactionId: typeof entry.linkedTransactionId === 'string' && entry.linkedTransactionId
            ? entry.linkedTransactionId
            : undefined,
        });
      }
    });
    if (validEntries.length > 0) {
      splitWith = validEntries;
    }
  }

  return {
    id,
    date,
    amount: roundMoney(amount),
    type,
    kind,
    accountId,
    toAccountId,
    category,
    paymentMethod,
    description,
    person,
    source,
    tags,
    referenceId,
    createdAt,
    updatedAt,
    splitWith: splitWith && splitWith.length > 0 ? splitWith : undefined,
  };
}

/**
 * Normalizes and validates a contact record.
 */
export function normalizeContact(raw: unknown): Contact | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
  if (!id || !name) return null;

  return {
    id,
    name,
    phone: typeof raw.phone === 'string' ? raw.phone : undefined,
    email: typeof raw.email === 'string' ? raw.email : undefined,
    upiId: typeof raw.upiId === 'string' && raw.upiId.trim() ? raw.upiId.trim() : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

/**
 * Normalizes and validates a settlement record.
 * Preserves legacy settlements even if contactId is missing/unassigned or contact was removed.
 */
export function normalizeSettlement(raw: unknown): SettlementRecord | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  if (!id) return null;

  const contactId = typeof raw.contactId === 'string' && raw.contactId.trim()
    ? raw.contactId.trim()
    : (raw.contactId ? String(raw.contactId).trim() : 'unassigned');

  const rawAmount = parseNumber(raw.amount);
  if (isNaN(rawAmount) || rawAmount < 0 || !Number.isFinite(rawAmount) || rawAmount > MAX_AMOUNT) {
    return null;
  }
  const amount = roundMoney(rawAmount);

  let date: string;
  const rawDateStr = typeof raw.date === 'string' ? raw.date.trim().slice(0, 10) : '';
  const rawCreatedStr = typeof raw.createdAt === 'string' ? raw.createdAt.trim().slice(0, 10) : '';
  if (isValidDate(rawDateStr)) {
    date = rawDateStr;
  } else if (isValidDate(rawCreatedStr)) {
    date = rawCreatedStr;
  } else {
    date = getTodayString();
  }

  return {
    id,
    contactId,
    date,
    amount,
    note: typeof raw.note === 'string' ? raw.note : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    sourceTransactionId: typeof raw.sourceTransactionId === 'string' ? raw.sourceTransactionId : undefined,
    sourceSplitEntryId: typeof raw.sourceSplitEntryId === 'string' ? raw.sourceSplitEntryId : undefined,
    linkedTransactionId: typeof raw.linkedTransactionId === 'string' ? raw.linkedTransactionId : undefined,
    direction: raw.direction === 'i_owe_them' ? 'i_owe_them' : 'they_owe_me',
    reconciledSplits: Array.isArray(raw.reconciledSplits)
      ? (raw.reconciledSplits as SettlementRecord['reconciledSplits'])
      : undefined,
  };
}

/**
 * Normalizes and validates a budget record.
 */
export function normalizeBudget(raw: unknown): Budget | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const category = typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : null;
  if (!id || !category) return null;

  const monthlyLimit = parseNumber(raw.monthlyLimit);
  if (!isValidAmount(monthlyLimit)) return null;

  return {
    id,
    category,
    monthlyLimit: roundMoney(monthlyLimit),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

/**
 * Normalizes and validates an investment record.
 */
export function normalizeInvestment(raw: unknown): Investment | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
  if (!id || !name) return null;

  const currentValue = parseNumber(raw.currentValue);
  const investedAmount = parseNumber(raw.investedAmount);
  if (!Number.isFinite(currentValue) || currentValue < 0 || currentValue > MAX_AMOUNT || (!isValidAmount(investedAmount) && investedAmount !== 0)) return null;

  return {
    id,
    name,
    type: (typeof raw.type === 'string' ? raw.type : 'Other') as InvestmentType,
    currentValue: roundMoney(currentValue),
    investedAmount: roundMoney(investedAmount),
    sipAmount: typeof raw.sipAmount === 'number' && isValidAmount(raw.sipAmount) ? roundMoney(raw.sipAmount) : undefined,
    sipDay: typeof raw.sipDay === 'number' && raw.sipDay >= 1 && raw.sipDay <= 31 ? Math.floor(raw.sipDay) : undefined,
    platform: typeof raw.platform === 'string' ? raw.platform : undefined,
    amfiSchemeCode:
      typeof raw.amfiSchemeCode === 'string' && raw.amfiSchemeCode.trim()
        ? raw.amfiSchemeCode.trim()
        : undefined,
    units:
      typeof raw.units === 'number' && Number.isFinite(raw.units) && raw.units >= 0
        ? raw.units
        : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    lastUpdated: typeof raw.lastUpdated === 'string' ? raw.lastUpdated : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    logs: Array.isArray(raw.logs) ? (raw.logs as InvestmentLog[]) : undefined,
  };
}

/**
 * Normalizes and validates a dream/goal record.
 */
export function normalizeDream(raw: unknown): DreamGoal | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim()
    ? raw.name.trim()
    : (typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : null);
  if (!id || !name) return null;

  const targetAmount = parseNumber(raw.targetAmount);
  if (!isValidAmount(targetAmount)) return null;

  const currentSaved = typeof raw.currentSaved === 'number'
    ? raw.currentSaved
    : (typeof raw.currentAmount === 'number'
      ? raw.currentAmount
      : parseNumber(raw.currentSaved || raw.currentAmount) || 0);

  return {
    id,
    name,
    targetAmount: roundMoney(targetAmount),
    currentSaved: Number.isFinite(currentSaved) ? roundMoney(Math.max(0, currentSaved)) : 0,
    targetDate: typeof raw.targetDate === 'string' && isValidDate(raw.targetDate) ? raw.targetDate : undefined,
    category: typeof raw.category === 'string' ? raw.category : 'General',
    icon: typeof raw.icon === 'string' ? raw.icon : 'Target',
    color: typeof raw.color === 'string' ? raw.color : '#10B981',
    priority: raw.priority === 'low' || raw.priority === 'high' ? raw.priority : 'medium',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    contributions: Array.isArray(raw.contributions) ? (raw.contributions as DreamContribution[]) : [],
  };
}

/**
 * Normalizes and validates a category record.
 */
export function normalizeCategory(raw: unknown): Category | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
  if (!id || !name) return null;

  const type = raw.type === 'income' || raw.type === 'both' ? raw.type : 'expense';

  return {
    id,
    name,
    type,
    color: typeof raw.color === 'string' ? raw.color : '#64748B',
    icon: typeof raw.icon === 'string' ? raw.icon : 'Tag',
    isCustom: typeof raw.isCustom === 'boolean' ? raw.isCustom : undefined,
    budgetMonthly: typeof raw.budgetMonthly === 'number' ? raw.budgetMonthly : undefined,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

/**
 * Normalizes and validates a recurring payment record.
 */
export function normalizeRecurringPayment(raw: unknown): RecurringPayment | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
  if (!id || !name) return null;

  const amount = parseNumber(raw.amount);
  if (!isValidAmount(amount)) return null;

  return {
    id,
    name,
    amount: roundMoney(amount),
    category: typeof raw.category === 'string' ? raw.category : 'General',
    frequency: (typeof raw.frequency === 'string' && raw.frequency ? raw.frequency : 'monthly') as RecurrenceFrequency,
    dayOfMonth: typeof raw.dayOfMonth === 'number' && raw.dayOfMonth >= 1 && raw.dayOfMonth <= 31 ? Math.floor(raw.dayOfMonth) : undefined,
    startDate: typeof raw.startDate === 'string' && isValidDate(raw.startDate) ? raw.startDate : getTodayString(),
    endDate: typeof raw.endDate === 'string' && isValidDate(raw.endDate) ? raw.endDate : undefined,
    isActive: raw.isActive !== false,
    paymentMethod: typeof raw.paymentMethod === 'string' && raw.paymentMethod
      ? (raw.paymentMethod as PaymentMethod)
      : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    autoLogTransaction: Boolean(raw.autoLogTransaction),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

/**
 * Normalizes and validates a recurring payment log.
 */
export function normalizeRecurringPaymentLog(raw: unknown): RecurringPaymentLog | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const recurringPaymentId =
    typeof raw.recurringPaymentId === 'string' && raw.recurringPaymentId.trim()
      ? raw.recurringPaymentId.trim()
      : null;
  if (!id || !recurringPaymentId) return null;

  const amount = parseNumber(raw.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) return null;

  return {
    id,
    recurringPaymentId,
    dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : getTodayString(),
    paidDate: typeof raw.paidDate === 'string' ? raw.paidDate : undefined,
    amount: roundMoney(amount),
    linkedTransactionId: typeof raw.linkedTransactionId === 'string' ? raw.linkedTransactionId : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

/**
 * Normalizes and validates an EmergencyFund object.
 */
export function normalizeEmergencyFund(raw: unknown): EmergencyFund | null {
  if (!isRecord(raw)) return null;
  const targetMonths = typeof raw.targetMonths === 'number' && Number.isFinite(raw.targetMonths) && raw.targetMonths > 0 ? raw.targetMonths : 6;
  const monthlyExpenseBaseline = typeof raw.monthlyExpenseBaseline === 'number' && Number.isFinite(raw.monthlyExpenseBaseline) && raw.monthlyExpenseBaseline >= 0 ? raw.monthlyExpenseBaseline : 50000;
  const currentSaved = typeof raw.currentSaved === 'number' && Number.isFinite(raw.currentSaved) && raw.currentSaved >= 0 ? raw.currentSaved : 0;
  const contributions = Array.isArray(raw.contributions) ? (raw.contributions as EmergencyContribution[]) : [];
  return {
    targetMonths,
    monthlyExpenseBaseline,
    currentSaved,
    manualTargetAmount: typeof raw.manualTargetAmount === 'number' && Number.isFinite(raw.manualTargetAmount) ? raw.manualTargetAmount : undefined,
    contributions,
  };
}

/**
 * Normalizes and validates an AIHealthReport object.
 */
export function normalizeAIHealthReport(raw: unknown): AIHealthReport | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  if (!id) return null;
  const snapshot = isRecord(raw.financialSnapshot) ? raw.financialSnapshot : {};
  return {
    id,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    provider: raw.provider === 'openai' ? 'openai' : (raw.provider === 'anthropic' || raw.provider === 'claude') ? 'anthropic' : 'gemini',
    model: typeof raw.model === 'string' ? raw.model : 'default',
    summaryText: typeof raw.summaryText === 'string' ? raw.summaryText : (typeof raw.summary === 'string' ? raw.summary : ''),
    healthScore: typeof raw.healthScore === 'number' ? raw.healthScore : undefined,
    financialSnapshot: {
      monthlyIncome: typeof snapshot.monthlyIncome === 'number' ? snapshot.monthlyIncome : 0,
      monthlyExpense: typeof snapshot.monthlyExpense === 'number' ? snapshot.monthlyExpense : 0,
      savingsRate: typeof snapshot.savingsRate === 'number' ? snapshot.savingsRate : 0,
      topExpenseCategory: typeof snapshot.topExpenseCategory === 'string' ? snapshot.topExpenseCategory : 'General',
      emergencyFundMonths: typeof snapshot.emergencyFundMonths === 'number' ? snapshot.emergencyFundMonths : 0,
      totalInvestments: typeof snapshot.totalInvestments === 'number' ? snapshot.totalInvestments : 0,
      activeGoalsCount: typeof snapshot.activeGoalsCount === 'number' ? snapshot.activeGoalsCount : 0,
    },
  };
}

/**
 * Filters a raw array through a validator/normalizer function, returning valid items
 * and counting invalid records. Never mutates or deletes anything from storage.
 */
export function validateStoreRecords<T>(
  items: unknown[] | null | undefined,
  normalizer: (item: unknown) => T | null
): { valid: T[]; invalidCount: number } {
  if (!items || !Array.isArray(items)) {
    return { valid: [], invalidCount: 0 };
  }
  const valid: T[] = [];
  let invalidCount = 0;
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      invalidCount++;
      continue;
    }
    const normalized = normalizer(item);
    if (normalized !== null) {
      valid.push(normalized);
    } else {
      invalidCount++;
    }
  }
  return { valid, invalidCount };
}

interface RawDBExport {
  exportTimestamp: string;
  dbVersion: number;
  stores: Record<string, unknown[]>;
}

/**
 * Directly exports all raw data from IndexedDB object stores without going through in-memory state.
 * Allows safe data recovery even when records cannot be parsed by application logic.
 */
export async function exportRawIndexedDBData(): Promise<void> {
  const rawData = await new Promise<RawDBExport>((resolve, reject) => {
    const req = indexedDB.open('dhanveda_db');
    req.onerror = () => reject(req.error || new Error('Failed to open database'));
    req.onsuccess = () => {
      const db = req.result;
      const storeNames = Array.from(db.objectStoreNames);
      const data: RawDBExport = {
        exportTimestamp: new Date().toISOString(),
        dbVersion: db.version,
        stores: {},
      };

      if (storeNames.length === 0) {
        db.close();
        resolve(data);
        return;
      }

      const tx = db.transaction(storeNames, 'readonly');
      let pending = storeNames.length;

      for (const store of storeNames) {
        const storeReq = tx.objectStore(store).getAll();
        storeReq.onsuccess = () => {
          data.stores[store] = storeReq.result;
          pending--;
          if (pending === 0) {
            db.close();
            resolve(data);
          }
        };
        storeReq.onerror = () => {
          data.stores[store] = [];
          pending--;
          if (pending === 0) {
            db.close();
            resolve(data);
          }
        };
      }
    };
  });

  const blob = new Blob([JSON.stringify(rawData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dhanveda-raw-data-${getTodayString()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const VALID_ACCOUNT_TYPES: readonly AccountType[] = [
  'savings',
  'current',
  'credit_card',
  'cash',
  'wallet',
];

export function normalizeAccount(raw: unknown): Account | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
  if (!id || !name) return null;

  const rawType = typeof raw.type === 'string' ? raw.type : 'savings';
  const type: AccountType = (VALID_ACCOUNT_TYPES as readonly string[]).includes(rawType)
    ? (rawType as AccountType)
    : 'savings';
  const balance = parseNumber(raw.balance);
  const safeBalance = Number.isFinite(balance) ? roundMoney(balance) : 0;
  const rawLimit = parseNumber(raw.creditLimit);
  const creditLimit = Number.isFinite(rawLimit) && rawLimit > 0 ? roundMoney(rawLimit) : undefined;
  const rawBillingDay = parseNumber(raw.billingDay);
  const billingDay =
    Number.isFinite(rawBillingDay) && rawBillingDay >= 1 && rawBillingDay <= 31
      ? Math.floor(rawBillingDay)
      : undefined;
  const rawDueDay = parseNumber(raw.dueDay);
  const dueDay =
    Number.isFinite(rawDueDay) && rawDueDay >= 1 && rawDueDay <= 31
      ? Math.floor(rawDueDay)
      : undefined;
  const institution =
    typeof raw.institution === 'string' && raw.institution.trim() ? raw.institution.trim() : undefined;
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : new Date().toISOString();
  const deletedAt =
    typeof raw.deletedAt === 'string' && raw.deletedAt ? raw.deletedAt : undefined;

  return {
    id,
    name,
    type,
    balance: safeBalance,
    creditLimit,
    billingDay,
    dueDay,
    institution,
    updatedAt,
    deletedAt,
  };
}
