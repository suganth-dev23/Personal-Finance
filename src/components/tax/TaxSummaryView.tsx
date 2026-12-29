import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, FileText, ShieldCheck, TrendingUp } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  computeIndianTaxSummary,
  type TaxSectionSummary,
} from '../../utils/taxHelpers';
import { getFinancialYearRange } from '../../utils/date';
import { Card, Money, Progress } from '../ui';

const SectionCard: React.FC<{
  title: string;
  subtitle: string;
  summary: TaxSectionSummary;
  tone: 'primary' | 'positive' | 'reward';
}> = ({ title, subtitle, summary, tone }) => (
  <Card variant="surface" padding="md" className="rounded-xl space-y-3 border border-line">
    <div className="flex items-start justify-between gap-2">
      <div>
        <h3 className="text-sm font-bold text-ink-1">{title}</h3>
        <p className="text-xs text-ink-3">{subtitle}</p>
      </div>
      <span className="text-xs font-bold font-numeric px-2 py-0.5 rounded-lg bg-sunken text-ink-2">
        {summary.utilizationPct.toFixed(0)}%
      </span>
    </div>

    <div className="flex items-baseline justify-between gap-2">
      <Money value={summary.claimed} size="lg" className="font-extrabold text-ink-1" />
      <span className="text-xs text-ink-3 font-numeric">
        of <Money value={summary.limit} size="xs" tone="neutral" sign="never" />
      </span>
    </div>

    <Progress
      value={Math.min(summary.claimed, summary.limit)}
      max={summary.limit}
      tone={tone}
      size="sm"
      glow={false}
    />

    <p className="text-xs text-ink-3">
      {summary.remaining > 0 ? (
        <>
          Remaining headroom:{' '}
          <Money value={summary.remaining} size="xs" tone="positive" className="font-bold" />
        </>
      ) : (
        <span className="text-positive font-semibold">Limit fully utilized</span>
      )}
    </p>

    {summary.items.length > 0 && (
      <ul className="pt-2 border-t border-line space-y-1.5 max-h-36 overflow-y-auto">
        {summary.items.map((item, idx) => (
          <li key={`${item.label}-${idx}`} className="flex items-center justify-between text-xs gap-2">
            <span className="text-ink-2 truncate">{item.label}</span>
            <Money value={item.amount} size="xs" tone="neutral" sign="never" className="font-semibold shrink-0" />
          </li>
        ))}
      </ul>
    )}
  </Card>
);

export const TaxSummaryView: React.FC = () => {
  const { transactions, investments } = useFinanceStore(
    useShallow((s) => ({
      transactions: s.transactions,
      investments: s.investments,
    }))
  );

  const [baseFyStartYear] = useState(() => getFinancialYearRange().startYear);
  const [fyOffset, setFyOffset] = useState(0);

  const refDate = useMemo(
    () => new Date(baseFyStartYear + fyOffset, 3, 15), // Apr 15 of selected FY
    [baseFyStartYear, fyOffset]
  );

  const tax = useMemo(
    () => computeIndianTaxSummary(transactions, investments, refDate),
    [transactions, investments, refDate]
  );

  const { capitalGains } = tax;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-ink-1 tracking-tight">
            Indian Tax Intelligence
          </h2>
          <p className="text-xs sm:text-sm text-ink-3 mt-0.5">
            {tax.fy.label} ({tax.fy.startDate} to {tax.fy.endDate}) — tag transactions with{' '}
            <code className="px-1 py-0.5 rounded-lg bg-sunken text-ink-2 text-[11px]">80C</code>,{' '}
            <code className="px-1 py-0.5 rounded-lg bg-sunken text-ink-2 text-[11px]">80D</code>, or{' '}
            <code className="px-1 py-0.5 rounded-lg bg-sunken text-ink-2 text-[11px]">NPS</code>
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-sunken border border-line self-start">
          <button
            type="button"
            onClick={() => setFyOffset((o) => o - 1)}
            aria-label="Previous Financial Year"
            className="p-1.5 rounded-lg text-ink-2 hover:text-ink-1 hover:bg-surface transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 text-xs font-bold text-ink-1 font-numeric">
            <Calendar className="w-3.5 h-3.5 text-primary" />
            {tax.fy.label}
          </span>
          <button
            type="button"
            onClick={() => setFyOffset((o) => Math.min(1, o + 1))}
            aria-label="Next Financial Year"
            className="p-1.5 rounded-lg text-ink-2 hover:text-ink-1 hover:bg-surface transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Overview Banner */}
      <Card variant="surface" padding="md" className="rounded-xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary-tint text-primary flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">
              Total Eligible Deductions (Old Regime)
            </p>
            <Money value={tax.totalDeductionsEligible} size="lg" className="font-extrabold text-ink-1" />
          </div>
        </div>
        <div className="text-xs text-ink-3 sm:text-right">
          <p className="flex items-center sm:justify-end gap-1 font-semibold text-ink-2">
            <ShieldCheck className="w-3.5 h-3.5 text-positive" />
            Estimated client-side only — verify with your CA before filing ITR.
          </p>
          <p className="mt-0.5">Caps follow FY 2024–27 rules (₹1.5L 80C, ₹50K 80CCD(1B), ₹1.25L LTCG exemption).</p>
        </div>
      </Card>

      {/* Deductions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SectionCard
          title="Section 80C"
          subtitle="ELSS, PPF, EPF, LIC, Tuition Fees"
          summary={tax.section80C}
          tone="primary"
        />
        <SectionCard
          title="Section 80D"
          subtitle="Health Insurance & Mediclaim (Self/Family)"
          summary={tax.section80D}
          tone="positive"
        />
        <SectionCard
          title="Section 80CCD(1B)"
          subtitle="National Pension System (Additional NPS)"
          summary={tax.section80CCD1B}
          tone="reward"
        />
      </div>

      {/* Capital Gains Estimate */}
      <Card variant="surface" padding="md" className="rounded-xl border border-line space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-primary-tint text-primary">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink-1">Equity Capital Gains Estimate (Stocks &amp; Mutual Funds)</h3>
            <p className="text-xs text-ink-3">
              Holding &gt; 12 months treated as LTCG (12.5% above ₹1.25L); ≤ 12 months as STCG (20%)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-sunken border border-line">
            <p className="text-xs text-ink-3 font-medium">LTCG Gain (&gt;1 yr)</p>
            <Money value={capitalGains.ltcgUnrealizedOrRealized} size="md" className="font-bold mt-1" />
          </div>
          <div className="p-3.5 rounded-xl bg-sunken border border-line">
            <p className="text-xs text-ink-3 font-medium">LTCG Exemption Left</p>
            <Money
              value={capitalGains.ltcgExemptionRemaining}
              tone="positive"
              size="md"
              className="font-bold mt-1"
            />
          </div>
          <div className="p-3.5 rounded-xl bg-sunken border border-line">
            <p className="text-xs text-ink-3 font-medium">Est. LTCG Tax (12.5%)</p>
            <Money
              value={capitalGains.estimatedLTCGTax}
              tone={capitalGains.estimatedLTCGTax > 0 ? 'negative' : 'neutral'}
              size="md"
              className="font-bold mt-1"
            />
          </div>
          <div className="p-3.5 rounded-xl bg-sunken border border-line">
            <p className="text-xs text-ink-3 font-medium">Est. STCG Tax (20%)</p>
            <Money
              value={capitalGains.estimatedSTCGTax}
              tone={capitalGains.estimatedSTCGTax > 0 ? 'negative' : 'neutral'}
              size="md"
              className="font-bold mt-1"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-ink-3">
            <span>₹1.25L Annual LTCG Exemption Usage</span>
            <span className="font-numeric font-semibold text-ink-2">
              <Money value={capitalGains.ltcgExemptionUsed} size="xs" tone="neutral" sign="never" /> /{' '}
              <Money value={capitalGains.ltcgExemptionLimit} size="xs" tone="neutral" sign="never" />
            </span>
          </div>
          <Progress
            value={capitalGains.ltcgExemptionUsed}
            max={capitalGains.ltcgExemptionLimit}
            tone={capitalGains.estimatedTaxableLTCG > 0 ? 'warning' : 'positive'}
            size="sm"
            glow={false}
          />
        </div>
      </Card>
    </div>
  );
};
