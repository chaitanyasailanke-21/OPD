/**
 * Skeleton — loading placeholder blocks.
 */

import React from 'react';

interface SkeletonProps {
  className?: string;
  /** width as tailwind w- class or CSS value */
  width?: string;
  height?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  rounded = 'md',
}) => {
  const roundedMap = { sm: 'rounded', md: 'rounded-lg', lg: 'rounded-xl', full: 'rounded-full' };
  return (
    <div
      aria-hidden="true"
      className={[
        'animate-pulse bg-surface-muted',
        roundedMap[rounded],
        className,
      ].join(' ')}
    />
  );
};

/** Convenience: a card-shaped skeleton */
export const SkeletonCard: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className = '',
}) => (
  <div className={['bg-surface border border-border rounded-xl p-4 space-y-3', className].join(' ')}>
    <Skeleton className="h-3 w-1/3" />
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton key={i} className={`h-2.5 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
    ))}
  </div>
);
