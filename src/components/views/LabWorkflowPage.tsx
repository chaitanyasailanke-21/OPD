import React from 'react';
import {
  FlaskConical,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Server,
  Database,
  RefreshCw,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { LabStage } from '../../types';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

export const LabWorkflowPage: React.FC = () => {
  const {
    labSamples,
    advanceLabSampleStage,
    setSelectedPatientId,
    queueSourceMeta,
    isLoadingQueues,
    refreshQueues,
  } = useHospital();

  const stages: { stage: LabStage; title: string; desc: string }[] = [
    { stage: 'Sample Collection', title: '1. Phlebotomy & Specimen Intake', desc: 'Sample draw & barcode accessioning' },
    { stage: 'Processing', title: '2. Analyzer Batch Run', desc: 'Active centrifugation, PCR & automated assays' },
    { stage: 'Reporting', title: '3. Clinical Validation & Sign-Off', desc: 'Pathologist review & EHR publish' },
  ];

  const getNextStage = (curr: LabStage): LabStage | null => {
    if (curr === 'Sample Collection') return 'Processing';
    if (curr === 'Processing') return 'Reporting';
    return null;
  };

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'Stat / Emergency':
        return 'bg-rose-700 text-white border-rose-800 font-bold';
      case 'Urgent':
        return 'bg-amber-400 text-[#12263F] border-amber-500 font-bold';
      default:
        return 'bg-surface-muted text-text border-border font-semibold';
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-accent" />
            <h2 className="text-base font-bold text-text">Diagnostic Laboratory Pipeline &amp; Bottleneck Monitor</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Turnaround time (TAT) monitoring from phlebotomy order through instrument processing to EHR validation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {/* Data Source Badge */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium bg-surface-muted border-border min-h-[44px]">
            {queueSourceMeta.isLive ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <Server className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Live Backend (Port 8000)</span>
                <span className="sm:hidden">Live</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-medium" title={queueSourceMeta.error}>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <Database className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">In-Memory Demo Fallback</span>
                <span className="sm:hidden">Demo</span>
              </span>
            )}
            <span className="text-border">|</span>
            <span className="text-xs text-text-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{queueSourceMeta.timestamp}</span>
            </span>

            <button
              type="button"
              onClick={() => refreshQueues()}
              disabled={isLoadingQueues}
              title="Refresh diagnostic lab pipeline"
              aria-label="Refresh diagnostic lab pipeline"
              className="ml-1 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-text-muted hover:text-primary hover:bg-surface rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingQueues ? 'animate-spin text-primary' : ''}`} />
            </button>
          </div>

          {/* Quick summary stats */}
          <div className="flex items-center gap-2 text-xs">
            <span className="bg-surface-muted border border-border px-3 py-2 rounded-lg text-text min-h-[44px] inline-flex items-center">
              Total active specimens: <strong className="ml-1">{labSamples.length}</strong>
            </span>
            <span className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 rounded-lg text-rose-800 dark:text-rose-200 font-semibold inline-flex items-center gap-1.5 min-h-[44px]">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{labSamples.filter(s => s.isBottleneck).length} Bottlenecks</span>
            </span>
          </div>
        </div>
      </div>

      {/* Plain-language Error / Offline Notice */}
      {queueSourceMeta.error && (
        <PageErrorAlert
          title="Live laboratory connection unavailable"
          message={`${queueSourceMeta.error}. Lab accessioning, batch runs, and sign-offs continue in local demo memory.`}
          onRetry={() => refreshQueues()}
        />
      )}

      {/* 3-Column Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stages.map(col => {
          const samplesInStage = labSamples.filter(s => s.stage === col.stage);

          return (
            <div key={col.stage} className="bg-surface-muted border border-border rounded-xl p-3 flex flex-col min-h-[480px]">
              {/* Column Header */}
              <div className="pb-3 border-b border-border mb-3 flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-text text-xs">{col.title}</h3>
                  <p className="text-xs text-text-muted">{col.desc}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-surface text-text shadow-xs border border-border">
                  {samplesInStage.length}
                </span>
              </div>

              {/* Sample Cards Container */}
              <div className="space-y-2.5 flex-1 overflow-y-auto">
                {samplesInStage.length === 0 ? (
                  <EmptyState
                    icon={<FlaskConical className="w-7 h-7" />}
                    title="No specimens in this stage"
                    description={`Specimens routed to ${col.stage} will appear here automatically.`}
                    className="py-10 bg-surface rounded-xl border border-border"
                  />
                ) : (
                  samplesInStage.map(sample => {
                    const nextStage = getNextStage(sample.stage);
                    const isOverTarget = sample.elapsedMins > sample.targetMins;

                    return (
                      <div
                        key={sample.id}
                        className={`bg-surface border rounded-xl p-3.5 shadow-xs transition-all ${
                          sample.isBottleneck ? 'border-rose-400 ring-1 ring-rose-300' : 'border-border'
                        }`}
                      >
                        {/* Top: Sample Code & Priority */}
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div>
                            <span className="font-mono font-bold text-text text-xs block">{sample.sampleCode}</span>
                            <button
                              type="button"
                              onClick={() => setSelectedPatientId(sample.patientId)}
                              className="min-h-[44px] inline-flex items-center text-xs font-semibold text-primary hover:underline cursor-pointer text-left"
                            >
                              {sample.patientName}
                            </button>
                          </div>

                          <span className={`px-2 py-0.5 rounded text-xs border ${getPriorityStyle(sample.priority)}`}>
                            {sample.priority}
                          </span>
                        </div>

                        {/* Test Name */}
                        <div className="bg-surface-muted p-2 rounded-lg border border-border text-xs font-semibold text-text mb-2">
                          {sample.testName}
                        </div>

                        {/* Elapsed time vs target */}
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="text-text-muted flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>Ordered: {sample.orderedAt}</span>
                          </span>

                          <span className={`font-bold ${
                            isOverTarget ? 'text-rose-700 dark:text-rose-300' : 'text-text'
                          }`}>
                            {sample.elapsedMins}m / {sample.targetMins}m
                          </span>
                        </div>

                        {/* Bottleneck Warning Note */}
                        {sample.technicianNotes && (
                          <div className={`p-2 rounded-lg text-xs mb-2 ${
                            sample.isBottleneck
                              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                              : 'bg-surface-muted text-text-muted border border-border'
                          }`}>
                            <strong className="text-text">Note:</strong> {sample.technicianNotes}
                          </div>
                        )}

                        {/* Action step to next stage */}
                        <div className="pt-2 border-t border-border flex justify-end">
                          {nextStage ? (
                            <button
                              type="button"
                              onClick={() => advanceLabSampleStage(sample.id, nextStage)}
                              className="min-h-[44px] px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <span>Advance to {nextStage}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="min-h-[44px] text-xs text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Ready for Clinician</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

