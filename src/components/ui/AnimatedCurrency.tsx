import React, { useEffect, useRef, useState } from 'react';
import { useMotionValue, useSpring } from 'framer-motion';
import { formatINR } from '../../utils/currency';
import { roundINR } from '../../utils/math';
import { SPRING_ROLL } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';

export interface AnimatedCurrencyProps {
  value: number;
  className?: string;
  compact?: boolean;
  sign?: 'auto' | 'always' | 'never';
  animate?: boolean;
}

function formatSignedINR(
  val: number,
  compact: boolean,
  sign: 'auto' | 'always' | 'never'
): string {
  const rounded = roundINR(val);
  const absFormatted = formatINR(Math.abs(rounded), { compact, showSymbol: true });
  if (sign === 'never' || rounded === 0) return absFormatted;
  if (sign === 'always') {
    return rounded > 0 ? `+${absFormatted}` : `-${absFormatted}`;
  }
  return rounded < 0 ? `-${absFormatted}` : absFormatted;
}

/**
 * Zero-rerender 120fps rolling INR (₹) currency display.
 * Driven by MotionValue + useSpring(SPRING_ROLL), mutating spanRef.textContent
 * directly inside the RAF frame loop. Snaps immediately when animate=false or
 * under reduced-motion / lite-perf.
 */
export const AnimatedCurrency: React.FC<AnimatedCurrencyProps> = React.memo(
  ({ value, className = '', compact = false, sign = 'auto', animate = true }) => {
    const safeValue = Number.isFinite(value) ? roundINR(value) : 0;
    const reduced = useReducedMotion();
    const isLite = useLitePerf();
    const instant = !animate || reduced || isLite;

    const spanRef = useRef<HTMLSpanElement | null>(null);
    const [initialDisplay] = useState<string>(() => formatSignedINR(safeValue, compact, sign));
    const formatRef = useRef<(v: number) => string>((v) => formatSignedINR(v, compact, sign));

    useEffect(() => {
      formatRef.current = (v: number) => formatSignedINR(v, compact, sign);
    }, [compact, sign]);

    const motionVal = useMotionValue(safeValue);
    const springVal = useSpring(motionVal, SPRING_ROLL);

    useEffect(() => {
      const unsub = springVal.on('change', (latest) => {
        if (spanRef.current) {
          spanRef.current.textContent = formatRef.current(latest);
        }
      });
      return unsub;
    }, [springVal]);

    useEffect(() => {
      if (instant) {
        motionVal.jump(safeValue);
        springVal.jump(safeValue);
        if (spanRef.current) {
          spanRef.current.textContent = formatSignedINR(safeValue, compact, sign);
        }
      } else if (motionVal.get() === safeValue) {
        if (spanRef.current) {
          spanRef.current.textContent = formatSignedINR(safeValue, compact, sign);
        }
      } else {
        motionVal.set(safeValue);
      }
    }, [safeValue, compact, sign, instant, motionVal, springVal]);

    return (
      <span
        ref={spanRef}
        data-money="true"
        className={`font-numeric tabular-nums tracking-tight inline-block ${className}`}
      >
        {initialDisplay}
      </span>
    );
  }
);

AnimatedCurrency.displayName = 'AnimatedCurrency';
