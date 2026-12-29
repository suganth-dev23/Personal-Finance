import type { Transition, Variants } from 'framer-motion';

/**
 * Canonical 5-Spring Physics Matrix for DhanVeda ("Suvarna Tactile")
 * Governed by Hooke's Law with viscous damping: F = -kx - cv = m(d^2x/dt^2)
 */

/** ~110ms: taps, toggles, icon pops, PIN dots */
export const SPRING_MICRO: Transition = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 34,
  mass: 0.5,
} as const;

/** ~150ms: layoutId pills, active rails, chips, segmented controls */
export const SPRING_SNAPPY: Transition = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.7,
} as const;

/** ~240ms: view transitions, sheets, toasts, accordions, layout reflow */
export const SPRING_FLUID: Transition = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 28,
  mass: 0.85,
} as const;

/** ~360ms: badges, milestones, settled checks, overrun indicators */
export const SPRING_BOUNCY: Transition = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 19,
  mass: 0.8,
} as const;

/** ~420ms: hero currency rolls, progress sweeps, sparkline draws */
export const SPRING_ROLL: Transition = {
  type: 'spring' as const,
  stiffness: 170,
  damping: 26,
  mass: 1.0,
} as const;

/** Backwards-compatible alias for older imports */
export const SPRING_COUNTER = {
  stiffness: 170,
  damping: 26,
  mass: 1.0,
} as const;

/** Reusable container/item choreography capped at 8 staggered items */
export const STAGGER_MAX_ITEMS = 8;

export const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: SPRING_FLUID,
  },
};

export const FADE_UP: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: SPRING_FLUID,
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.14 },
  },
};

/** Backwards-compatible aliases */
export const STAGGER_CONTAINER_VARIANTS: Variants = STAGGER_CONTAINER;
export const STAGGER_ITEM_VARIANTS: Variants = STAGGER_ITEM;
