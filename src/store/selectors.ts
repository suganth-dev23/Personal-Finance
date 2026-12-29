import {
  Transaction,
  Category,
  Budget,
  EmergencyFund,
  Investment,
  DreamGoal,
  Contact,
  SettlementRecord,
  ContactBalance,
  RecurringPayment,
  RecurringPaymentLog,
} from '../types/finance';
import { getCurrentMonthYear, getMonthKey, getPeriodRange, type PeriodMode } from '../utils/date';
import { getPaymentSchedule, calculateMonthlyEquivalent } from '../utils/recurringDates';
import type { FinancialAggregates } from '../services/aiService';

export function buildTransactionsByMonthIndex(transactions: Transaction[]): Map<string, Transaction[]> {
  const map = new Map<string, Transaction[]>();
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    const mk = getMonthKey(tx.date);
    if (!mk) continue;
    const list = map.get(mk);
    if (list) list.push(tx);
    else map.set(mk, [tx]);
  }
  return map;
}

export function computeTotalBalance(transactions: Transaction[]): number {
  let sum = 0;
  for (let i = 0; i < transactions.length; i++) {
    const t = transactions[i];
    if (t.kind === 'transfer') continue;
    sum += t.type === 'credit' ? t.amount : -t.amount;
  }
  return sum;
}

export interface MonthlyMetrics {
  currentMonthKey: string;
  currentMonthName: string;
  currentMonthTransactions: Transaction[];
  currentMonthIncome: number;
  currentMonthExpense: number;
  currentMonthNet: number;
  currentMonthSavingsRate: number;
  averageMonthlyExpenses: number;
}

export function computeMonthlyMetrics(
  transactions: Transaction[],
  byMonth?: Map<string, Transaction[]>
): MonthlyMetrics {
  const { key: currentMonthKey, monthName: currentMonthName } = getCurrentMonthYear();
  const currentMonthTransactions = byMonth
    ? (byMonth.get(currentMonthKey) ?? [])
    : transactions.filter((t) => t.date && t.date.startsWith(currentMonthKey));

  let currentMonthIncome = 0;
  let currentMonthExpense = 0;
  for (let i = 0; i < currentMonthTransactions.length; i++) {
    const t = currentMonthTransactions[i];
    if (t.kind === 'transfer') continue;
    if (t.type === 'credit') currentMonthIncome += t.amount;
    else currentMonthExpense += t.amount;
  }

  const currentMonthNet = currentMonthIncome - currentMonthExpense;
  const currentMonthSavingsRate = currentMonthIncome > 0 ? (currentMonthNet / currentMonthIncome) * 100 : 0;

  let averageMonthlyExpenses = 50000;
  if (byMonth && byMonth.size > 0) {
    let total = 0;
    let monthCount = 0;
    byMonth.forEach((list) => {
      let monthDebit = 0;
      let hasDebit = false;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t.kind === 'transfer') continue;
        if (t.type === 'debit') {
          hasDebit = true;
          monthDebit += Number.isFinite(t.amount) ? t.amount : 0;
        }
      }
      if (hasDebit) {
        total += monthDebit;
        monthCount++;
      }
    });
    if (monthCount > 0) averageMonthlyExpenses = total / monthCount;
  } else {
    const monthExpensesMap: Record<string, number> = {};
    for (let i = 0; i < transactions.length; i++) {
      const t = transactions[i];
      if (t.kind === 'transfer') continue;
      if (t.type === 'debit') {
        const ym = getMonthKey(t.date);
        if (ym) {
          monthExpensesMap[ym] = (monthExpensesMap[ym] || 0) + (Number.isFinite(t.amount) ? t.amount : 0);
        }
      }
    }
    const vals = Object.values(monthExpensesMap);
    if (vals.length > 0) {
      averageMonthlyExpenses = vals.reduce((a, b) => a + b, 0) / vals.length;
    }
  }

  return {
    currentMonthKey,
    currentMonthName,
    currentMonthTransactions,
    currentMonthIncome,
    currentMonthExpense,
    currentMonthNet,
    currentMonthSavingsRate,
    averageMonthlyExpenses,
  };
}

export interface PeriodDateRange {
  start: string;
  end: string;
  label: string;
}

export interface PeriodMetrics {
  periodMode: PeriodMode;
  label: string;
  shortLabel: 'Mo' | 'Qtr' | 'FY';
  start: string;
  end: string;
  transactions: Transaction[];
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
}

export function getPeriodDateRange(
  selectedMonth: string,
  periodMode: PeriodMode
): PeriodDateRange {
  const safeMonth = selectedMonth && /^\d{4}-\d{2}/.test(selectedMonth)
    ? selectedMonth
    : getCurrentMonthYear().key;
  const referenceDate = safeMonth.length === 7 ? `${safeMonth}-01` : safeMonth;
  const range = getPeriodRange(periodMode, referenceDate);
  return {
    start: range.startDate,
    end: range.endDate,
    label: range.label,
  };
}

export function computePeriodMetrics(
  transactions: Transaction[],
  selectedMonth: string,
  periodMode: PeriodMode
): PeriodMetrics {
  const { start, end, label } = getPeriodDateRange(selectedMonth, periodMode);
  const filtered: Transaction[] = [];
  let income = 0;
  let expense = 0;

  for (let i = 0; i < transactions.length; i++) {
    const t = transactions[i];
    if (!t.date) continue;
    const d = t.date.slice(0, 10);
    if (d < start || d > end) continue;
    filtered.push(t);
    if (t.kind === 'transfer') continue;
    if (t.type === 'credit') income += t.amount;
    else expense += t.amount;
  }

  const net = income - expense;
  const savingsRate = income > 0 ? (net / income) * 100 : 0;
  const shortLabel: 'Mo' | 'Qtr' | 'FY' =
    periodMode === 'fy' ? 'FY' : periodMode === 'quarterly' ? 'Qtr' : 'Mo';

  return {
    periodMode,
    label,
    shortLabel,
    start,
    end,
    transactions: filtered,
    income,
    expense,
    net,
    savingsRate,
  };
}

export function computeCategorySpendingForPeriod(
  transactions: Transaction[],
  categories: Category[],
  selectedMonth: string,
  periodMode: PeriodMode,
  budgets: Budget[] = []
): CategorySpendingItem[] {
  const { start, end } = getPeriodDateRange(selectedMonth, periodMode);
  const spendMap: Record<string, number> = {};

  for (let i = 0; i < transactions.length; i++) {
    const t = transactions[i];
    if (!t.date || t.kind === 'transfer' || t.type !== 'debit') continue;
    const d = t.date.slice(0, 10);
    if (d < start || d > end) continue;
    spendMap[t.category] = (spendMap[t.category] || 0) + (Number.isFinite(t.amount) ? t.amount : 0);
  }

  const budgetMultiplier = periodMode === 'fy' ? 12 : periodMode === 'quarterly' ? 3 : 1;
  const budgetMap = new Map(
    budgets.map((b) => [(b.category || '').toLowerCase(), b.monthlyLimit * budgetMultiplier])
  );
  const categoryInfoMap = new Map(categories.map((c) => [(c.name || '').toLowerCase(), c]));

  const result: CategorySpendingItem[] = Object.entries(spendMap).map(([categoryName, spent]) => {
    const budget = budgetMap.get((categoryName || '').toLowerCase()) || 0;
    const catInfo = categoryInfoMap.get((categoryName || '').toLowerCase());
    return {
      category: categoryName,
      spent,
      budget,
      percentUsed: budget > 0 ? (spent / budget) * 100 : 0,
      color: catInfo?.color || '#64748b',
      icon: catInfo?.icon || 'Tag',
    };
  });

  return result.sort((a, b) => b.spent - a.spent);
}

export interface InvestmentMetrics {
  totalInvestedAmount: number;
  totalInvestmentValue: number;
  totalInvestmentGainLoss: number;
  totalInvestmentGainLossPct: number;
}

export function computeInvestmentMetrics(investments: Investment[]): InvestmentMetrics {
  let totalInvestedAmount = 0;
  let totalInvestmentValue = 0;
  for (let i = 0; i < investments.length; i++) {
    totalInvestedAmount += investments[i].investedAmount;
    totalInvestmentValue += investments[i].currentValue;
  }
  const totalInvestmentGainLoss = totalInvestmentValue - totalInvestedAmount;
  const totalInvestmentGainLossPct =
    totalInvestedAmount > 0 ? (totalInvestmentGainLoss / totalInvestedAmount) * 100 : 0;
  return {
    totalInvestedAmount,
    totalInvestmentValue,
    totalInvestmentGainLoss,
    totalInvestmentGainLossPct,
  };
}

export function computeEmergencyRunwayMonths(
  emergencyFund: EmergencyFund,
  averageMonthlyExpenses: number
): number {
  const baseline = emergencyFund.manualTargetAmount
    ? emergencyFund.manualTargetAmount / emergencyFund.targetMonths
    : averageMonthlyExpenses;
  return baseline > 0 ? emergencyFund.currentSaved / baseline : 0;
}

export interface PeerBalanceMetrics {
  contactBalances: ContactBalance[];
  totalOwedToMe: number;
  totalIOwe: number;
  netSharedBalance: number;
  peerBalanceSummary: {
    totalOwedToMe: number;
    totalIOwe: number;
    net: number;
    displayText: string;
  };
}

export function computePeerBalances(
  contacts: Contact[],
  transactions: Transaction[],
  settlements: SettlementRecord[]
): PeerBalanceMetrics {
  let unnamedOwed = 0;
  let unnamedIOwe = 0;
  const splitsByContact = new Map<string, { owedToMe: number; iOweThem: number; latestDate: string }>();

  for (let i = 0; i < transactions.length; i++) {
    const t = transactions[i];
    if (!t.splitWith || !Array.isArray(t.splitWith)) continue;
    for (let j = 0; j < t.splitWith.length; j++) {
      const entry = t.splitWith[j];
      const fullAmount = entry.amount;
      const settledAmt = entry.settled
        ? (entry.settledAmount !== undefined ? entry.settledAmount : fullAmount)
        : (entry.settledAmount || 0);
      const remaining = Math.max(0, fullAmount - settledAmt);

      if (!entry.contactId) {
        if (remaining > 0) {
          if (entry.direction === 'they_owe_me') unnamedOwed += remaining;
          else unnamedIOwe += remaining;
        }
        continue;
      }

      let data = splitsByContact.get(entry.contactId);
      if (!data) {
        data = { owedToMe: 0, iOweThem: 0, latestDate: '' };
        splitsByContact.set(entry.contactId, data);
      }
      if (remaining > 0) {
        if (entry.direction === 'they_owe_me') data.owedToMe += remaining;
        else data.iOweThem += remaining;
      }
      if (t.date > data.latestDate) data.latestDate = t.date;
    }
  }

  const settlementsByContact = new Map<string, SettlementRecord[]>();
  for (let i = 0; i < settlements.length; i++) {
    const s = settlements[i];
    if (!s.contactId) continue;
    const list = settlementsByContact.get(s.contactId);
    if (list) list.push(s);
    else settlementsByContact.set(s.contactId, [s]);
  }

  let namedOwed = 0;
  let namedIOwe = 0;
  const balances: ContactBalance[] = [];

  for (let cIdx = 0; cIdx < contacts.length; cIdx++) {
    const contact = contacts[cIdx];
    const splitData = splitsByContact.get(contact.id);
    let owedToMe = splitData ? splitData.owedToMe : 0;
    let iOweThem = splitData ? splitData.iOweThem : 0;
    let lastUpdated =
      splitData && splitData.latestDate > contact.createdAt ? splitData.latestDate : contact.createdAt;

    const contactSettlements = settlementsByContact.get(contact.id);
    if (contactSettlements) {
      for (let i = 0; i < contactSettlements.length; i++) {
        const s = contactSettlements[i];
        let settlementApplicableAmount = 0;
        if (!s.sourceTransactionId) {
          settlementApplicableAmount = s.amount;
        } else if (s.reconciledSplits && s.reconciledSplits.length > 0) {
          let totalReconciled = 0;
          for (let r = 0; r < s.reconciledSplits.length; r++) {
            totalReconciled += s.reconciledSplits[r].amount;
          }
          settlementApplicableAmount = Math.max(0, s.amount - totalReconciled);
        }

        if (settlementApplicableAmount <= 0) {
          if (s.date > lastUpdated) lastUpdated = s.date;
          continue;
        }

        if (s.direction === 'they_owe_me') {
          const deduction = Math.min(owedToMe, settlementApplicableAmount);
          owedToMe -= deduction;
          const excess = settlementApplicableAmount - deduction;
          if (excess > 0) iOweThem += excess;
        } else if (s.direction === 'i_owe_them') {
          const deduction = Math.min(iOweThem, settlementApplicableAmount);
          iOweThem -= deduction;
          const excess = settlementApplicableAmount - deduction;
          if (excess > 0) owedToMe += excess;
        } else if (owedToMe >= iOweThem) {
          const deduction = Math.min(owedToMe, settlementApplicableAmount);
          owedToMe -= deduction;
          const leftover = settlementApplicableAmount - deduction;
          if (leftover > 0) iOweThem += leftover;
        } else {
          const deduction = Math.min(iOweThem, settlementApplicableAmount);
          iOweThem -= deduction;
          const leftover = settlementApplicableAmount - deduction;
          if (leftover > 0) owedToMe += leftover;
        }

        if (s.date > lastUpdated) lastUpdated = s.date;
      }
    }

    const netAmount = owedToMe - iOweThem;
    if (netAmount > 0) namedOwed += netAmount;
    else if (netAmount < 0) namedIOwe += Math.abs(netAmount);

    balances.push({
      contactId: contact.id,
      netAmount: Number(netAmount.toFixed(2)),
      lastUpdated,
    });
  }

  const totalOwedToMe = Number((namedOwed + unnamedOwed).toFixed(2));
  const totalIOwe = Number((namedIOwe + unnamedIOwe).toFixed(2));
  const netSharedBalance = Number((totalOwedToMe - totalIOwe).toFixed(2));

  let displayText = 'Split accounts settled';
  if (totalOwedToMe > 0 && totalIOwe > 0) {
    displayText = `Friends owe ₹${totalOwedToMe.toLocaleString('en-IN')} · You owe ₹${totalIOwe.toLocaleString('en-IN')}`;
  } else if (totalOwedToMe > 0) {
    displayText = `Friends owe ₹${totalOwedToMe.toLocaleString('en-IN')}`;
  } else if (totalIOwe > 0) {
    displayText = `You owe ₹${totalIOwe.toLocaleString('en-IN')}`;
  }

  return {
    contactBalances: balances,
    totalOwedToMe,
    totalIOwe,
    netSharedBalance,
    peerBalanceSummary: { totalOwedToMe, totalIOwe, net: netSharedBalance, displayText },
  };
}

export interface CategorySpendingItem {
  category: string;
  spent: number;
  budget: number;
  percentUsed: number;
  color: string;
  icon: string;
}

export function computeCategorySpendingThisMonth(
  currentMonthTransactions: Transaction[],
  budgets: Budget[],
  categories: Category[]
): CategorySpendingItem[] {
  const spendMap: Record<string, number> = {};
  for (let i = 0; i < currentMonthTransactions.length; i++) {
    const t = currentMonthTransactions[i];
    if (t.kind === 'transfer') continue;
    if (t.type === 'debit') {
      spendMap[t.category] = (spendMap[t.category] || 0) + t.amount;
    }
  }

  const budgetMap = new Map(budgets.map((b) => [(b.category || '').toLowerCase(), b.monthlyLimit]));
  const categoryInfoMap = new Map(categories.map((c) => [(c.name || '').toLowerCase(), c]));

  const result: CategorySpendingItem[] = Object.entries(spendMap).map(([categoryName, spent]) => {
    const budget = budgetMap.get((categoryName || '').toLowerCase()) || 0;
    const catInfo = categoryInfoMap.get((categoryName || '').toLowerCase());
    return {
      category: categoryName,
      spent,
      budget,
      percentUsed: budget > 0 ? (spent / budget) * 100 : 0,
      color: catInfo?.color || '#64748b',
      icon: catInfo?.icon || 'Tag',
    };
  });

  budgets.forEach((b) => {
    const lower = (b.category || '').toLowerCase();
    if (!result.some((r) => (r.category || '').toLowerCase() === lower)) {
      const catInfo = categoryInfoMap.get(lower);
      result.push({
        category: b.category,
        spent: 0,
        budget: b.monthlyLimit,
        percentUsed: 0,
        color: catInfo?.color || '#64748b',
        icon: catInfo?.icon || 'Tag',
      });
    }
  });

  return result.sort((a, b) => b.spent - a.spent);
}

export interface RecurringMetrics {
  upcomingRecurringPayments: Array<RecurringPayment & { nextDueDate: string; daysUntilDue: number }>;
  overdueRecurringPayments: Array<RecurringPayment & { dueDate: string; daysOverdue: number }>;
  totalMonthlyRecurringCommitment: number;
}

export function computeRecurringMetrics(
  recurringPayments: RecurringPayment[],
  recurringPaymentLogs: RecurringPaymentLog[]
): RecurringMetrics {
  const upcoming: Array<RecurringPayment & { nextDueDate: string; daysUntilDue: number }> = [];
  const overdue: Array<RecurringPayment & { dueDate: string; daysOverdue: number }> = [];
  let totalMonthlyRecurringCommitment = 0;

  for (let i = 0; i < recurringPayments.length; i++) {
    const p = recurringPayments[i];
    if (!p.isActive) continue;
    totalMonthlyRecurringCommitment += calculateMonthlyEquivalent(p.amount, p.frequency);
    const schedule = getPaymentSchedule(p, recurringPaymentLogs);
    if (schedule.activeDueDate) {
      if (schedule.isOverdue) {
        overdue.push({ ...p, dueDate: schedule.activeDueDate, daysOverdue: Math.abs(schedule.daysDiff) });
      } else {
        upcoming.push({ ...p, nextDueDate: schedule.activeDueDate, daysUntilDue: Math.max(0, schedule.daysDiff) });
      }
    }
  }

  overdue.sort((a, b) => b.daysOverdue - a.daysOverdue);
  upcoming.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  return { upcomingRecurringPayments: upcoming, overdueRecurringPayments: overdue, totalMonthlyRecurringCommitment };
}

export function computeFinancialAggregates(params: {
  transactions: Transaction[];
  byMonth: Map<string, Transaction[]>;
  budgets: Budget[];
  categories: Category[];
  emergencyFund: EmergencyFund;
  investments: Investment[];
  dreams: DreamGoal[];
}): FinancialAggregates {
  const monthly = computeMonthlyMetrics(params.transactions, params.byMonth);
  const inv = computeInvestmentMetrics(params.investments);
  const catSpend = computeCategorySpendingThisMonth(
    monthly.currentMonthTransactions,
    params.budgets,
    params.categories
  );
  const baseline = params.emergencyFund.manualTargetAmount
    ? params.emergencyFund.manualTargetAmount / params.emergencyFund.targetMonths
    : monthly.averageMonthlyExpenses;
  const runway = baseline > 0 ? params.emergencyFund.currentSaved / baseline : 0;

  const invBreakdownMap: Record<string, number> = {};
  params.investments.forEach((i) => {
    invBreakdownMap[i.type] = (invBreakdownMap[i.type] || 0) + i.currentValue;
  });

  return {
    currentMonthName: monthly.currentMonthName,
    monthlyIncome: monthly.currentMonthIncome,
    monthlyExpenses: monthly.currentMonthExpense,
    netSavings: monthly.currentMonthNet,
    savingsRate: monthly.currentMonthSavingsRate,
    categorySpending: catSpend.map((c) => ({
      category: c.category,
      spent: c.spent,
      budget: c.budget > 0 ? c.budget : undefined,
      percentUsed: c.budget > 0 ? c.percentUsed : undefined,
    })),
    emergencyFund: {
      target: params.emergencyFund.manualTargetAmount || baseline * params.emergencyFund.targetMonths,
      saved: params.emergencyFund.currentSaved,
      monthsCovered: runway,
      targetMonths: params.emergencyFund.targetMonths,
    },
    investments: {
      totalInvested: inv.totalInvestedAmount,
      currentValue: inv.totalInvestmentValue,
      totalGainLoss: inv.totalInvestmentGainLoss,
      gainLossPercent: inv.totalInvestmentGainLossPct,
      breakdown: Object.entries(invBreakdownMap).map(([type, value]) => ({ type, value })),
    },
    goals: params.dreams.map((d) => ({
      name: d.name,
      target: d.targetAmount,
      saved: d.currentSaved,
      targetDate: d.targetDate,
      percentComplete: d.targetAmount > 0 ? (d.currentSaved / d.targetAmount) * 100 : 0,
    })),
  };
}
