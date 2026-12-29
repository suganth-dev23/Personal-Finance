import React from 'react';
import { AlertTriangle, CreditCard } from 'lucide-react';
import type { ComputedAccountBalance } from '../../utils/accountHelpers';

interface CreditCardUtilizationBadgeProps {
  utilizationPct: number;
  compact?: boolean;
}

export const CreditCardUtilizationBadge: React.FC<CreditCardUtilizationBadgeProps> = ({
  utilizationPct,
  compact = false,
}) => {
  if (!Number.isFinite(utilizationPct) || utilizationPct <= 0) {
    return null;
  }
  const isCritical = utilizationPct >= 75;
  const isHigh = utilizationPct > 30;
  const toneClasses = isCritical
    ? 'bg-negative-tint text-negative border-negative/30'
    : isHigh
    ? 'bg-warning/15 text-warning border-warning/30'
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
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-warning/10 border border-warning/30 text-ink-1"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="p-2 rounded-lg bg-warning/20 text-warning shrink-0">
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
