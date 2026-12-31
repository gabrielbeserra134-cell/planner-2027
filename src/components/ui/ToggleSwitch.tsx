import type { ButtonHTMLAttributes } from 'react';

export interface ToggleSwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  checked: boolean;
  label?: string;
}

export function ToggleSwitch({
  checked,
  label,
  className = '',
  type = 'button',
  ...rest
}: ToggleSwitchProps) {
  return (
    <button
      type={type}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle-switch ${checked ? 'on' : ''} ${className}`.trim()}
      {...rest}
    />
  );
}
