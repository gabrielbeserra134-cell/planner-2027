import { Check } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { triggerFeedback } from '@/utils/feedback';

export interface CheckCircleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  checked: boolean;
  size?: 'sm' | 'md';
  accentColor?: string;
}

export function CheckCircle({
  checked,
  size = 'md',
  accentColor,
  className = '',
  style,
  type = 'button',
  onClick,
  ...rest
}: CheckCircleProps) {
  const sizeClass = size === 'sm' ? '!w-4 !h-4 !rounded-md' : '';
  const iconClass = size === 'sm' ? 'w-2.5 h-2.5 stroke-[3]' : 'w-3.5 h-3.5 stroke-[3]';
  const mergedStyle =
    checked && accentColor
      ? {
          background: accentColor,
          borderColor: accentColor,
          color: 'var(--cat-ink)',
          ...style,
        }
      : style;

  return (
    <button
      type={type}
      role="checkbox"
      aria-checked={checked}
      className={`check-circle ${checked ? 'done' : ''} ${sizeClass} ${className}`.trim()}
      style={mergedStyle}
      onClick={(e) => {
        if (!rest.disabled) {
          triggerFeedback(checked ? 'uncheck' : 'check');
        }
        onClick?.(e);
      }}
      {...rest}
    >
      {checked ? <Check className={iconClass} aria-hidden="true" /> : null}
    </button>
  );
}
