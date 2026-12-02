/**
 * Button — primary | secondary | danger | ghost
 * Min-height 44px for WCAG 2.5.5 (target size).
 * Always has a visible focus ring.
 */

import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  asChild?: boolean;
}

const BASE =
  'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-colors ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ' +
  'focus-visible:ring-offset-2 focus-visible:ring-offset-surface ' +
  'disabled:opacity-50 disabled:pointer-events-none select-none';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-contrast hover:opacity-90 active:opacity-80 shadow-xs',
  secondary:
    'bg-surface border border-border text-text hover:bg-surface-muted active:bg-surface-muted',
  danger:
    'bg-danger text-white hover:opacity-90 active:opacity-80 shadow-xs',
  ghost:
    'bg-transparent text-text-muted hover:bg-surface-muted hover:text-text active:bg-surface-muted',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 text-xs',
  md: 'min-h-[44px] px-4 text-sm',
  lg: 'min-h-[52px] px-5 text-base',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  disabled,
  ...rest
}) => {
  return (
    <button
      className={[BASE, VARIANTS[variant], SIZES[size], className].join(' ')}
      disabled={disabled || loading}
      aria-busy={loading}
      {...rest}
    >
      {loading ? (
        <svg
          className="animate-spin w-4 h-4 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.4 0 0 5.4 0 12h4z"
          />
        </svg>
      ) : (
        leftIcon && <span className="shrink-0 w-4 h-4">{leftIcon}</span>
      )}
      {children}
      {!loading && rightIcon && <span className="shrink-0 w-4 h-4">{rightIcon}</span>}
    </button>
  );
};
