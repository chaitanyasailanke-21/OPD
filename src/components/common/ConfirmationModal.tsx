import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';

export const ConfirmationModal: React.FC = () => {
  const { confirmAction, closeConfirmation } = useHospital();

  if (!confirmAction || !confirmAction.isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-slate-950/70 backdrop-blur-sm">
      <div 
        className="bg-surface rounded-xl shadow-xl max-w-md w-full p-5 border border-border animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <button
            onClick={closeConfirmation}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3 id="confirm-modal-title" className="text-base font-bold text-text mb-1">
          {confirmAction.title}
        </h3>
        <p className="text-xs text-text-muted leading-relaxed mb-5">
          {confirmAction.description}
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            onClick={closeConfirmation}
            className="px-3.5 py-1.5 rounded-lg border border-border text-text hover:bg-surface-muted text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={confirmAction.onConfirm}
            className="px-4 py-1.5 rounded-lg bg-danger hover:opacity-90 text-white text-xs font-bold shadow-xs transition-colors"
          >
            {confirmAction.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
