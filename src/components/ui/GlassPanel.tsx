import type { HTMLAttributes, ReactNode } from 'react';

type GlassTag = 'div' | 'section' | 'article' | 'aside' | 'header' | 'nav';

export interface GlassPanelProps extends HTMLAttributes<HTMLElement> {
  as?: GlassTag;
  variant?: 'panel' | 'sub';
  children?: ReactNode;
}

export function GlassPanel({
  as: Tag = 'div',
  variant = 'panel',
  className = '',
  children,
  ...rest
}: GlassPanelProps) {
  const baseClass = variant === 'sub' ? 'glass-sub' : 'glass-panel';
  return (
    <Tag className={`${baseClass} ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}
