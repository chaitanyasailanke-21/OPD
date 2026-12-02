import React, { useEffect } from 'react';
import { Activity, AlertTriangle, ArrowDown, ArrowUp, Cpu, Gauge, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { useC5Data } from '../../context/C5DataContext';
import { PriorityBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import type { AcuityPriority } from '../../types';

const toAcuity = (lvl: number): AcuityPriority =>
  Math.min(5, Math.max(1, lvl)) as AcuityPriority;

// ── Static demo data for the new sections ─────────────────────────────────
const ASSESSMENTS_THIS_WEEK = 1_247;
const OVERRIDE_TOTAL = 102;
const OVERRIDE_MORE_URGENT = 68;
const OVERRIDE_LESS_URGENT = 34;
const ABSTENTION_RATE = '2.3%';
const OVERRIDE_RATE = '8.2%';

const weeklyL12Share = 28;    // % of assessments at Level 1 or 2 this week
const baselineL12Share = 20;  // historical baseline %

const OVERRIDE_REASONS: { reason: string; count: number; pct: number }[] = [
  { reason: 'Clinical judgment',   count: 42, pct: 51 },
  { reason: 'Patient request',     count: 18, pct: 22 },
  { reason: 'Missing information', count: 15, pct: 18 },
  { reason: 'Other',               count:  7, pct:  9 },
];

export const ModelMonitorPage: React.FC = () => {
  const { modelMonitorMetrics, c5Triage, c5Overrides } = useC5Data();

  useEffect(() => {
    document.title = 'Model Monitor — Arundhathi Hospital';
  }, []);

  const driftWarning = Math.abs(weeklyL12Share - baselineL12Share) > 5;

  return (
    <div className="space-y-5">
      <div className="bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-primary" aria-hidden="true" />
            <h1 className="text-base font-bold text-text">
              Admin — Triage Model Monitor &amp; Safety Telemetry
            </h1>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Tracks triage latency (avg / p95), safety abstention rate, clinician overrides, Gemini tag usage, and deterministic rule firing counts.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-muted border border-border text-xs font-semibold text-text min-h-[44px]">
          <ShieldCheck className="w-4 h-4 text-primary" />
          Admin Governance Only
        </span>
      </div>

      {/* ── NEW: Weekly KPI strip ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Assessments this week */}
        <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
          <p className="text-xs text-[#12263F]/60 uppercase font-semibold leading-tight">Assessments this week</p>
          <p className="text-2xl font-semibold text-[#12263F] mt-1 tabular-nums">{ASSESSMENTS_THIS_WEEK.toLocaleString()}</p>
        </div>

        {/* Overrides */}
        <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
          <p className="text-xs text-[#12263F]/60 uppercase font-semibold leading-tight">Overrides</p>
          <p className="text-2xl font-semibold text-[#12263F] mt-1 tabular-nums">{OVERRIDE_TOTAL}</p>
          <p className="text-xs text-[#12263F]/60 mt-1 leading-tight">
            {OVERRIDE_MORE_URGENT} more urgent / {OVERRIDE_LESS_URGENT} less urgent
          </p>
        </div>

        {/* Abstention rate */}
        <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
          <p className="text-xs text-[#12263F]/60 uppercase font-semibold leading-tight">Abstention rate</p>
          <p className="text-2xl font-semibold text-[#12263F] mt-1 tabular-nums">{ABSTENTION_RATE}</p>
        </div>

        {/* Override rate */}
        <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
          <p className="text-xs text-[#12263F]/60 uppercase font-semibold leading-tight">Override rate</p>
          <p className="text-2xl font-semibold text-[#12263F] mt-1 tabular-nums">{OVERRIDE_RATE}</p>
        </div>
      </div>

      {/* ── NEW: Override direction breakdown ─────────────────────────────── */}
      <section className="bg-white border border-[#CBD5E1] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#12263F] flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#0B5FA5]" aria-hidden="true" />
          Override Direction Breakdown
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center gap-3 border border-[#CBD5E1] rounded-lg p-3">
            <span className="flex-shrink-0 w-9 h-9 rounded-full bg-red-50 flex items-center justify-center">
              <ArrowUp className="w-5 h-5 text-red-600" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-[#12263F]/60 font-semibold uppercase leading-tight">More urgent</p>
              <p className="text-xl font-semibold text-[#12263F] tabular-nums">
                {OVERRIDE_MORE_URGENT} <span className="text-sm font-normal text-[#12263F]/60">(67%)</span>
              </p>
              <p className="text-xs text-[#12263F]/60 mt-0.5">Staff escalated</p>
            </div>
          </div>
          <div className="flex items-center gap-3 border border-[#CBD5E1] rounded-lg p-3">
            <span className="flex-shrink-0 w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center">
              <ArrowDown className="w-5 h-5 text-[#0B5FA5]" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-[#12263F]/60 font-semibold uppercase leading-tight">Less urgent</p>
              <p className="text-xl font-semibold text-[#12263F] tabular-nums">
                {OVERRIDE_LESS_URGENT} <span className="text-sm font-normal text-[#12263F]/60">(33%)</span>
              </p>
              <p className="text-xs text-[#12263F]/60 mt-0.5">Staff de-escalated</p>
            </div>
          </div>
        </div>
        <p className="text-xs text-[#12263F]/60 italic">
          More urgent = staff assessed higher priority than the system suggested
        </p>
      </section>

      {/* ── NEW: Drift warning banner ──────────────────────────────────────── */}
      {driftWarning && (
        <div className="border-l-4 border-orange-500 bg-orange-50 p-4 rounded-r-lg" role="alert">
          <p className="font-semibold text-orange-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            Drift Warning
          </p>
          <p className="text-sm text-orange-800 mt-1">
            Level 1–2 share changed from {baselineL12Share}% to {weeklyL12Share}% this week.
            Possible causes: outbreak, referral pattern change, or model drift.
            Review and consider retraining if the shift persists.
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-text-muted uppercase">Total Triage Runs</div>
          <div className="text-2xl font-bold text-text mt-1 tabular-nums">{modelMonitorMetrics.totalRuns}</div>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-text-muted uppercase flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-primary" />
            Latency (Avg / P95)
          </div>
          <div className="text-2xl font-bold text-text mt-1 tabular-nums">
            {modelMonitorMetrics.avgLatencyMs}ms / {modelMonitorMetrics.p95LatencyMs}ms
          </div>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-text-muted uppercase flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Abstention Rate
          </div>
          <div className="text-2xl font-bold text-text mt-1 tabular-nums">
            {modelMonitorMetrics.abstentionRatePct}% ({modelMonitorMetrics.abstentionCount})
          </div>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-text-muted uppercase flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-primary" />
            Override Rate
          </div>
          <div className="text-2xl font-bold text-text mt-1 tabular-nums">
            {modelMonitorMetrics.overrideRatePct}% ({modelMonitorMetrics.overrideCount})
          </div>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-text-muted uppercase flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            Gemini Augmented
          </div>
          <div className="text-2xl font-bold text-text mt-1 tabular-nums">
            {modelMonitorMetrics.geminiAugmentedRuns}
          </div>
        </div>
      </div>

      {/* Rule Frequency + Overrides */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 text-xs">
          <h2 className="text-sm font-bold text-text border-b border-border pb-2.5">
            Fired Rule IDs ({modelMonitorMetrics.topRuleCounts.length})
          </h2>
          {modelMonitorMetrics.topRuleCounts.length === 0 ? (
            <EmptyState
              icon={<Cpu className="w-7 h-7" />}
              title="No triage rules recorded yet"
              description="Fired safety rule IDs will appear once nurse triage evaluations run."
            />
          ) : (
            <div className="space-y-2">
              {modelMonitorMetrics.topRuleCounts.map(r => (
                <div
                  key={r.ruleId}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-surface-muted border border-border"
                >
                  <span className="font-mono font-semibold text-text">{r.ruleId}</span>
                  <span className="px-2 py-0.5 rounded-full bg-surface border border-border font-bold tabular-nums">
                    {r.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 text-xs">
          <h2 className="text-sm font-bold text-text border-b border-border pb-2.5">
            Clinician Overrides with Required Reason ({c5Overrides.length})
          </h2>
          {c5Overrides.length === 0 ? (
            <EmptyState
              icon={<Activity className="w-7 h-7" />}
              title="No clinician overrides logged"
              description="Any clinician priority overrides with justification appear here."
            />
          ) : (
            <div className="space-y-2">
              {c5Overrides.map(ovr => (
                <div key={ovr.overrideId} className="p-3 rounded-lg bg-surface-muted border border-border space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-text">{ovr.triageId}</span>
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge priority={toAcuity(ovr.fromLevel)} />
                      <span className="font-bold text-text-muted" aria-hidden="true">→</span>
                      <PriorityBadge priority={toAcuity(ovr.toLevel)} />
                    </div>
                  </div>
                  <p className="text-text">{ovr.reason}</p>
                  <div className="text-xs text-text-muted">
                    Actor: {ovr.nurseId} · {new Date(ovr.at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Triage Collection Telemetry (Raw vs Cleaned Vitals) */}
      <section className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 text-xs">
        <h2 className="text-sm font-bold text-text border-b border-border pb-2.5">
          Triage Run Records (Raw vs Cleaned Vitals, Rule IDs, Model Score, Latency)
        </h2>
        {c5Triage.length === 0 ? (
          <EmptyState
            icon={<Gauge className="w-7 h-7" />}
            title="No triage telemetry runs recorded"
            description="Run an assessment in Triage Intake to log latency and rule telemetry."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border text-text-muted">
                  <th className="py-2 pr-3">Triage / Visit</th>
                  <th className="py-2 pr-3">Level &amp; Dept</th>
                  <th className="py-2 pr-3">Raw vs Clean Temp / HR / SpO2</th>
                  <th className="py-2 pr-3">Rule IDs</th>
                  <th className="py-2 pr-3">Score</th>
                  <th className="py-2">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {c5Triage.map(t => (
                  <tr key={t.triageId}>
                    <td className="py-2.5 pr-3">
                      <div className="font-mono font-bold text-text">{t.triageId}</div>
                      <div className="text-xs text-text-muted font-mono">{t.visitId}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={toAcuity(t.level)} />
                        <span className="font-semibold text-text">{t.department}</span>
                      </div>
                      {t.abstained && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 text-xs font-bold">
                          Abstained
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-text-muted">
                      <div>
                        Raw: T={String(t.vitalsRaw.temperatureC ?? '—')}, HR={String(t.vitalsRaw.heartRate ?? '—')}, SpO2={String(t.vitalsRaw.spO2 ?? '—')}
                      </div>
                      <div className="text-text">
                        Clean: T={String(t.vitalsClean.temperatureC ?? '—')}, HR={String(t.vitalsClean.heartRate ?? '—')}, SpO2={String(t.vitalsClean.spO2 ?? '—')}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-text-muted">
                      {t.ruleIds.join(', ')}
                    </td>
                    <td className="py-2.5 pr-3 font-bold tabular-nums text-text">{t.modelScore}</td>
                    <td className="py-2.5 font-mono tabular-nums text-text-muted">{t.latencyMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── NEW: Override reasons table ────────────────────────────────────── */}
      <section className="bg-white border border-[#CBD5E1] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#12263F] border-b border-[#CBD5E1] pb-2.5">
          Override Reasons
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#CBD5E1] text-xs text-[#12263F]/60 uppercase font-semibold">
                <th className="py-2 pr-4">Reason</th>
                <th className="py-2 pr-4 text-right">Count</th>
                <th className="py-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1] text-[#12263F]">
              {OVERRIDE_REASONS.map(r => (
                <tr key={r.reason}>
                  <td className="py-2.5 pr-4">{r.reason}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{r.count}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-center text-[#12263F]/60 pt-1">
        Decision support only. A clinician decides.
      </p>
    </div>
  );
};

