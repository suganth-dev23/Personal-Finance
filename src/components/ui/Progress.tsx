import React from 'react';
import { m } from 'framer-motion';
import { AlertCircle, CheckCircle, AlertTriangle } from 'lucide-react';
import { SPRING_ROLL } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';

export type ProgressTone = 'auto' | 'positive' | 'warning' | 'negative' | 'primary' | 'reward';

export interface ProgressProps {
  value: number; // 0 to 100+
  max?: number;
  tone?: ProgressTone;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  type?: 'linear' | 'ring';
  showMilestones?: boolean;
  glow?: boolean;
}

export const Progress: React.FC<ProgressProps> = ({
  value,
  max = 100,
  tone = 'auto',
  showIcon = false,
  size = 'md',
  className = '',
  type = 'linear',
  showMilestones = false,
}) => {
  const reduced = useReducedMotion();
  const isLite = useLitePerf();
  const instant = reduced || isLite;

  const safeVal = Number.isFinite(value) ? value : 0;
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const rawPercent = safeMax > 0 ? (safeVal / safeMax) * 100 : 0;
  const percent = Number.isFinite(rawPercent) ? rawPercent : 0;
  const clampedFraction = Math.min(Math.max(percent / 100, 0), 1);

  // Auto tone calculation:
  // <80% healthy (positive), 80-100% near (warning), >100% over (negative)
  let resolvedTone: ProgressTone = tone;
  if (tone === 'auto') {
    if (percent > 100) resolvedTone = 'negative';
    else if (percent >= 80) resolvedTone = 'warning';
    else resolvedTone = 'positive';
  }

  const toneBgMap: Record<ProgressTone, string> = {
    positive: 'bg-positive',
    warning: 'bg-warning',
    negative: 'bg-negative',
    primary: 'bg-primary',
    reward: 'bg-reward-fill',
    auto: 'bg-positive',
  };

  const ringStrokeMap: Record<ProgressTone, string> = {
    positive: 'var(--positive)',
    warning: 'var(--warning)',
    negative: 'var(--negative)',
    primary: 'var(--primary)',
    reward: 'var(--reward-fill)',
    auto: 'var(--primary)',
  };

  if (type === 'ring') {
    const dim = size === 'sm' ? 40 : size === 'md' ? 56 : 72;
    const strokeWidth = size === 'sm' ? 4 : size === 'md' ? 5 : 6;
    const radius = (dim - strokeWidth) / 2;

    return (
      <div
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
        style={{ width: dim, height: dim }}
      >
        <svg width={dim} height={dim} className="-rotate-90">
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className="text-line opacity-70"
          />
          <m.circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            stroke={ringStrokeMap[resolvedTone]}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill="transparent"
            initial={instant ? { pathLength: clampedFraction } : { pathLength: 0 }}
            animate={{ pathLength: clampedFraction }}
            transition={instant ? { duration: 0 } : SPRING_ROLL}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          {showIcon ? (
            resolvedTone === 'negative' ? (
              <AlertCircle className="w-4 h-4 text-negative" />
            ) : resolvedTone === 'warning' ? (
              <AlertTriangle className="w-4 h-4 text-warning" />
            ) : (
              <CheckCircle className="w-4 h-4 text-positive" />
            )
          ) : (
            <span className="text-xs font-bold text-ink-1 font-numeric tabular-nums">
              {Math.round(percent)}%
            </span>
          )}
        </div>
      </div>
    );
  }

  const heightClasses = size === 'sm' ? 'h-1.5' : size === 'md' ? 'h-2' : 'h-3';

  return (
    <div className={`w-full flex items-center gap-2 ${className}`}>
      <div
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={`relative w-full bg-sunken border border-line/60 rounded-full overflow-hidden contain-paint ${heightClasses}`}
      >
        {/* Subtle milestone notches */}
        {showMilestones && (
          <div className="absolute inset-0 pointer-events-none z-10 flex">
            <div className="absolute top-0 bottom-0 w-px bg-line-input/40" style={{ left: '25%' }} />
            <div className="absolute top-0 bottom-0 w-px bg-line-input/40" style={{ left: '50%' }} />
            <div className="absolute top-0 bottom-0 w-px bg-line-input/40" style={{ left: '75%' }} />
          </div>
        )}

        {/* GPU-composited scaleX progress fill */}
        <m.div
          className={`h-full w-full rounded-full origin-left will-change-transform relative overflow-hidden ${toneBgMap[resolvedTone]}`}
          initial={instant ? { scaleX: clampedFraction } : { scaleX: 0 }}
          animate={{ scaleX: clampedFraction }}
          transition={instant ? { duration: 0 } : SPRING_ROLL}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />
        </m.div>
      </div>
      {showIcon && (
        <span className="shrink-0">
          {resolvedTone === 'negative' ? (
            <AlertCircle className="w-4 h-4 text-negative" />
          ) : resolvedTone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-warning" />
          ) : (
            <CheckCircle className="w-4 h-4 text-positive" />
          )}
        </span>
      )}
    </div>
  );
};
