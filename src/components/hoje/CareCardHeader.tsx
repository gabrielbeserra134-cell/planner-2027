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
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{
            background: iconBg,
            color: 'var(--accent-ink)',
            boxShadow: `0 6px 14px -4px color-mix(in srgb, ${iconBg} 55%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.32)`,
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
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all ${
            done ? 'check-pop' : ''
          }`}
          style={
            done
              ? {
                  background: 'var(--accent)',
                  color: 'var(--accent-ink)',
                  border: '1.8px solid transparent',
                  boxShadow: '0 4px 12px -2px color-mix(in srgb, var(--accent) 55%, transparent)',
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
