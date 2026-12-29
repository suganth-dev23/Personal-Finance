import React from 'react';
import { m, type HTMLMotionProps } from 'framer-motion';
import { SPRING_MICRO } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';

export type CardVariant = 'surface' | 'sunken' | 'hero' | 'interactive';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  variant?: CardVariant;
  padding?: CardPadding;
  /** Enable subtle hover lift (y: -2) on pointer devices */
  interactive?: boolean;
  children?: React.ReactNode;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(({
  variant = 'surface',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}, ref) => {
  const reduced = useReducedMotion();
  const isLite = useLitePerf();
  const isInteractive = variant === 'interactive' || interactive;
  const allowHoverLift = isInteractive && !reduced && !isLite;

  const baseStyles = 'rounded-2xl transition-[border-color,background-color] duration-150';

  const variantStyles: Record<CardVariant, string> = {
    surface: 'surface-card',
    sunken: 'surface-sunken border-line/70',
    hero: 'surface-card relative overflow-hidden',
    interactive: 'surface-card hover:border-primary/40 cursor-pointer',
  };

  const paddingStyles: Record<CardPadding, string> = {
    none: 'p-0',
    sm: 'p-3 sm:p-4',
    md: 'p-4 sm:p-5',
    lg: 'p-5 sm:p-6',
  };

  if (allowHoverLift) {
    return (
      <m.div
        ref={ref}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.99 }}
        transition={SPRING_MICRO}
        className={`${baseStyles} ${variantStyles[variant]} ${paddingStyles[padding]} ${className}`}
        {...props}
      >
        {children}
      </m.div>
    );
  }

  return (
    <div
      ref={ref}
      className={`${baseStyles} ${variantStyles[variant]} ${paddingStyles[padding]} ${className}`}
      {...(props as React.HTMLAttributes<HTMLDivElement>)}
    >
      {children}
    </div>
  );
});

Card.displayName = 'Card';
