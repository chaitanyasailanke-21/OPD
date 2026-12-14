/**
 * Card — standard surface container.
 * Variants: default | flat | elevated
 */

import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'flat' | 'elevated';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES = {
  default:  'bg-surface border border-border rounded-xl shadow-xs',
  flat:     'bg-surface-muted border border-border rounded-xl',
  elevated: 'bg-surface border border-border rounded-xl shadow-md',
};

const PADDING_CLASSES = {
  none: '',
  sm:   'p-3',
  md:   'p-4',
  lg:   'p-6',
};

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  padding = 'md',
  className = '',
  children,
  ...rest
}) => (
  <div
    className={[VARIANT_CLASSES[variant], PADDING_CLASSES[padding], className].join(' ')}
    {...rest}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={['pb-3 mb-3 border-b border-border flex items-center justify-between', className].join(' ')}
    {...rest}
  >
    {children}
  </div>
);
