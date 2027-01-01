import type { ReactNode } from 'react';

export interface ProgressRingProps {
  /** Progresso entre 0 e 1 */
  progress: number;
  size?: number;
  strokeWidth?: number;
  accent?: boolean;
  color?: string;
  innerFill?: string;
  className?: string;
  children?: ReactNode;
}

export function ProgressRing({
  progress,
  size = 54,
  strokeWidth = 4,
  accent = false,
  color,
  innerFill,
  className = '',
  children,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const radius = (size - strokeWidth) / 2;
  const innerRadius = Math.max(4, radius - strokeWidth / 2 - 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);
  const center = size / 2;
  const strokeColor = color ?? (accent ? 'var(--accent)' : 'var(--ring-fill)');

  return (
    <div
      className={`relative inline-flex items-center justify-center ${className}`.trim()}
      style={{ width: size, height: size }}
    >
      <svg className="ring-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {innerFill ? <circle cx={center} cy={center} r={innerRadius} fill={innerFill} /> : null}
        <circle
          cx={center}
          cy={center}
          r={radius}
          stroke="var(--ring-track)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          className="ring-progress"
          cx={center}
          cy={center}
          r={radius}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      {children ? (
        <div className="absolute inset-0 flex items-center justify-center">{children}</div>
      ) : null}
    </div>
  );
}
