import type { Investment, Transaction } from '../types/finance';
import { getFinancialYearRange, type FinancialYearRange } from './date';

export const SECTION_80C_LIMIT = 150000;
export const SECTION_80D_LIMIT_SELF = 25000;
export const SECTION_80CCD_1B_LIMIT = 50000;
export const EQUITY_LTCG_EXEMPTION = 125000;
export const EQUITY_LTCG_TAX_RATE = 0.125; // 12.5% above ₹1.25L
export const EQUITY_STCG_TAX_RATE = 0.20; // 20%

export interface TaxSectionSummary {
  claimed: number;
  limit: number;
  remaining: number;
  utilizationPct: number;
  items: Array<{ label: string; amount: number; source: 'transaction' | 'investment'; date?: string }>;
}

export interface CapitalGainsEstimate {
  ltcgUnrealizedOrRealized: number;
  stcgUnrealizedOrRealized: number;
  ltcgExemptionLimit: number;
  ltcgExemptionUsed: number;
  ltcgExemptionRemaining: number;
  estimatedTaxableLTCG: number;
  estimatedLTCGTax: number;
  estimatedSTCGTax: number;
}

export interface TaxSummaryResult {
  fy: FinancialYearRange;
  section80C: TaxSectionSummary;
  section80D: TaxSectionSummary;
  section80CCD1B: TaxSectionSummary;
  capitalGains: CapitalGainsEstimate;
  totalDeductionsEligible: number;
}

function hasTag(tx: Transaction, patterns: readonly string[]): boolean {
  const tags = (tx.tags ?? []).map((t) => t.toLowerCase().trim());
  const text = `${tx.category} ${tx.description} ${tags.join(' ')}`.toLowerCase();
  return patterns.some((p) => tags.includes(p) || text.includes(p));
}

function buildSectionSummary(
  items: TaxSectionSummary['items'],
  limit: number
): TaxSectionSummary {
  const rawClaimed = items.reduce((sum, item) => sum + item.amount, 0);
  const claimed = Math.round(rawClaimed);
  const capped = Math.min(claimed, limit);
  return {
    claimed,
    limit,
    remaining: Math.max(0, limit - claimed),
    utilizationPct: limit > 0 ? Math.min(100, Number(((capped / limit) * 100).toFixed(1))) : 0,
    items,
  };
}

function isInFY(dateStr: string | undefined, fy: FinancialYearRange): boolean {
  if (!dateStr || dateStr.length < 10) return false;
  const ymd = dateStr.slice(0, 10);
  return ymd >= fy.startDate && ymd <= fy.endDate;
}

function daysBetween(startYmd: string, endYmd: string): number {
  const [sy, sm, sd] = startYmd.split('-').map(Number);
  const [ey, em, ed] = endYmd.split('-').map(Number);
  const s = new Date(sy, sm - 1, sd).getTime();
  const e = new Date(ey, em - 1, ed).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e)) return 0;
  return (e - s) / (1000 * 60 * 60 * 24);
}

/**
 * Computes Indian Financial Year (Apr 1 – Mar 31) tax deductions & equity capital gains estimates.
 */
export function computeIndianTaxSummary(
  transactions: readonly Transaction[],
  investments: readonly Investment[],
  referenceDate: Date | string = new Date()
): TaxSummaryResult {
  const fy = getFinancialYearRange(referenceDate);

  const items80C: TaxSectionSummary['items'] = [];
  const items80D: TaxSectionSummary['items'] = [];
  const items80CCD1B: TaxSectionSummary['items'] = [];

  for (const tx of transactions) {
    if (tx.kind === 'transfer' || tx.type !== 'debit') continue;
    if (!isInFY(tx.date, fy)) continue;
    const amt = Number.isFinite(tx.amount) && tx.amount > 0 ? tx.amount : 0;
    if (amt <= 0) continue;

    if (hasTag(tx, ['80ccd', '80ccd(1b)', '80ccd1b', 'nps'])) {
      items80CCD1B.push({ label: tx.description || tx.category, amount: amt, source: 'transaction', date: tx.date });
    } else if (hasTag(tx, ['80d', 'health insurance', 'mediclaim', 'medical insurance'])) {
      items80D.push({ label: tx.description || tx.category, amount: amt, source: 'transaction', date: tx.date });
    } else if (hasTag(tx, ['80c', 'elss', 'ppf', 'epf', 'lic', 'tuition', 'tax saver', 'tax-saver'])) {
      items80C.push({ label: tx.description || tx.category, amount: amt, source: 'transaction', date: tx.date });
    }
  }

  let ltcg = 0;
  let stcg = 0;

  for (const inv of investments) {
    const invType = inv.type;
    const invName = inv.name.toLowerCase();
    const fyLogs = (inv.logs ?? []).filter((l) => isInFY(l.date, fy) && (l.investedDelta || 0) > 0);
    const fyContribution =
      fyLogs.length > 0
        ? fyLogs.reduce((sum, l) => sum + Math.max(0, l.investedDelta || 0), 0)
        : inv.startDate && isInFY(inv.startDate, fy)
        ? Math.max(0, inv.investedAmount)
        : 0;

    if (invType === 'NPS' && fyContribution > 0) {
      items80CCD1B.push({ label: inv.name, amount: fyContribution, source: 'investment', date: inv.startDate });
    } else if (
      fyContribution > 0 &&
      (invType === 'PPF / EPF' || invName.includes('elss') || invName.includes('tax saver'))
    ) {
      items80C.push({ label: inv.name, amount: fyContribution, source: 'investment', date: inv.startDate });
    }

    // Estimate equity STCG vs LTCG based on holding period (> 365 days = LTCG).
    if (invType === 'Stocks' || invType === 'Mutual Funds') {
      const gain = inv.currentValue - inv.investedAmount;
      if (gain > 0) {
        const refStart = inv.startDate || inv.createdAt?.slice(0, 10) || fy.startDate;
        const holdingDays = daysBetween(refStart, fy.endDate);
        if (holdingDays > 365) ltcg += gain;
        else stcg += gain;
      }
    }
  }

  const section80C = buildSectionSummary(items80C, SECTION_80C_LIMIT);
  const section80D = buildSectionSummary(items80D, SECTION_80D_LIMIT_SELF);
  const section80CCD1B = buildSectionSummary(items80CCD1B, SECTION_80CCD_1B_LIMIT);

  const ltcgRounded = Math.round(ltcg);
  const stcgRounded = Math.round(stcg);
  const ltcgExemptionUsed = Math.min(ltcgRounded, EQUITY_LTCG_EXEMPTION);
  const ltcgExemptionRemaining = Math.max(0, EQUITY_LTCG_EXEMPTION - ltcgRounded);
  const estimatedTaxableLTCG = Math.max(0, ltcgRounded - EQUITY_LTCG_EXEMPTION);

  const totalDeductionsEligible =
    Math.min(section80C.claimed, SECTION_80C_LIMIT) +
    Math.min(section80D.claimed, SECTION_80D_LIMIT_SELF) +
    Math.min(section80CCD1B.claimed, SECTION_80CCD_1B_LIMIT);

  return {
    fy,
    section80C,
    section80D,
    section80CCD1B,
    capitalGains: {
      ltcgUnrealizedOrRealized: ltcgRounded,
      stcgUnrealizedOrRealized: stcgRounded,
      ltcgExemptionLimit: EQUITY_LTCG_EXEMPTION,
      ltcgExemptionUsed,
      ltcgExemptionRemaining,
      estimatedTaxableLTCG,
      estimatedLTCGTax: Math.round(estimatedTaxableLTCG * EQUITY_LTCG_TAX_RATE),
      estimatedSTCGTax: Math.round(stcgRounded * EQUITY_STCG_TAX_RATE),
    },
    totalDeductionsEligible,
  };
}
