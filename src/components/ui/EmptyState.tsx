/**
 * EmptyState — zero-data placeholder.
 */

import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
}) => (
  <div
    className={[
      'flex flex-col items-center justify-center py-12 px-6 text-center',
      className,
    ].join(' ')}
  >
    <div className="w-12 h-12 rounded-full bg-surface-muted border border-border flex items-center justify-center mb-4 text-text-muted">
      {icon ?? <Inbox className="w-5 h-5" />}
    </div>
    <p className="text-sm font-semibold text-text mb-1">{title}</p>
    {description && (
      <p className="text-xs text-text-muted max-w-xs">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
