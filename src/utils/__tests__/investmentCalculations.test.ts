import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  calculateCAGR,
  calculateXIRR,
  calculateInvestmentAnnualReturn,
  getInvestmentInceptionDate,
} from '../investmentCalculations';

afterEach(() => {
  vi.useRealTimers();
});

describe('investmentCalculations', () => {
  describe('calculateCAGR', () => {
    it('calculates CAGR accurately over multi-year horizons', () => {
      // ₹10,000 doubled to ₹20,000 in 3 years -> ~25.99%
      const cagr = calculateCAGR(10000, 20000, 3);
      expect(cagr).not.toBeNull();
      expect(cagr!).toBeCloseTo(25.99, 1);
    });

    it('returns null for non-positive or invalid inputs', () => {
      expect(calculateCAGR(0, 1000, 1)).toBeNull();
      expect(calculateCAGR(1000, 0, 1)).toBeNull();
      expect(calculateCAGR(1000, 1000, 0)).toBeNull();
      expect(calculateCAGR(-100, 1000, 1)).toBeNull();
    });
  });

  describe('calculateXIRR', () => {
    it('calculates XIRR accurately for multiple staggered investments', () => {
      // Invested ₹10,000 on 2024-01-01, another ₹10,000 on 2025-01-01, valued at ₹25,000 on 2026-01-01
      const cashFlows = [
        { date: '2024-01-01', amount: -10000 },
        { date: '2025-01-01', amount: -10000 },
        { date: '2026-01-01', amount: 25000 },
      ];
      const xirr = calculateXIRR(cashFlows);
      expect(xirr).not.toBeNull();
      // Rate is approximately 16.3%
      expect(xirr!).toBeGreaterThan(15);
      expect(xirr!).toBeLessThan(18);
    });

    it('returns null when cashflows lack either inflows or outflows', () => {
      expect(calculateXIRR([{ date: '2024-01-01', amount: -10000 }])).toBeNull();
      expect(calculateXIRR([
        { date: '2024-01-01', amount: 10000 },
        { date: '2025-01-01', amount: 20000 },
      ])).toBeNull();
    });

    it('handles invalid dates and non-finite amounts without NaN or Infinity', () => {
      expect(calculateXIRR([
        { date: 'not-a-date', amount: -10000 },
        { date: '2025-01-01', amount: 12000 },
      ])).toBeNull();
      expect(calculateXIRR([
        { date: '2024-01-01', amount: -Infinity },
        { date: '2025-01-01', amount: NaN },
      ])).toBeNull();
    });
  });

  describe('getInvestmentInceptionDate', () => {
    it('prefers startDate if set', () => {
      const inv = { startDate: '2024-05-15', createdAt: '2025-01-01T00:00:00.000Z' };
      expect(getInvestmentInceptionDate(inv)).toBe('2024-05-15');
    });

    it('extracts YYYY-MM-DD from ISO createdAt if startDate is absent', () => {
      const inv = { createdAt: '2025-03-20T10:30:00.000Z' };
      expect(getInvestmentInceptionDate(inv)).toBe('2025-03-20');
    });
  });

  describe('calculateInvestmentAnnualReturn', () => {
    it('returns CAGR for single holding with inception >= 90 days', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
      const inv = {
        startDate: '2024-01-01',
        investedAmount: 10000,
        currentValue: 15000,
      };
      const res = calculateInvestmentAnnualReturn(inv);
      expect(res).not.toBeNull();
      expect(res!.label).toBe('CAGR');
      expect(res!.rate).toBeGreaterThan(20);
      expect(res!.rate).toBeLessThan(25);
    });

    it('calculates XIRR accurately for pure SIP', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
      const inv = {
        investedAmount: 20000,
        currentValue: 25000,
        logs: [
          { date: '2024-01-01', investedDelta: 10000 },
          { date: '2025-01-01', investedDelta: 10000 },
        ],
      };
      const res = calculateInvestmentAnnualReturn(inv);
      expect(res).not.toBeNull();
      expect(res!.label).toBe('XIRR');
      expect(res!.rate).toBeGreaterThan(15);
      expect(res!.rate).toBeLessThan(18);
    });

    it('includes pre-log initial capital for lump sum + SIP', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
      // Lump sum ₹10,000 on 2024-01-01 (pre-log), SIP ₹10,000 on 2025-01-01 (logged), current value ₹25,000
      const inv = {
        startDate: '2024-01-01',
        investedAmount: 20000,
        currentValue: 25000,
        logs: [
          { date: '2025-01-01', investedDelta: 10000 },
        ],
      };
      const res = calculateInvestmentAnnualReturn(inv);
      expect(res).not.toBeNull();
      expect(res!.label).toBe('XIRR');
      // Identical to the staggered 2024/2025 pure SIP (~16.3%)
      expect(res!.rate).toBeGreaterThan(15);
      expect(res!.rate).toBeLessThan(18);
    });

    it('includes negative investedDelta partial redemptions accurately', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
      // Invested ₹10,000 on 2024-01-01, ₹10,000 on 2024-07-01, withdrew ₹12,000 on 2025-01-01, ₹11,500 left on 2026-01-01
      // Net remaining invested = 8,000; cashflows: -10k, -10k, +12k, +11.5k
      const inv = {
        investedAmount: 8000,
        currentValue: 11500,
        logs: [
          { date: '2024-01-01', investedDelta: 10000 },
          { date: '2024-07-01', investedDelta: 10000 },
          { date: '2025-01-01', investedDelta: -12000 },
        ],
      };
      const res = calculateInvestmentAnnualReturn(inv);
      const expected = calculateXIRR([
        { date: '2024-01-01', amount: -10000 },
        { date: '2024-07-01', amount: -10000 },
        { date: '2025-01-01', amount: 12000 },
        { date: '2026-01-01', amount: 11500 },
      ]);
      expect(res).not.toBeNull();
      expect(res!.label).toBe('XIRR');
      expect(expected).not.toBeNull();
      expect(res!.rate).toBeCloseTo(expected!, 4);
      expect(res!.rate).toBeGreaterThan(10);
    });

    it('handles zero, negative, NaN, and Infinity edge cases cleanly', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
      expect(calculateInvestmentAnnualReturn({ investedAmount: 0, currentValue: 0 })).toBeNull();
      expect(calculateInvestmentAnnualReturn({ investedAmount: -5000, currentValue: 1000 })).toBeNull();
      expect(calculateInvestmentAnnualReturn({ investedAmount: 5000, currentValue: -1000 })).toBeNull();
      expect(calculateInvestmentAnnualReturn({ investedAmount: NaN, currentValue: Infinity })).toBeNull();
      expect(
        calculateInvestmentAnnualReturn({
          investedAmount: 0,
          currentValue: 0,
          logs: [
            { date: '2024-01-01', investedDelta: 10000 },
            { date: '2025-01-01', investedDelta: -12000 },
          ],
        })?.rate
      ).toBeCloseTo(20, 0);
    });
  });
});
