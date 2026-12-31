import { Check } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

export interface CheckCircleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  checked: boolean;
  size?: 'sm' | 'md';
}

export function CheckCircle({
  checked,
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: CheckCircleProps) {
  const sizeClass = size === 'sm' ? '!w-4 !h-4 !rounded-md' : '';
  const iconClass = size === 'sm' ? 'w-2.5 h-2.5 stroke-[3]' : 'w-3.5 h-3.5 stroke-[3]';

  return (
    <button
      type={type}
      role="checkbox"
      aria-checked={checked}
      className={`check-circle ${checked ? 'done' : ''} ${sizeClass} ${className}`.trim()}
      {...rest}
    >
      {checked ? <Check className={iconClass} aria-hidden="true" /> : null}
    </button>
  );
}
