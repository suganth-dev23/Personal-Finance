import { describe, expect, it } from 'vitest';
import type { Account, Transaction } from '../../types/finance';
import {
  computeAccountBalances,
  computeLiquidBalance,
  computeNetAccountWorth,
  seedAccountsFromTransactions,
} from '../accountHelpers';
import { computeCategorySpendingThisMonth, computeMonthlyMetrics, computeTotalBalance } from '../../store/selectors';
import { getCurrentMonthYear } from '../date';

describe('Multi-Account Ledger & Double-Entry Transfers', () => {
  const baseAccounts: Account[] = [
    {
      id: 'acct-savings',
      name: 'HDFC Savings',
      type: 'savings',
      balance: 100000,
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'acct-cc',
      name: 'ICICI Credit Card',
      type: 'credit_card',
      balance: 0,
      creditLimit: 100000,
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  it('keeps total net worth invariant under double-entry credit card bill payment', () => {
    const spendTx: Transaction = {
      id: 't1',
      date: '2026-12-10',
      amount: 40000,
      type: 'debit',
      accountId: 'acct-cc',
      category: 'Shopping',
      paymentMethod: 'Credit Card',
      description: 'Laptop accessories',
      source: 'manual',
      createdAt: '2026-12-10T10:00:00Z',
    };

    const beforeTransfer = computeAccountBalances(baseAccounts, [spendTx]);
    expect(computeNetAccountWorth(beforeTransfer)).toBe(60000);
    const ccBefore = beforeTransfer.find((b) => b.account.id === 'acct-cc')!;
    expect(ccBefore.owedAmount).toBe(40000);
    expect(ccBefore.utilizationPct).toBe(40);
    expect(ccBefore.isHighUtilization).toBe(true);

    const transferTx: Transaction = {
      id: 't2',
      date: '2026-12-15',
      amount: 25000,
      type: 'debit',
      kind: 'transfer',
      accountId: 'acct-savings',
      toAccountId: 'acct-cc',
      category: 'Others',
      paymentMethod: 'Bank Transfer',
      description: 'Credit card bill payment',
      source: 'manual',
      createdAt: '2026-12-15T10:00:00Z',
    };

    const afterTransfer = computeAccountBalances(baseAccounts, [spendTx, transferTx]);
    expect(computeNetAccountWorth(afterTransfer)).toBe(60000);
    expect(computeLiquidBalance(afterTransfer)).toBe(75000);

    const ccAfter = afterTransfer.find((b) => b.account.id === 'acct-cc')!;
    expect(ccAfter.owedAmount).toBe(15000);
    expect(ccAfter.utilizationPct).toBe(15);
    expect(ccAfter.isHighUtilization).toBe(false);
  });

  it('never double-counts transfers in income, expense, total balance, or category spend', () => {
    const { key } = getCurrentMonthYear();
    const txs: Transaction[] = [
      {
        id: 'inc',
        date: `${key}-01`,
        amount: 80000,
        type: 'credit',
        category: 'Salary & Income',
        paymentMethod: 'Net Banking',
        description: 'Salary',
        source: 'manual',
        createdAt: `${key}-01T00:00:00Z`,
      },
      {
        id: 'exp',
        date: `${key}-05`,
        amount: 10000,
        type: 'debit',
        category: 'Food & Dining',
        paymentMethod: 'UPI',
        description: 'Groceries',
        source: 'manual',
        createdAt: `${key}-05T00:00:00Z`,
      },
      {
        id: 'xfer',
        date: `${key}-10`,
        amount: 30000,
        type: 'debit',
        kind: 'transfer',
        accountId: 'acct-savings',
        toAccountId: 'acct-cc',
        category: 'Food & Dining',
        paymentMethod: 'Bank Transfer',
        description: 'Internal transfer',
        source: 'manual',
        createdAt: `${key}-10T00:00:00Z`,
      },
    ];

    expect(computeTotalBalance(txs)).toBe(70000);
    const monthly = computeMonthlyMetrics(txs);
    expect(monthly.currentMonthIncome).toBe(80000);
    expect(monthly.currentMonthExpense).toBe(10000);
    expect(monthly.currentMonthNet).toBe(70000);

    const catSpend = computeCategorySpendingThisMonth(txs, [], []);
    const food = catSpend.find((c) => c.category === 'Food & Dining');
    expect(food?.spent).toBe(10000);
  });

  it('seeds default accounts losslessly from legacy paymentMethod values', () => {
    const legacyTxs: Transaction[] = [
      {
        id: 'l1',
        date: '2026-10-01',
        amount: 500,
        type: 'debit',
        category: 'Food & Dining',
        paymentMethod: 'Credit Card',
        description: 'Dinner',
        source: 'manual',
        createdAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 'l2',
        date: '2026-10-02',
        amount: 200,
        type: 'debit',
        category: 'Food & Dining',
        paymentMethod: 'Cash',
        description: 'Tea',
        source: 'manual',
        createdAt: '2026-10-02T00:00:00Z',
      },
    ];

    const first = seedAccountsFromTransactions(legacyTxs, []);
    expect(first.created.map((a) => a.type).sort()).toEqual(['cash', 'credit_card', 'savings']);

    // Re-running migration should create zero duplicates
    const second = seedAccountsFromTransactions(legacyTxs, first.accounts);
    expect(second.created.length).toBe(0);
    expect(second.accounts.length).toBe(first.accounts.length);
  });
});
