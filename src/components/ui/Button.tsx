import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'signal' | 'danger';
export type ButtonSize = 'sm' | 'md';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-contrast hover:bg-accent-strong',
  secondary: 'bg-surface-raised text-fg border border-line hover:border-line-strong',
  ghost: 'text-fg-muted hover:text-fg hover:bg-surface-raised',
  // Signal is for the one "go" action on a screen (e.g. Generate).
  signal: 'bg-signal text-signal-contrast hover:shadow-signal',
  danger: 'bg-danger-soft text-danger border border-transparent hover:border-danger',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export function buttonClasses(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md') {
  return cn(
    'inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap',
    'transition-[background-color,border-color,color,box-shadow] duration-fast',
    'disabled:pointer-events-none disabled:opacity-45',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
  );
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={cn(buttonClasses(variant, size), className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}
