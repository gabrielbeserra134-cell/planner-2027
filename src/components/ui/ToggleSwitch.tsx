import type { ButtonHTMLAttributes } from 'react';
import { triggerFeedback } from '@/utils/feedback';

export interface ToggleSwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  checked: boolean;
  label?: string;
}

export function ToggleSwitch({
  checked,
  label,
  className = '',
  type = 'button',
  onClick,
  ...rest
}: ToggleSwitchProps) {
  return (
    <button
      type={type}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle-switch ${checked ? 'on' : ''} ${className}`.trim()}
      onClick={(e) => {
        if (!rest.disabled) {
          triggerFeedback(checked ? 'toggle-off' : 'toggle-on');
        }
        onClick?.(e);
      }}
      {...rest}
    />
  );
}
