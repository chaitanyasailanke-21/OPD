import React from 'react';
import { modelConfidencePercent, redFlagDescription } from '../../triage/resultEvidence';

interface Props {
  redFlags: string[];
  confidence?: number;
}

/** Show only official primer descriptions; unknown codes are never guessed. */
export const TriageEvidence: React.FC<Props> = ({ redFlags, confidence }) => {
  const confidencePercent = modelConfidencePercent(confidence);
  return (
    <div className="space-y-2">
      {confidencePercent !== undefined && (
        <div className="rounded-lg border border-border bg-surface-muted p-2.5" aria-label="Model confidence, not clinical certainty">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold">Model confidence (not clinical certainty)</span>
            <span className="font-bold tabular-nums">{confidencePercent}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Model confidence" aria-valuemin={0} aria-valuemax={100} aria-valuenow={confidencePercent}>
            <div className="h-full rounded-full bg-primary motion-reduce:transition-none" style={{ width: `${confidencePercent}%` }} />
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        <h4 className="text-xs font-bold">Red flags</h4>
        {redFlags.length ? (
          <ul className="space-y-1.5">
            {redFlags.map(code => (
              <li key={code} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100">
                <span className="font-semibold">{code}</span>
                <span className="block mt-0.5">{redFlagDescription(code) ?? 'Definition unavailable in the approved primer.'}</span>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-text-muted">No emergency red flags detected.</p>}
      </div>
    </div>
  );
};
