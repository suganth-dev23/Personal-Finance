import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m, useMotionValue, animate } from 'framer-motion';
import { X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useScrollLock } from '../../hooks/useScrollLock';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';
import { getOverlayZIndex, registerOverlay } from '../../utils/overlayStack';
import { SPRING_FLUID } from '../../lib/motion-tokens';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

const DISMISS_DISTANCE_PX = 90;
const DISMISS_VELOCITY_PX_MS = 0.45;
let sheetOverlayCounter = 0;

export const Sheet: React.FC<SheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'lg',
}) => {
  const reduced = useReducedMotion();
  const isLite = useLitePerf();
  const instant = reduced || isLite;

  const [overlayId] = useState(() => `sheet-${++sheetOverlayCounter}`);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    return registerOverlay(overlayId, () => onCloseRef.current());
  }, [isOpen, overlayId]);

  const focusTrapRef = useFocusTrap<HTMLDivElement>({
    isActive: isOpen,
    onEscape: onClose,
  });

  const dragY = useMotionValue(0);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window === 'undefined' || window.innerWidth >= 768) return;
    if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = performance.now();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const rawDy = e.clientY - dragStartYRef.current;
    // Rubber-band resistance when dragging upward
    const clampedDy = rawDy < 0 ? -Math.sqrt(Math.abs(rawDy)) * 3.2 : rawDy;
    dragY.set(clampedDy);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const rawDy = e.clientY - dragStartYRef.current;
    const dt = Math.max(1, performance.now() - dragStartTimeRef.current);
    const velocity = rawDy / dt;
    dragStartYRef.current = null;

    if (rawDy >= DISMISS_DISTANCE_PX || (rawDy > 36 && velocity >= DISMISS_VELOCITY_PX_MS)) {
      dragY.set(0);
      onClose();
    } else {
      animate(dragY, 0, instant ? { duration: 0 } : SPRING_FLUID);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      dragY.set(0);
    }
  }, [isOpen, dragY]);

  if (typeof document === 'undefined') return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  }[maxWidth];

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  const content = (
    <AnimatePresence>
      {isOpen && (
        <div
          key={overlayId}
          style={{ zIndex: getOverlayZIndex(overlayId) }}
          className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 overflow-hidden"
        >
          {/* Backdrop */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={instant ? { duration: 0 } : { duration: 0.18 }}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Sheet / Modal Container */}
          <m.div
            ref={focusTrapRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sheet-title"
            style={{ y: dragY }}
            initial={
              instant
                ? { opacity: 1 }
                : isMobile
                ? { opacity: 0, y: 64 }
                : { opacity: 0, scale: 0.96, y: 12 }
            }
            animate={
              instant
                ? { opacity: 1 }
                : isMobile
                ? { opacity: 1, y: 0 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              instant
                ? { opacity: 0 }
                : isMobile
                ? { opacity: 0, y: 72 }
                : { opacity: 0, scale: 0.96, y: 10 }
            }
            transition={instant ? { duration: 0 } : SPRING_FLUID}
            className={`relative w-full ${maxWidthClasses} surface-glass bg-surface/95 text-ink-1 rounded-t-2xl sm:rounded-2xl border-t sm:border border-line flex flex-col max-h-[92dvh] sm:max-h-[calc(100dvh-3.5rem)] overflow-hidden z-10 will-change-transform-opacity`}
          >
            {/* Drag Handle + Header (pointer swipe-down zone on mobile < 768px) */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              className="shrink-0 touch-none md:touch-auto"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-line-input/40 mx-auto mt-2.5 -mb-1 shrink-0" />
              <div className="flex items-start justify-between p-4 sm:p-6 border-b border-line">
                <div className="min-w-0 pr-2">
                  <h3 id="sheet-title" className="text-base sm:text-xl font-bold text-ink-1 tracking-tight leading-tight">
                    {title}
                  </h3>
                  {subtitle && (
                    <div className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-ink-3">{subtitle}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="p-1.5 sm:p-2 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors press shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 overscroll-contain">
              {children}
            </div>

            {/* Optional Sticky Footer */}
            {footer && (
              <div className="shrink-0 p-4 sm:p-6 border-t border-line bg-sunken/50 flex items-center justify-end gap-3">
                {footer}
              </div>
            )}
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(content, document.body);
};
