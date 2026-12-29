import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';
import { ENABLE_VIEW_TRANSITION } from '../../constants/uiFlags';
import { SPRING_FLUID } from '../../lib/motion-tokens';

interface ViewTransitionProps {
  viewKey: string;
  children: React.ReactNode;
}

const VIEW_ORDER: Record<string, number> = {
  dashboard: 0,
  accounts: 1,
  transactions: 2,
  budgets: 3,
  recurring: 4,
  categories: 5,
  people: 6,
  investments: 7,
  tax: 8,
  dreams: 9,
  emergency: 10,
  badges: 11,
  ai: 12,
  import: 13,
  settings: 14,
};

const VIEW_VARIANTS = {
  initial: (dir: number) => ({ opacity: 0, x: dir * 14 }),
  animate: { opacity: 1, x: 0 },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -10,
    transition: { duration: 0.14 },
  }),
};

/**
 * 120Hz directional view transition orchestrator covering all 15 app views.
 * Built on Framer Motion `AnimatePresence mode="popLayout"` + `SPRING_FLUID`.
 * Preserves per-view scroll restoration and moves focus to the view heading.
 */
export const ViewTransition: React.FC<ViewTransitionProps> = ({ viewKey, children }) => {
  const reducedMotion = useReducedMotion();
  const isLite = useLitePerf();
  const instant = !ENABLE_VIEW_TRANSITION || reducedMotion || isLite;

  const [prevKey, setPrevKey] = useState(viewKey);
  const [dir, setDir] = useState(1);

  if (viewKey !== prevKey) {
    const fromIdx = VIEW_ORDER[prevKey] ?? 0;
    const toIdx = VIEW_ORDER[viewKey] ?? 0;
    setDir(toIdx >= fromIdx ? 1 : -1);
    setPrevKey(viewKey);
  }

  const scrollMapRef = useRef<Record<string, number>>({});
  const lastViewKeyRef = useRef(viewKey);
  const containerRef = useRef<HTMLDivElement>(null);
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    if (typeof window !== 'undefined' && viewKey !== lastViewKeyRef.current) {
      scrollMapRef.current[lastViewKeyRef.current] = window.scrollY;
      const savedScroll = scrollMapRef.current[viewKey] ?? 0;
      window.scrollTo({ top: savedScroll, behavior: 'instant' });
      lastViewKeyRef.current = viewKey;
    }

    const frame = requestAnimationFrame(() => {
      const heading = containerRef.current?.querySelector<HTMLElement>(
        'h1, h2, [data-view-heading]'
      );
      if (heading) {
        if (!heading.hasAttribute('tabindex')) {
          heading.setAttribute('tabindex', '-1');
        }
        heading.focus({ preventScroll: true });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [viewKey]);

  if (instant) {
    return (
      <div ref={containerRef} className="w-full">
        {children}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full overflow-x-clip">
      <AnimatePresence initial={false} mode="popLayout" custom={dir}>
        <m.div
          key={viewKey}
          custom={dir}
          variants={VIEW_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={SPRING_FLUID}
          className="w-full will-change-transform-opacity"
        >
          {children}
        </m.div>
      </AnimatePresence>
    </div>
  );
};
