import React, { useMemo } from 'react';

interface MiniSparklineProps {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
  className?: string;
  label?: string;
}

/**
 * Ultra-lightweight inline SVG sparkline (< 1.5 kB, zero chart-library dependency)
 * for above-the-fold Dashboard KPI cards.
 */
export const MiniSparkline: React.FC<MiniSparklineProps> = React.memo(
  ({ data, color = 'currentColor', width = 64, height = 22, className = '', label }) => {
    const path = useMemo(() => {
      if (!data || data.length < 2) return null;
      const finite = data.map((v) => (Number.isFinite(v) ? v : 0));
      const min = Math.min(...finite);
      const max = Math.max(...finite);
      const range = max - min || 1;
      const pad = 2;
      const innerW = width - pad * 2;
      const innerH = height - pad * 2;
      const step = innerW / (finite.length - 1);

      const coords = finite.map((v, i) => {
        const x = pad + i * step;
        const y = pad + innerH - ((v - min) / range) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });

      const line = `M${coords.join(' L')}`;
      const area = `${line} L${(pad + innerW).toFixed(1)},${(height - pad).toFixed(1)} L${pad.toFixed(1)},${(height - pad).toFixed(1)} Z`;
      return { line, area };
    }, [data, width, height]);

    if (!path) return null;

    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={`overflow-visible shrink-0 ${className}`}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <path d={path.area} fill={color} fillOpacity={0.14} />
        <path
          d={path.line}
          fill="none"
          stroke={color}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
);

MiniSparkline.displayName = 'MiniSparkline';

interface MiniProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  className?: string;
  label?: string;
}

/**
 * Lightweight inline SVG progress ring for Dashboard KPI cards.
 */
export const MiniProgressRing: React.FC<MiniProgressRingProps> = React.memo(
  ({ percent, size = 24, strokeWidth = 3, color = 'var(--positive)', className = '', label }) => {
    const clamped = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (clamped / 100) * circumference;

    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={`-rotate-90 shrink-0 ${className}`}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
    );
  }
);

MiniProgressRing.displayName = 'MiniProgressRing';
