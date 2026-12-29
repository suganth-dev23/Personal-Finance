import { describe, expect, it } from 'vitest';
import type { Account, RecurringPayment, Transaction } from '../../types/finance';
import { projectDailyCashFlowRunway } from '../runwayProjection';

describe('30/90-Day Predictive Cash-Flow Runway', () => {
  it('detects exact safety buffer breach date with recurring bill and credit card due date', () => {
    const startDate = new Date(2026, 11, 1); // 2026-12-01
    const recurring: RecurringPayment[] = [
      {
        id: 'r1',
        name: 'House Rent',
        amount: 30000,
        category: 'Housing',
        frequency: 'monthly',
        dayOfMonth: 5,
        startDate: '2026-01-05',
        isActive: true,
        autoLogTransaction: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];
    const accounts: Account[] = [
      {
        id: 'cc1',
        name: 'HDFC Millennia',
        type: 'credit_card',
        balance: -15000,
        creditLimit: 100000,
        dueDay: 10,
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ];
    const dues = new Map<string, number>([['cc1', 15000]]);

    const res = projectDailyCashFlowRunway({
      startingLiquidBalance: 60000,
      transactions: [],
      recurringPayments: recurring,
      accounts,
      creditCardDuesByAccountId: dues,
      horizonDays: 30,
      safetyBuffer: 25000,
      startDate,
    });

    // After rent on Dec 5 -> 30,000 (above 25k); after CC due on Dec 10 -> 15,000 (below 25k)
    expect(res.points).toHaveLength(30);
    expect(res.breachDate).toBe('2026-12-10');
    expect(res.endingBalance).toBe(15000);
  });

  it('handles zero-expense edge cases cleanly with no breach or NaN', () => {
    const txs: Transaction[] = [];
    const res = projectDailyCashFlowRunway({
      startingLiquidBalance: 50000,
      transactions: txs,
      horizonDays: 90,
      safetyBuffer: 20000,
      startDate: new Date(2026, 11, 1),
    });

    expect(res.points).toHaveLength(90);
    expect(res.avgDailyDiscretionarySpend).toBe(0);
    expect(res.breachDate).toBeNull();
    expect(res.endingBalance).toBe(50000);
  });

  it('computes rolling 90-day discretionary daily average excluding transfers', () => {
    const startDate = new Date(2026, 11, 29);
    const txs: Transaction[] = [
      {
        id: 't1',
        date: '2026-12-20',
        amount: 9000,
        type: 'debit',
        category: 'Food & Dining',
        paymentMethod: 'UPI',
        description: 'Dining',
        source: 'manual',
        createdAt: '2026-12-20T00:00:00Z',
      },
      {
        id: 't2',
        date: '2026-12-21',
        amount: 90000,
        type: 'debit',
        kind: 'transfer',
        category: 'Others',
        paymentMethod: 'Bank Transfer',
        description: 'Transfer',
        source: 'manual',
        createdAt: '2026-12-21T00:00:00Z',
      },
    ];
    const res = projectDailyCashFlowRunway({
      startingLiquidBalance: 10000,
      transactions: txs,
      horizonDays: 30,
      safetyBuffer: 5000,
      startDate,
    });
    expect(res.avgDailyDiscretionarySpend).toBe(100); // 9000 / 90
    expect(res.endingBalance).toBe(7000);
    expect(res.breachDate).toBeNull();
  });
});
