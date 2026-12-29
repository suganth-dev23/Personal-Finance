import React from 'react';
import { m } from 'framer-motion';
import { AlertTriangle, CreditCard } from 'lucide-react';
import type { ComputedAccountBalance } from '../../utils/accountHelpers';
import { SPRING_ROLL } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface CreditCardUtilizationBadgeProps {
  utilizationPct: number;
  compact?: boolean;
  /** Render the prominent semicircle arc gauge with 30% CIBIL marker */
  variant?: 'pill' | 'arc';
}

export const CreditCardUtilizationBadge: React.FC<CreditCardUtilizationBadgeProps> = ({
  utilizationPct,
  compact = false,
  variant = 'pill',
}) => {
  const reduced = useReducedMotion();
  if (!Number.isFinite(utilizationPct) || utilizationPct < 0) {
    return null;
  }

  const clampedPct = Math.min(100, Math.max(0, utilizationPct));
  const isCritical = utilizationPct >= 75;
  const isHigh = utilizationPct > 30;
  const strokeColor = isCritical
    ? 'var(--negative)'
    : isHigh
    ? 'var(--warning)'
    : 'var(--positive)';

  if (variant === 'arc') {
    // Semicircle gauge (radius 34, center 42, 42)
    const r = 34;
    const cx = 42;
    const cy = 42;
    const arcD = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
    // 30% marker angle along top semicircle (180° -> 0°)
    const markerAngle = Math.PI * (1 - 0.3);
    const mx1 = cx + (r - 5) * Math.cos(markerAngle);
    const my1 = cy - (r - 5) * Math.sin(markerAngle);
    const mx2 = cx + (r + 5) * Math.cos(markerAngle);
    const my2 = cy - (r + 5) * Math.sin(markerAngle);

    return (
      <div className="flex flex-col items-center shrink-0">
        <svg
          width={84}
          height={52}
          viewBox="0 0 84 52"
          className="overflow-visible"
          role="img"
          aria-label={`Credit utilization ${utilizationPct.toFixed(1)}%, CIBIL guideline 30%`}
        >
          <path
            d={arcD}
            fill="none"
            stroke="var(--line)"
            strokeWidth={7}
            strokeLinecap="round"
          />
          <m.path
            d={arcD}
            fill="none"
            stroke={strokeColor}
            strokeWidth={7}
            strokeLinecap="round"
            initial={reduced ? { pathLength: clampedPct / 100 } : { pathLength: 0 }}
            animate={{ pathLength: clampedPct / 100 }}
            transition={reduced ? { duration: 0 } : SPRING_ROLL}
          />
          {/* 30% CIBIL guideline tick */}
          <line
            x1={mx1}
            y1={my1}
            x2={mx2}
            y2={my2}
            stroke="var(--ink-1)"
            strokeWidth={1.75}
            strokeLinecap="round"
          />
          <text
            x={cx}
            y={cy - 2}
            textAnchor="middle"
            className="fill-ink-1 font-numeric text-[13px] font-extrabold"
          >
            {utilizationPct.toFixed(0)}%
          </text>
        </svg>
        <span className="text-[10px] font-semibold text-ink-3 -mt-0.5">
          30% CIBIL mark
        </span>
      </div>
    );
  }

  if (utilizationPct === 0) return null;

  const toneClasses = isCritical
    ? 'bg-negative-tint text-negative border-negative/30'
    : isHigh
    ? 'bg-warning-tint text-warning border-warning/30'
    : 'bg-positive-tint text-positive border-positive/30';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-bold font-numeric tabular-nums ${toneClasses}`}
    >
      {isHigh ? (
        <AlertTriangle className="w-3 h-3 shrink-0" />
      ) : (
        <CreditCard className="w-3 h-3 shrink-0" />
      )}
      <span>
        {compact ? `${utilizationPct.toFixed(0)}%` : `${utilizationPct.toFixed(1)}% utilized`}
      </span>
    </span>
  );
};

interface CreditCardAlertStripProps {
  alerts: ComputedAccountBalance[];
  onManageAccounts: () => void;
}

export const CreditCardAlertStrip: React.FC<CreditCardAlertStripProps> = ({
  alerts,
  onManageAccounts,
}) => {
  if (alerts.length === 0) return null;
  const worst = [...alerts].sort((a, b) => b.utilizationPct - a.utilizationPct)[0];

  return (
    <div
      role="status"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-warning-tint border border-warning/30 text-ink-1"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="p-2 rounded-lg bg-warning/15 text-warning shrink-0">
          <CreditCard className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-bold text-ink-1 flex flex-wrap items-center gap-2">
            <span>High credit utilization on {worst.account.name}</span>
            <CreditCardUtilizationBadge utilizationPct={worst.utilizationPct} compact />
          </p>
          <p className="text-xs text-ink-3">
            {alerts.length === 1
              ? 'Keeping credit card utilization under 30% helps protect your CIBIL score.'
              : `${alerts.length} credit cards are above the 30% utilization threshold.`}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onManageAccounts}
        className="shrink-0 self-start sm:self-center px-3 py-1.5 rounded-xl bg-surface hover:bg-sunken border border-line text-xs font-bold text-ink-1 transition-colors cursor-pointer"
      >
        View Accounts
      </button>
    </div>
  );
};
