import React from 'react';
import { AlertCircle, RefreshCw, X } from 'lucide-react';

interface PageErrorAlertProps {
  message?: string | null;
  title?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export const PageErrorAlert: React.FC<PageErrorAlertProps> = ({
  message,
  title = 'Could not complete action',
  onRetry,
  onDismiss,
  className = '',
}) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className={[
        'rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40',
        'px-4 py-3 text-red-900 dark:text-red-100 flex flex-wrap items-center justify-between gap-3',
        className,
      ].join(' ')}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <AlertCircle className="w-5 h-5 text-[#B91C1C] dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs sm:text-sm opacity-90">{message}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] px-3.5 rounded-lg border border-red-300 dark:border-red-700 bg-surface text-text text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error message"
            className="min-h-[44px] min-w-[44px] rounded-lg border border-red-300 dark:border-red-700 bg-surface text-text inline-flex items-center justify-center hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
