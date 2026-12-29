import React, { useEffect, useState, useRef } from 'react';
import { m, useMotionValue, animate } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Trophy,
  Award,
  Info,
  X,
} from 'lucide-react';
import { SPRING_FLUID } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export type ToastVariant = 'success' | 'warning' | 'danger' | 'milestone' | 'badge' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  message?: string;
  duration?: number;
  action?: { label: string; onClick: () => void };
}

interface ToastCardProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

export const ToastCard: React.FC<ToastCardProps> = ({ toast, onDismiss }) => {
  const reduced = useReducedMotion();
  const [isPaused, setIsPaused] = useState(false);
  const totalDuration = toast.duration || 3500;

  const remainingTimeRef = useRef(totalDuration);
  const startTimeRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const dragX = useMotionValue(0);
  const pointerStartXRef = useRef<number | null>(null);
  const pointerStartTimeRef = useRef<number>(0);

  useEffect(() => {
    if (isPaused) {
      const elapsed = Date.now() - startTimeRef.current;
      remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    startTimeRef.current = Date.now();
    const currentRemaining = remainingTimeRef.current;

    timerRef.current = window.setTimeout(() => {
      onDismiss(toast.id);
    }, currentRemaining);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [toast.id, totalDuration, onDismiss, isPaused]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    pointerStartXRef.current = e.clientX;
    pointerStartTimeRef.current = performance.now();
    setIsPaused(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null) return;
    const rawDx = e.clientX - pointerStartXRef.current;
    // Allow right swipe freely; resist left swipe with rubber band
    const dx = rawDx < 0 ? -Math.sqrt(Math.abs(rawDx)) * 2.5 : rawDx;
    dragX.set(dx);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null) return;
    const rawDx = e.clientX - pointerStartXRef.current;
    const dt = Math.max(1, performance.now() - pointerStartTimeRef.current);
    const velocity = rawDx / dt;
    pointerStartXRef.current = null;
    setIsPaused(false);

    if (rawDx >= 80 || (rawDx > 30 && velocity >= 0.4)) {
      onDismiss(toast.id);
    } else {
      animate(dragX, 0, reduced ? { duration: 0 } : SPRING_FLUID);
    }
  };

  const getVariantStyles = () => {
    switch (toast.variant) {
      case 'success':
        return {
          icon: <CheckCircle2 className="w-5 h-5 text-positive" />,
          iconBg: 'bg-positive-tint border border-positive/25',
          hairline: 'bg-positive',
          barColor: 'bg-positive',
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="w-5 h-5 text-warning" />,
          iconBg: 'bg-warning-tint border border-warning/25',
          hairline: 'bg-warning',
          barColor: 'bg-warning',
        };
      case 'danger':
        return {
          icon: <AlertCircle className="w-5 h-5 text-negative" />,
          iconBg: 'bg-negative-tint border border-negative/25',
          hairline: 'bg-negative',
          barColor: 'bg-negative',
        };
      case 'milestone':
        return {
          icon: <Trophy className="w-5 h-5 text-reward" />,
          iconBg: 'bg-reward-tint border border-reward/30',
          hairline: 'bg-reward-fill',
          barColor: 'bg-reward-fill',
        };
      case 'badge':
        return {
          icon: <Award className="w-5 h-5 text-reward" />,
          iconBg: 'bg-reward-tint border border-reward/30',
          hairline: 'bg-reward-fill',
          barColor: 'bg-reward-fill',
        };
      case 'info':
      default:
        return {
          icon: <Info className="w-5 h-5 text-primary" />,
          iconBg: 'bg-primary-tint border border-primary/25',
          hairline: 'bg-primary',
          barColor: 'bg-primary',
        };
    }
  };

  const { icon, iconBg, hairline, barColor } = getVariantStyles();

  return (
    <m.div
      layout
      role="alert"
      aria-live="polite"
      style={{ x: dragX }}
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 48, scale: 0.96 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 72, scale: 0.94 }}
      transition={reduced ? { duration: 0.1 } : SPRING_FLUID}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="pointer-events-auto relative overflow-hidden w-full max-w-sm rounded-2xl surface-glass border border-line p-3.5 sm:p-4 flex items-start gap-3 will-change-transform-opacity touch-pan-y cursor-grab active:cursor-grabbing"
    >
      {/* Top accent hairline */}
      <div className={`absolute top-0 left-0 right-0 h-[2px] opacity-65 ${hairline}`} />

      {/* Icon */}
      <div className={`p-2 rounded-xl shrink-0 flex items-center justify-center ${iconBg}`}>
        {icon}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pr-1">
        <h4 className="text-sm font-bold text-ink-1 tracking-tight leading-snug">
          {toast.title}
        </h4>
        {toast.message && (
          <p className="text-xs text-ink-3 mt-0.5 leading-relaxed truncate">
            {toast.message}
          </p>
        )}
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              onDismiss(toast.id);
            }}
            className="mt-1.5 px-2.5 py-1 text-xs font-bold rounded-lg bg-positive-tint text-positive hover:opacity-90 border border-positive/25 transition-opacity press cursor-pointer"
          >
            {toast.action.label}
          </button>
        )}
      </div>

      {/* Dismiss Button */}
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="p-1 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors press shrink-0 cursor-pointer"
        aria-label="Close notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      {/* Bottom auto-dismiss GPU scaleX countdown bar */}
      <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-sunken">
        <div
          className={`h-full ${barColor} opacity-75 origin-left`}
          style={{
            animation: `shrink-progress ${totalDuration}ms linear forwards`,
            animationPlayState: isPaused ? 'paused' : 'running',
          }}
        />
      </div>
    </m.div>
  );
};
