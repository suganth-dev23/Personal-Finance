import { useMemo } from 'react';
import { useFinanceStore } from './useFinanceStore';
import { getCurrentMonthYear } from '../utils/date';
import {
  computeAccountBalances,
  computeLiquidBalance,
  computeNetAccountWorth,
  type ComputedAccountBalance,
} from '../utils/accountHelpers';
import {
  computeCategorySpendingForPeriod,
  computeCategorySpendingThisMonth,
  computeEmergencyRunwayMonths,
  computeInvestmentMetrics,
  computeMonthlyMetrics,
  computePeerBalances,
  computePeriodMetrics,
  computeRecurringMetrics,
  computeTotalBalance,
} from './selectors';

export function useAccountBalances(): ComputedAccountBalance[] {
  const accounts = useFinanceStore((s) => s.accounts);
  const transactions = useFinanceStore((s) => s.transactions);
  return useMemo(() => computeAccountBalances(accounts, transactions), [accounts, transactions]);
}

export function useCreditCardAlerts(): ComputedAccountBalance[] {
  const balances = useAccountBalances();
  return useMemo(
    () => balances.filter((b) => b.account.type === 'credit_card' && b.isHighUtilization),
    [balances]
  );
}

export function useTotalBalance(): number {
  const accounts = useFinanceStore((s) => s.accounts);
  const transactions = useFinanceStore((s) => s.transactions);
  return useMemo(() => {
    if (accounts.length === 0) return computeTotalBalance(transactions);
    const balances = computeAccountBalances(accounts, transactions);
    return computeLiquidBalance(balances);
  }, [accounts, transactions]);
}

export function useMonthlyMetrics() {
  const transactions = useFinanceStore((s) => s.transactions);
  const byMonth = useFinanceStore((s) => s.byMonth);
  return useMemo(() => computeMonthlyMetrics(transactions, byMonth), [transactions, byMonth]);
}

export function usePeriodMetrics(selectedMonth?: string) {
  const transactions = useFinanceStore((s) => s.transactions);
  const periodMode = useFinanceStore((s) => s.periodMode);
  const monthKey = selectedMonth ?? getCurrentMonthYear().key;
  return useMemo(
    () => computePeriodMetrics(transactions, monthKey, periodMode),
    [transactions, monthKey, periodMode]
  );
}

export function usePeriodCategorySpending(selectedMonth?: string) {
  const transactions = useFinanceStore((s) => s.transactions);
  const categories = useFinanceStore((s) => s.categories);
  const budgets = useFinanceStore((s) => s.budgets);
  const periodMode = useFinanceStore((s) => s.periodMode);
  const monthKey = selectedMonth ?? getCurrentMonthYear().key;
  return useMemo(
    () => computeCategorySpendingForPeriod(transactions, categories, monthKey, periodMode, budgets),
    [transactions, categories, monthKey, periodMode, budgets]
  );
}

export function useInvestmentMetrics() {
  const investments = useFinanceStore((s) => s.investments);
  return useMemo(() => computeInvestmentMetrics(investments), [investments]);
}

export function useGoalsTotals() {
  const dreams = useFinanceStore((s) => s.dreams);
  return useMemo(() => {
    let totalGoalsTarget = 0;
    let totalGoalsSaved = 0;
    for (let i = 0; i < dreams.length; i++) {
      totalGoalsTarget += dreams[i].targetAmount;
      totalGoalsSaved += dreams[i].currentSaved;
    }
    return { totalGoalsTarget, totalGoalsSaved };
  }, [dreams]);
}

export function useEmergencyFundRunwayMonths(): number {
  const emergencyFund = useFinanceStore((s) => s.emergencyFund);
  const { averageMonthlyExpenses } = useMonthlyMetrics();
  return useMemo(
    () => computeEmergencyRunwayMonths(emergencyFund, averageMonthlyExpenses),
    [emergencyFund, averageMonthlyExpenses]
  );
}

export function usePeerBalances() {
  const contacts = useFinanceStore((s) => s.contacts);
  const transactions = useFinanceStore((s) => s.transactions);
  const settlements = useFinanceStore((s) => s.settlements);
  return useMemo(
    () => computePeerBalances(contacts, transactions, settlements),
    [contacts, transactions, settlements]
  );
}

export function useTotalNetWorth(): number {
  const accounts = useFinanceStore((s) => s.accounts);
  const transactions = useFinanceStore((s) => s.transactions);
  const { totalInvestmentValue } = useInvestmentMetrics();
  const { netSharedBalance } = usePeerBalances();
  return useMemo(() => {
    const acctWorth =
      accounts.length > 0
        ? computeNetAccountWorth(computeAccountBalances(accounts, transactions))
        : computeTotalBalance(transactions);
    return Number((acctWorth + totalInvestmentValue + netSharedBalance).toFixed(2));
  }, [accounts, transactions, totalInvestmentValue, netSharedBalance]);
}

export function useCategorySpendingThisMonth() {
  const { currentMonthTransactions } = useMonthlyMetrics();
  const budgets = useFinanceStore((s) => s.budgets);
  const categories = useFinanceStore((s) => s.categories);
  return useMemo(
    () => computeCategorySpendingThisMonth(currentMonthTransactions, budgets, categories),
    [currentMonthTransactions, budgets, categories]
  );
}

export function useRecurringMetrics() {
  const recurringPayments = useFinanceStore((s) => s.recurringPayments);
  const recurringPaymentLogs = useFinanceStore((s) => s.recurringPaymentLogs);
  return useMemo(
    () => computeRecurringMetrics(recurringPayments, recurringPaymentLogs),
    [recurringPayments, recurringPaymentLogs]
  );
}
