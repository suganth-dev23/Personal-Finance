import { useMemo } from 'react';
import { Account, RecurringPayment, Transaction } from '../types/finance';
import { getMonthKey } from '../utils/date';
import {
  projectDailyCashFlowRunway,
  type RunwayProjectionResult,
} from '../utils/runwayProjection';

export type RunwayStatus = 'sustainable' | 'abundant' | 'healthy' | 'moderate' | 'critical';

export interface CashFlowRunwayResult {
  averageMonthlyIncome: number;
  averageMonthlyExpense: number;
  netMonthlyCashFlow: number; // positive = surplus, negative = deficit/burn
  monthlyBurnRate: number; // >= 0 (only positive if spending exceeds income)
  runwayMonths: number; // months of runway based on net burn
  expenseOnlyRunwayMonths: number; // months if income drops to 0
  status: RunwayStatus;
  statusLabel: string;
  statusColor: string;
  totalLiquidBalance: number;
  projection30: RunwayProjectionResult;
  projection90: RunwayProjectionResult;
}

export interface UseCashFlowRunwayOptions {
  recurringPayments?: readonly RecurringPayment[];
  accounts?: readonly Account[];
  creditCardDuesByAccountId?: Map<string, number>;
  safetyBuffer?: number;
}

/**
 * Hook to estimate months of cash-flow runway and daily 30/90-day projected balances
 * combining liquid balances, scheduled recurring bills, credit card dues, and rolling 90d spend.
 */
export function useCashFlowRunway(
  transactions: Transaction[],
  currentBalance: number,
  options?: UseCashFlowRunwayOptions
): CashFlowRunwayResult {
  const recurringPayments = options?.recurringPayments;
  const accounts = options?.accounts;
  const creditCardDuesByAccountId = options?.creditCardDuesByAccountId;
  const safetyBuffer = options?.safetyBuffer;

  return useMemo(() => {
    const monthlyData: Record<string, { income: number; expense: number }> = {};

    (transactions || []).forEach(tx => {
      if (!tx || tx.kind === 'transfer') return;
      const ym = getMonthKey(tx.date);
      if (!ym) return;
      if (!monthlyData[ym]) {
        monthlyData[ym] = { income: 0, expense: 0 };
      }
      const amt = Number.isFinite(tx.amount) ? tx.amount : 0;
      if (tx.type === 'credit') {
        monthlyData[ym].income += amt;
      } else {
        monthlyData[ym].expense += amt;
      }
    });

    const months = Object.keys(monthlyData);
    const monthsCount = Math.max(1, months.length);

    let totalIncome = 0;
    let totalExpense = 0;

    months.forEach(m => {
      totalIncome += monthlyData[m].income;
      totalExpense += monthlyData[m].expense;
    });

    const averageMonthlyIncome = months.length > 0 ? totalIncome / monthsCount : 0;
    const averageMonthlyExpense = months.length > 0 ? totalExpense / monthsCount : 0;
    const netMonthlyCashFlow = averageMonthlyIncome - averageMonthlyExpense;

    const monthlyBurnRate = netMonthlyCashFlow < 0 ? Math.abs(netMonthlyCashFlow) : 0;

    const safeCurrentBalance = Number.isFinite(currentBalance) ? currentBalance : 0;
    const liquidBalance = Math.max(0, safeCurrentBalance);

    const expenseOnlyRunwayMonths =
      averageMonthlyExpense > 0 ? Number((liquidBalance / averageMonthlyExpense).toFixed(1)) : 0;

    let runwayMonths = 0;
    let status: RunwayStatus = 'healthy';
    let statusLabel = 'Healthy Runway';
    let statusColor = 'text-emerald-600 dark:text-emerald-400';

    if (currentBalance < 0) {
      if (netMonthlyCashFlow > 0) {
        runwayMonths = Number((Math.abs(currentBalance) / netMonthlyCashFlow).toFixed(1));
        status = 'moderate';
        statusLabel = `Overdraft (~${runwayMonths}mo to clear)`;
        statusColor = 'text-amber-600 dark:text-amber-400';
      } else {
        runwayMonths = 0;
        status = 'critical';
        statusLabel = 'Overdraft (Deficit / Burn)';
        statusColor = 'text-rose-600 dark:text-rose-400';
      }
    } else if (averageMonthlyExpense === 0 && liquidBalance === 0) {
      status = 'moderate';
      statusLabel = 'No Activity';
      statusColor = 'text-slate-500';
      runwayMonths = 0;
    } else if (netMonthlyCashFlow >= 0) {
      status = 'sustainable';
      statusLabel = 'Cash-Flow Positive (+ Surplus)';
      statusColor = 'text-emerald-600 dark:text-emerald-400';
      runwayMonths = Infinity;
    } else {
      runwayMonths = monthlyBurnRate > 0 ? Number((liquidBalance / monthlyBurnRate).toFixed(1)) : 0;

      if (runwayMonths >= 12) {
        status = 'abundant';
        statusLabel = 'Abundant Runway (12+ months)';
        statusColor = 'text-teal-600 dark:text-teal-400';
      } else if (runwayMonths >= 6) {
        status = 'healthy';
        statusLabel = 'Healthy Runway (6-12 months)';
        statusColor = 'text-emerald-600 dark:text-emerald-400';
      } else if (runwayMonths >= 3) {
        status = 'moderate';
        statusLabel = 'Moderate Runway (3-6 months)';
        statusColor = 'text-amber-600 dark:text-amber-400';
      } else {
        status = 'critical';
        statusLabel = 'Critical Runway (< 3 months)';
        statusColor = 'text-rose-600 dark:text-rose-400';
      }
    }

    const projection30 = projectDailyCashFlowRunway({
      startingLiquidBalance: liquidBalance,
      transactions,
      recurringPayments,
      accounts,
      creditCardDuesByAccountId,
      horizonDays: 30,
      safetyBuffer,
    });
    const projection90 = projectDailyCashFlowRunway({
      startingLiquidBalance: liquidBalance,
      transactions,
      recurringPayments,
      accounts,
      creditCardDuesByAccountId,
      horizonDays: 90,
      safetyBuffer,
    });

    return {
      averageMonthlyIncome,
      averageMonthlyExpense,
      netMonthlyCashFlow,
      monthlyBurnRate,
      runwayMonths,
      expenseOnlyRunwayMonths,
      status,
      statusLabel,
      statusColor,
      totalLiquidBalance: liquidBalance,
      projection30,
      projection90,
    };
  }, [transactions, currentBalance, recurringPayments, accounts, creditCardDuesByAccountId, safetyBuffer]);
}
