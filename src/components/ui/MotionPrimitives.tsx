import React from 'react';
import { m, type HTMLMotionProps } from 'framer-motion';
import {
  SPRING_FLUID,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  STAGGER_MAX_ITEMS,
} from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';

export interface StaggerGridProps extends Omit<HTMLMotionProps<'div'>, 'variants'> {
  /** Override stagger step between children in seconds */
  staggerStep?: number;
  /** Children to stagger (delay caps at STAGGER_MAX_ITEMS = 8) */
  children: React.ReactNode;
}

/**
 * GPU-composited stagger container built on LazyMotion `m.div`.
 * Automatically snaps to visible when reduced-motion or lite-perf mode is active.
 */
export const StaggerGrid: React.FC<StaggerGridProps> = ({
  staggerStep = 0.035,
  className = '',
  children,
  ...rest
}) => {
  const reduced = useReducedMotion();
  const isLite = useLitePerf();

  if (reduced || isLite) {
    return (
      <div className={className} {...(rest as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  const containerVariants =
    staggerStep === 0.035
      ? STAGGER_CONTAINER
      : {
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: {
              staggerChildren: staggerStep,
              delayChildren: 0.02,
            },
          },
        };

  return (
    <m.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={className}
      {...rest}
    >
      {children}
    </m.div>
  );
};

export interface StaggerItemProps extends Omit<HTMLMotionProps<'div'>, 'variants'> {
  /** Optional index to cap stagger delay cleanly at 8 items when used standalone */
  index?: number;
  children: React.ReactNode;
}

/**
 * Child item for `<StaggerGrid>`, or standalone GPU-composited entrance item
 * with stagger capped at 8 items (STAGGER_MAX_ITEMS).
 */
export const StaggerItem: React.FC<StaggerItemProps> = ({
  index,
  className = '',
  children,
  ...rest
}) => {
  const reduced = useReducedMotion();
  const isLite = useLitePerf();

  if (reduced || isLite) {
    return (
      <div className={className} {...(rest as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  if (typeof index === 'number') {
    const cappedDelay = Math.min(Math.max(index, 0), STAGGER_MAX_ITEMS) * 0.035;
    return (
      <m.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SPRING_FLUID, delay: cappedDelay }}
        className={className}
        {...rest}
      >
        {children}
      </m.div>
    );
  }

  return (
    <m.div variants={STAGGER_ITEM} className={className} {...rest}>
      {children}
    </m.div>
  );
};
