import React from 'react';
import { m } from 'framer-motion';
import { SPRING_MICRO } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface SwitchProps {
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  id?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Tactile spring toggle switch powered by Framer Motion `layout` thumb and `SPRING_MICRO`.
 */
export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = 'md',
  id,
  ariaLabel,
  className = '',
}) => {
  const reduced = useReducedMotion();

  const trackClass = size === 'sm' ? 'w-9 h-5 p-0.5' : 'w-11 h-6 p-0.5';
  const thumbClass = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  const switchButton = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none ${trackClass} ${
        checked
          ? 'bg-primary border-primary justify-end'
          : 'bg-sunken border-line-input/50 justify-start'
      }`}
    >
      <m.span
        layout
        transition={reduced ? { duration: 0 } : SPRING_MICRO}
        className={`block rounded-full bg-white shadow-xs ${thumbClass}`}
      />
    </button>
  );

  if (!label && !description) {
    return <span className={className}>{switchButton}</span>;
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 ${
        disabled ? 'opacity-60' : ''
      } ${className}`}
    >
      <div
        className="min-w-0 cursor-pointer"
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
      >
        {label && (
          <span className="block text-sm font-semibold text-ink-1 leading-snug">
            {label}
          </span>
        )}
        {description && (
          <span className="block text-xs text-ink-3 mt-0.5 leading-relaxed">
            {description}
          </span>
        )}
      </div>
      {switchButton}
    </div>
  );
};
