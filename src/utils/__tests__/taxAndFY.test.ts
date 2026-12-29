import { describe, expect, it } from 'vitest';
import type { Category, Investment, Transaction } from '../../types/finance';
import { getFinancialYearRange, getPeriodRange } from '../date';
import {
  EQUITY_LTCG_EXEMPTION,
  SECTION_80C_LIMIT,
  SECTION_80CCD_1B_LIMIT,
  computeIndianTaxSummary,
} from '../taxHelpers';
import {
  computeCategorySpendingForPeriod,
  computePeriodMetrics,
  getPeriodDateRange,
} from '../../store/selectors';

describe('Indian Financial Year (Apr–Mar) & Tax Intelligence', () => {
  it('handles exact Mar 31 and Apr 1 FY boundary dates', () => {
    const mar31 = getFinancialYearRange('2026-03-31');
    expect(mar31.label).toBe('FY 2025–26');
    expect(mar31.startDate).toBe('2025-04-01');
    expect(mar31.endDate).toBe('2026-03-31');

    const apr01 = getFinancialYearRange('2026-04-01');
    expect(apr01.label).toBe('FY 2026–27');
    expect(apr01.startDate).toBe('2026-04-01');
    expect(apr01.endDate).toBe('2027-03-31');

    const q1 = getPeriodRange('quarterly', '2026-05-15');
    expect(q1.label).toBe('Q1 FY 2026–27');
    expect(q1.startDate).toBe('2026-04-01');
    expect(q1.endDate).toBe('2026-06-30');

    const q4 = getPeriodRange('quarterly', '2027-01-10');
    expect(q4.label).toBe('Q4 FY 2026–27');
    expect(q4.startDate).toBe('2027-01-01');
    expect(q4.endDate).toBe('2027-03-31');
  });

  it('caps 80C, 80CCD(1B), and computes remaining ₹1.25L equity LTCG exemption', () => {
    const txs: Transaction[] = [
      {
        id: 'tx-elss',
        date: '2026-06-01',
        amount: 180000,
        type: 'debit',
        category: 'Investments',
        paymentMethod: 'Net Banking',
        description: 'ELSS Tax Saver Lump Sum',
        tags: ['80C'],
        source: 'manual',
        createdAt: '2026-06-01T00:00:00Z',
      },
      {
        id: 'tx-prev-fy',
        date: '2026-03-31',
        amount: 50000,
        type: 'debit',
        category: 'Insurance',
        paymentMethod: 'UPI',
        description: 'Old FY Health Insurance',
        tags: ['80D'],
        source: 'manual',
        createdAt: '2026-03-31T00:00:00Z',
      },
      {
        id: 'tx-80d',
        date: '2026-04-01',
        amount: 20000,
        type: 'debit',
        category: 'Insurance',
        paymentMethod: 'UPI',
        description: 'Health Insurance Premium',
        tags: ['80D'],
        source: 'manual',
        createdAt: '2026-04-01T00:00:00Z',
      },
      {
        id: 'tx-nps',
        date: '2026-09-10',
        amount: 60000,
        type: 'debit',
        category: 'Investments',
        paymentMethod: 'Net Banking',
        description: 'NPS Tier 1',
        tags: ['80CCD(1B)'],
        source: 'manual',
        createdAt: '2026-09-10T00:00:00Z',
      },
    ];

    const investments: Investment[] = [
      {
        id: 'inv-ltcg',
        name: 'Nifty 50 Index Fund',
        type: 'Mutual Funds',
        investedAmount: 200000,
        currentValue: 375000, // 175k gain > 125k exemption -> 50k taxable @ 12.5% = 6250
        startDate: '2024-01-01',
        lastUpdated: '2026-12-01',
      },
      {
        id: 'inv-stcg',
        name: 'Short Term Stock',
        type: 'Stocks',
        investedAmount: 100000,
        currentValue: 130000, // 30k STCG @ 20% = 6000
        startDate: '2026-08-01',
        lastUpdated: '2026-12-01',
      },
    ];

    const summary = computeIndianTaxSummary(txs, investments, '2026-12-29');
    expect(summary.fy.label).toBe('FY 2026–27');
    expect(summary.section80C.claimed).toBe(180000);
    expect(summary.section80C.limit).toBe(SECTION_80C_LIMIT);
    expect(summary.section80C.remaining).toBe(0);
    expect(summary.section80D.claimed).toBe(20000); // excludes Mar 31 from previous FY!
    expect(summary.section80CCD1B.claimed).toBe(60000);
    expect(summary.section80CCD1B.limit).toBe(SECTION_80CCD_1B_LIMIT);
    expect(summary.totalDeductionsEligible).toBe(SECTION_80C_LIMIT + 20000 + SECTION_80CCD_1B_LIMIT);

    expect(summary.capitalGains.ltcgUnrealizedOrRealized).toBe(175000);
    expect(summary.capitalGains.ltcgExemptionLimit).toBe(EQUITY_LTCG_EXEMPTION);
    expect(summary.capitalGains.ltcgExemptionRemaining).toBe(0);
    expect(summary.capitalGains.estimatedTaxableLTCG).toBe(50000);
    expect(summary.capitalGains.estimatedLTCGTax).toBe(6250);
    expect(summary.capitalGains.estimatedSTCGTax).toBe(6000);
  });

  it('computes period metrics and category spending across monthly, quarterly, and Indian FY ranges', () => {
    const txs: Transaction[] = [
      {
        id: 'prev-fy-mar31',
        date: '2026-03-31',
        amount: 90000,
        type: 'credit',
        category: 'Salary',
        paymentMethod: 'Net Banking',
        description: 'Prior FY Salary',
        source: 'manual',
        createdAt: '2026-03-31T00:00:00Z',
      },
      {
        id: 'q1-apr01',
        date: '2026-04-01',
        amount: 100000,
        type: 'credit',
        category: 'Salary',
        paymentMethod: 'Net Banking',
        description: 'Apr Salary',
        source: 'manual',
        createdAt: '2026-04-01T00:00:00Z',
      },
      {
        id: 'q1-may-food',
        date: '2026-05-10',
        amount: 10000,
        type: 'debit',
        category: 'Food',
        paymentMethod: 'UPI',
        description: 'May Groceries',
        source: 'manual',
        createdAt: '2026-05-10T00:00:00Z',
      },
      {
        id: 'q3-oct-rent',
        date: '2026-10-05',
        amount: 25000,
        type: 'debit',
        category: 'Housing',
        paymentMethod: 'Net Banking',
        description: 'Oct Rent',
        source: 'manual',
        createdAt: '2026-10-05T00:00:00Z',
      },
      {
        id: 'q3-dec-sal',
        date: '2026-12-01',
        amount: 50000,
        type: 'credit',
        category: 'Salary',
        paymentMethod: 'Net Banking',
        description: 'Dec Salary',
        source: 'manual',
        createdAt: '2026-12-01T00:00:00Z',
      },
      {
        id: 'q3-dec-food',
        date: '2026-12-12',
        amount: 5000,
        type: 'debit',
        category: 'Food',
        paymentMethod: 'UPI',
        description: 'Dec Dining',
        source: 'manual',
        createdAt: '2026-12-12T00:00:00Z',
      },
      {
        id: 'q3-dec-transfer',
        date: '2026-12-15',
        amount: 15000,
        type: 'debit',
        kind: 'transfer',
        category: 'Transfer',
        paymentMethod: 'Net Banking',
        description: 'Self transfer',
        source: 'manual',
        createdAt: '2026-12-15T00:00:00Z',
      },
    ];

    const categories: Category[] = [
      { id: 'c-food', name: 'Food', type: 'expense', icon: 'Utensils', color: '#f59e0b' },
      { id: 'c-house', name: 'Housing', type: 'expense', icon: 'Home', color: '#2563eb' },
    ];

    const monthlyRange = getPeriodDateRange('2026-12', 'monthly');
    expect(monthlyRange).toEqual({ start: '2026-12-01', end: '2026-12-31', label: 'Dec 2026' });

    const monthly = computePeriodMetrics(txs, '2026-12', 'monthly');
    expect(monthly.income).toBe(50000);
    expect(monthly.expense).toBe(5000); // excludes transfer
    expect(monthly.net).toBe(45000);
    expect(monthly.savingsRate).toBe(90);

    const quarterly = computePeriodMetrics(txs, '2026-12', 'quarterly');
    expect(quarterly.label).toBe('Q3 FY 2026–27');
    expect(quarterly.income).toBe(50000);
    expect(quarterly.expense).toBe(30000); // Oct rent + Dec food
    expect(quarterly.net).toBe(20000);

    const fy = computePeriodMetrics(txs, '2026-12', 'fy');
    expect(fy.label).toBe('FY 2026–27');
    expect(fy.start).toBe('2026-04-01');
    expect(fy.end).toBe('2027-03-31');
    expect(fy.income).toBe(150000); // excludes Mar 31 prev FY
    expect(fy.expense).toBe(40000); // May food + Oct rent + Dec food, excludes transfer
    expect(fy.net).toBe(110000);

    const fyCategories = computeCategorySpendingForPeriod(txs, categories, '2026-12', 'fy');
    expect(fyCategories.map((c) => [c.category, c.spent])).toEqual([
      ['Housing', 25000],
      ['Food', 15000],
    ]);
  });
});
