import React from 'react';
import { ShieldCheck, TrendingUp, TrendingDown, Minus, ChevronRight } from 'lucide-react';
import { m } from 'framer-motion';
import { useGamification } from '../../context/GamificationContext';
import { useFinanceStore } from '../../store/useFinanceStore';
import { SPRING_ROLL } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';

export const HealthGaugeCompact: React.FC = () => {
  const { healthScore, unlockedCount, badges } = useGamification();
  const setCurrentView = useFinanceStore((s) => s.setCurrentView);
  const reduced = useReducedMotion();
  const isLite = useLitePerf();
  const snap = reduced || isLite;

  const {
    overallScore,
    grade,
    savingsScore,
    budgetScore,
    emergencyScore,
    debtScore,
    consistencyScore,
    trend,
  } = healthScore;

  const rawScore = Number.isFinite(overallScore) ? overallScore : 0;
  const clampedScore = Math.min(100, Math.max(0, rawScore));
  const scoreFraction = clampedScore / 100;

  const statusColor =
    grade === 'Excellent'
      ? 'text-reward bg-reward-tint border-reward/20'
      : grade === 'Good'
      ? 'text-positive bg-positive-tint border-positive/20'
      : grade === 'Fair'
      ? 'text-warning bg-warning-tint border-warning/20'
      : 'text-negative bg-negative-tint border-negative/20';

  const pillars = [
    { label: 'Savings', score: savingsScore, max: 25, color: 'bg-positive' },
    { label: 'Budget', score: budgetScore, max: 25, color: 'bg-warning' },
    { label: 'Reserve', score: emergencyScore, max: 20, color: 'bg-primary' },
    { label: 'Debt', score: debtScore, max: 15, color: 'bg-primary/70' },
    { label: 'Streak', score: consistencyScore, max: 15, color: 'bg-reward-fill' },
  ];

  return (
    <button
      type="button"
      aria-label={`Financial Health Score: ${Math.round(overallScore)} out of 100, Grade ${grade}. Tap to view badges.`}
      onClick={() => setCurrentView('badges')}
      className="group lift press w-full text-left relative overflow-hidden rounded-2xl surface-card p-3.5 cursor-pointer transition-[transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-reward/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {/* Gold hairline */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />

      {/* Row 1: Header */}
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-reward-tint text-reward border border-reward/20 shrink-0">
            <ShieldCheck className="w-2.5 h-2.5" /> Pulse
          </span>
          <span className={`inline-flex items-center px-1.5 py-0.5 rounded-lg text-xs font-bold border shrink-0 ${statusColor}`}>
            {grade}
          </span>
        </div>
        <span className="flex items-center gap-0.5 text-xs font-semibold text-ink-3 shrink-0">
          Vault ({unlockedCount ?? 0}/{(badges?.length ?? 0)})
          <ChevronRight className="w-3 h-3" />
        </span>
      </div>

      {/* Row 2: Horizontal Score Bar + Number + Trend */}
      <div className="flex items-center gap-3 mb-3">
        {/* Horizontal gradient bar matching HealthGauge gold terminus */}
        <div
          className="flex-1 h-2.5 bg-sunken rounded-full overflow-hidden relative"
          role="progressbar"
          aria-valuenow={Math.round(overallScore)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Overall financial health score"
        >
          <m.div
            className="h-full w-full origin-left rounded-full relative overflow-hidden"
            style={{
              background:
                'linear-gradient(to right, var(--negative), var(--warning), var(--positive), var(--reward-fill))',
            }}
            initial={snap ? { scaleX: scoreFraction } : { scaleX: 0 }}
            animate={{ scaleX: scoreFraction }}
            transition={snap ? { duration: 0 } : SPRING_ROLL}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-white/25 to-transparent pointer-events-none rounded-full" />
          </m.div>
        </div>
        <div className="flex items-baseline gap-1 shrink-0">
          <span className="font-numeric text-xl font-black text-ink-1">
            {Math.round(overallScore)}
          </span>
          <span className="text-xs font-bold text-ink-3 font-numeric">/100</span>
        </div>
        {/* Trend indicator */}
        <div
          className="shrink-0"
          title={`Trend: ${trend === 'up' ? 'Improving' : trend === 'down' ? 'Softening' : 'Stable'}`}
        >
          {trend === 'up' && <TrendingUp className="w-3.5 h-3.5 text-positive" aria-label="Improving" />}
          {trend === 'down' && <TrendingDown className="w-3.5 h-3.5 text-negative" aria-label="Softening" />}
          {trend === 'neutral' && <Minus className="w-3.5 h-3.5 text-ink-3" aria-label="Stable" />}
        </div>
      </div>

      {/* Row 3: Compact 5-Pillar Mini-Bars */}
      <div className="space-y-1.5">
        {pillars.map((p, idx) => {
          const safeScore = Number.isFinite(p.score) ? p.score : 0;
          const safeMax = Number.isFinite(p.max) && p.max > 0 ? p.max : 1;
          const fraction = Math.max(0, Math.min(1, safeScore / safeMax));
          return (
            <div key={p.label} className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-3 w-12 shrink-0 truncate">
                {p.label}
              </span>
              <div
                className="flex-1 h-1 bg-sunken rounded-full overflow-hidden relative"
                role="progressbar"
                aria-valuenow={safeScore}
                aria-valuemin={0}
                aria-valuemax={safeMax}
                aria-label={`${p.label} score: ${safeScore} out of ${safeMax}`}
              >
                <m.div
                  className={`h-full w-full origin-left rounded-full relative overflow-hidden ${p.color}`}
                  initial={snap ? { scaleX: fraction } : { scaleX: 0 }}
                  animate={{ scaleX: fraction }}
                  transition={snap ? { duration: 0 } : { ...SPRING_ROLL, delay: idx * 0.04 }}
                >
                  <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent pointer-events-none rounded-full" />
                </m.div>
              </div>
              <span className="text-xs font-numeric font-bold text-ink-2 w-8 text-right shrink-0">
                {safeScore}/{safeMax}
              </span>
            </div>
          );
        })}
      </div>
    </button>
  );
};
