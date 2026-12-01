import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from '../Icon';
import { cn } from '../../lib/utils';

type Variant = 'primary' | 'accent' | 'ghost' | 'quiet' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  pulse?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  block?: boolean;
}

export function buttonClass(options: {
  variant?: Variant;
  size?: Size;
  pulse?: boolean;
  block?: boolean;
} = {}): string {
  const { variant = 'primary', size = 'md', pulse = false, block = false } = options;
  return cn(
    'btn',
    `btn--${variant}`,
    size !== 'md' && `btn--${size}`,
    pulse && 'btn-pulse',
    block && 'btn--block',
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  pulse = false,
  icon,
  iconRight,
  block = false,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(className, buttonClass({ variant, size, pulse, block }))}
      {...rest}
    >
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
      {iconRight && <Icon name={iconRight} size={18} />}
    </button>
  );
}
