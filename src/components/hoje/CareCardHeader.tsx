import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

export interface CareCardHeaderProps {
  icon: ReactNode;
  iconBg: string;
  title: string;
  subtitle: string;
  done: boolean;
  rightExtra?: ReactNode;
}

export function CareCardHeader({
  icon,
  iconBg,
  title,
  subtitle,
  done,
  rightExtra,
}: CareCardHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
          style={{
            background: iconBg,
            color: 'var(--accent-ink)',
          }}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-base leading-tight">{title}</h3>
          <p className="text-xs leading-snug" style={{ color: 'var(--text-subtle)' }}>
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightExtra}
        <span
          aria-hidden="true"
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all"
          style={
            done
              ? {
                  background: 'var(--accent)',
                  color: 'var(--accent-ink)',
                  border: '1.8px solid transparent',
                }
              : {
                  background: 'transparent',
                  border: '1.8px solid var(--control-border)',
                }
          }
        >
          {done ? <Check className="w-4 h-4 stroke-[2.8]" /> : null}
        </span>
      </div>
    </div>
  );
}
