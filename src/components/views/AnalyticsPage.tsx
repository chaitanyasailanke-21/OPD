import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  Clock,
  BedDouble,
  FlaskConical,
  Users,
  Timer,
  TrendingDown,
  RefreshCw,
} from 'lucide-react';
import { ForecastChart } from '../charts/ForecastChart';
import { InflowChart } from '../charts/InflowChart';
import { FORECAST_DATA, HOURLY_INFLOW_DATA } from '../../data/mockData';
import { EmptyState } from '../ui/EmptyState';
import {
  runSimulation,
  DEFAULT_SIM_RESULTS,
  type SimConfig,
  type ArrivalRate,
} from '../../modules/analytics/simulationEngine';

// ── Types ────────────────────────────────────────────────────────────────────

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

// ── KPI Card ─────────────────────────────────────────────────────────────────

const KpiCard: React.FC<KpiCardProps> = ({ icon, label, value }) => (
  <div className="bg-surface border border-[#CBD5E1] rounded-xl p-4 flex flex-col gap-2">
    <div className="flex items-center gap-2 text-text-muted text-xs font-medium">
      {icon}
      <span>{label}</span>
    </div>
    <div className="text-3xl font-black text-text leading-none">{value}</div>
  </div>
);

// ── Simulation chart (inline SVG) ─────────────────────────────────────────────

const LEVELS: Array<'L1' | 'L2' | 'L3' | 'L4' | 'L5'> = ['L1', 'L2', 'L3', 'L4', 'L5'];

interface SimChartProps {
  fcfs: Record<string, number>;
  smart: Record<string, number>;
}

const SimBarChart: React.FC<SimChartProps> = ({ fcfs, smart }) => {
  const W = 480;
  const H = 220;
  const PAD = { top: 16, right: 16, bottom: 40, left: 48 };
  const chartW = W - PAD.left - PAD.right;
  const chartH = H - PAD.top - PAD.bottom;

  const allVals = LEVELS.flatMap(l => [fcfs[l] ?? 0, smart[l] ?? 0]);
  const maxVal = Math.max(...allVals, 1);

  const groupW = chartW / LEVELS.length;
  const barW = Math.floor(groupW * 0.3);
  const gap = Math.floor(groupW * 0.06);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(f * maxVal));

  const toY = (v: number) => chartH - (v / maxVal) * chartH;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label="Median wait time by triage level chart"
    >
      {/* Y gridlines + labels */}
      {yTicks.map(tick => {
        const y = PAD.top + toY(tick);
        return (
          <g key={tick}>
            <line
              x1={PAD.left} y1={y} x2={PAD.left + chartW} y2={y}
              stroke="currentColor" strokeOpacity={0.1} strokeWidth={1}
            />
            <text
              x={PAD.left - 6} y={y + 4}
              textAnchor="end" fontSize={10} fill="currentColor" opacity={0.6}
            >
              {tick}
            </text>
          </g>
        );
      })}

      {/* Bars */}
      {LEVELS.map((lvl, i) => {
        const gx = PAD.left + i * groupW + groupW / 2;
        const fcfsH = (fcfs[lvl] ?? 0) / maxVal * chartH;
        const smartH = (smart[lvl] ?? 0) / maxVal * chartH;
        return (
          <g key={lvl}>
            {/* FCFS bar (gray) */}
            <rect
              x={gx - barW - gap / 2}
              y={PAD.top + chartH - fcfsH}
              width={barW}
              height={fcfsH}
              rx={2}
              fill="#94A3B8"
            />
            {/* Smart triage bar (blue) */}
            <rect
              x={gx + gap / 2}
              y={PAD.top + chartH - smartH}
              width={barW}
              height={smartH}
              rx={2}
              fill="#3B82F6"
            />
            {/* X label */}
            <text
              x={gx}
              y={PAD.top + chartH + 16}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill="currentColor"
              opacity={0.7}
            >
              {lvl}
            </text>
          </g>
        );
      })}

      {/* Y-axis line */}
      <line
        x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + chartH}
        stroke="currentColor" strokeOpacity={0.2} strokeWidth={1}
      />

      {/* Legend */}
      <g transform={`translate(${PAD.left}, ${H - 10})`}>
        <rect x={0} y={-8} width={12} height={12} rx={2} fill="#94A3B8" />
        <text x={16} y={2} fontSize={10} fill="currentColor" opacity={0.7}>FCFS</text>
        <rect x={60} y={-8} width={12} height={12} rx={2} fill="#3B82F6" />
        <text x={76} y={2} fontSize={10} fill="currentColor" opacity={0.7}>Smart Triage</text>
      </g>
    </svg>
  );
};

// ── Arrival rate toggle ───────────────────────────────────────────────────────

const ARRIVAL_RATES: Array<{ key: ArrivalRate; label: string }> = [
  { key: 'low', label: 'Low' },
  { key: 'normal', label: 'Normal' },
  { key: 'high', label: 'High' },
];

export const AnalyticsPage: React.FC = () => {
  // ── Simulation state ────────────────────────────────────────────────────────
  const [numDoctors, setNumDoctors] = useState<number>(2);
  const [arrivalRate, setArrivalRate] = useState<ArrivalRate>('normal');

  const simResults = useMemo(
    () =>
      runSimulation({
        numDoctors,
        arrivalRate,
        durationMinutes: 720,
      }),
    [numDoctors, arrivalRate],
  );

  const fcfsWait = simResults.fcfs.medianWaitMinutes as unknown as Record<string, number>;
  const smartWait = simResults.smartTriage.medianWaitMinutes as unknown as Record<string, number>;

  const departmentBreakdown = [
    { name: 'Emergency', arrivals: 58, admissions: 22, avgWaitMins: 26 },
    { name: 'Cardiology', arrivals: 24, admissions: 14, avgWaitMins: 18 },
    { name: 'Internal Medicine', arrivals: 32, admissions: 12, avgWaitMins: 32 },
    { name: 'Trauma & Ortho', arrivals: 18, admissions: 9, avgWaitMins: 21 },
    { name: 'Pediatrics', arrivals: 16, admissions: 4, avgWaitMins: 15 },
  ];

  return (
    <div className="space-y-5">
      {/* ── KPI strip ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          icon={<Users className="w-4 h-4" aria-hidden="true" />}
          label="Patients today"
          value="847"
        />
        <KpiCard
          icon={<Timer className="w-4 h-4" aria-hidden="true" />}
          label="Avg triage time"
          value="42s"
        />
        <KpiCard
          icon={<TrendingDown className="w-4 h-4" aria-hidden="true" />}
          label="Abstention rate"
          value="2.3%"
        />
        <KpiCard
          icon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          label="Override rate"
          value="8.1%"
        />
      </div>
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-accent" />
            <h2 className="text-base font-bold text-text">Hospital Patient Flow Analytics &amp; Capacity Forecasts</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Throughput efficiency, department wait times, diagnostic bottlenecks and predictive 72-hour capacity strain modeling.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Telemetry Freshness: 99.4%
          </span>
        </div>
      </div>

      {/* Predictive Forecast Section */}
      <div className="bg-surface p-5 rounded-xl border border-border shadow-xs">
        {FORECAST_DATA.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="w-8 h-8" />}
            title="No capacity forecast telemetry available"
            description="Predictive strain charts will render once hospital telemetry records are loaded."
          />
        ) : (
          <ForecastChart forecasts={FORECAST_DATA} />
        )}
      </div>

      {/* Main Grid: Hourly Inflow & Department Throughput */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hourly Inflow Trend (7 Cols) */}
        <div className="lg:col-span-7 bg-surface p-4 rounded-xl border border-border shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <div>
              <h3 className="font-bold text-text text-sm">Hourly Inflow &amp; Admission Velocity</h3>
              <p className="text-xs text-text-muted">24-hour moving window of emergency presentations</p>
            </div>
          </div>
          {HOURLY_INFLOW_DATA.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="w-7 h-7" />}
              title="No hourly inflow data"
              description="Presentation velocity will populate when ED arrival telemetry streams resume."
            />
          ) : (
            <InflowChart data={HOURLY_INFLOW_DATA} />
          )}
        </div>

        {/* Department Throughput & Wait Time SLAs (5 Cols) */}
        <div className="lg:col-span-5 bg-surface p-4 rounded-xl border border-border shadow-xs space-y-3">
          <div className="pb-2 border-b border-border">
            <h3 className="font-bold text-text text-sm">Departmental Throughput &amp; Wait Times</h3>
            <p className="text-xs text-text-muted">Averages across active service lines today</p>
          </div>

          <div className="space-y-3 text-xs">
            {departmentBreakdown.map((dept, idx) => (
              <div key={idx} className="bg-surface-muted p-3 rounded-lg border border-border space-y-1.5">
                <div className="flex justify-between font-bold text-text">
                  <span>{dept.name}</span>
                  <span className={`px-2 py-0.5 rounded text-xs ${dept.avgWaitMins > 25 ? 'bg-amber-400 text-[#12263F]' : 'bg-emerald-700 text-white'}`}>
                    Avg Wait: {dept.avgWaitMins}m
                  </span>
                </div>

                <div className="flex justify-between text-text-muted text-xs">
                  <span>Arrivals: <strong className="text-text">{dept.arrivals}</strong></span>
                  <span>Admitted to Inpatient: <strong className="text-text">{dept.admissions}</strong></span>
                  <span>Conversion: <strong className="text-text">{Math.round((dept.admissions / dept.arrivals) * 100)}%</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Operational Efficiency Benchmark Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface p-4 rounded-xl border border-border shadow-xs">
          <div className="flex items-center gap-2 mb-2 text-accent font-bold text-xs">
            <Clock className="w-4 h-4" />
            <span>Median Emergency Door-to-Doctor</span>
          </div>
          <div className="text-2xl font-black text-text">18.4 mins</div>
          <p className="text-xs text-text-muted mt-1">Target SLA: &lt; 25 mins • 89% compliance</p>
        </div>

        <div className="bg-surface p-4 rounded-xl border border-border shadow-xs">
          <div className="flex items-center gap-2 mb-2 text-primary font-bold text-xs">
            <FlaskConical className="w-4 h-4" />
            <span>Stat Lab Turnaround (Troponin &amp; ABG)</span>
          </div>
          <div className="text-2xl font-black text-text">41.8 mins</div>
          <p className="text-xs text-text-muted mt-1">Target SLA: &lt; 45 mins • Within benchmark</p>
        </div>

        <div className="bg-surface p-4 rounded-xl border border-border shadow-xs">
          <div className="flex items-center gap-2 mb-2 text-rose-700 dark:text-rose-300 font-bold text-xs">
            <BedDouble className="w-4 h-4" />
            <span>Bed Turnover Clean Duration</span>
          </div>
          <div className="text-2xl font-black text-text">22.1 mins</div>
          <p className="text-xs text-text-muted mt-1">Average sanitisation time from discharge</p>
        </div>
      </div>

      {/* ── Simulation chart ──────────────────────────────────────────────── */}
      <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-5">
        <div>
          <h3 className="font-bold text-text text-sm">Triage Strategy Simulation</h3>
          <p className="text-xs text-text-muted mt-0.5">
            Compare FCFS vs Smart Triage median wait times across acuity levels
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-5">
          {/* Doctors slider */}
          <div className="flex flex-col gap-1.5 min-w-[180px]">
            <label
              htmlFor="sim-doctors"
              className="text-xs font-semibold text-text"
            >
              Number of doctors:{' '}
              <span className="text-primary">{numDoctors}</span>
            </label>
            <input
              id="sim-doctors"
              type="range"
              min={1}
              max={4}
              step={1}
              value={numDoctors}
              onChange={e => setNumDoctors(Number(e.target.value))}
              className="w-full accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
              aria-valuemin={1}
              aria-valuemax={4}
              aria-valuenow={numDoctors}
            />
            <div className="flex justify-between text-[10px] text-text-muted">
              <span>1</span><span>2</span><span>3</span><span>4</span>
            </div>
          </div>

          {/* Arrival rate toggle */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-text">Arrival rate</span>
            <div className="flex gap-1" role="group" aria-label="Arrival rate">
              {ARRIVAL_RATES.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setArrivalRate(key)}
                  className={[
                    'min-h-[36px] px-4 rounded-lg text-xs font-semibold border transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    arrivalRate === key
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface border-[#CBD5E1] text-text-muted hover:border-primary hover:text-text',
                  ].join(' ')}
                  aria-pressed={arrivalRate === key}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div>
          <p className="text-xs font-semibold text-text-muted mb-2 text-center">
            Median wait time by triage level (minutes)
          </p>
          <SimBarChart fcfs={fcfsWait} smart={smartWait} />
        </div>
      </div>

      {/* ── Assumptions footnote ──────────────────────────────────────────── */}
      <p className="text-[11px] text-text-muted leading-relaxed border-t border-border pt-3">
        <strong>Simulation assumptions:</strong> Consultation time varies by level (L1 ~20 min,
        L5 ~8 min). Arrivals follow a Poisson process with peaks at 10 AM and 3 PM. Level 4–5
        patients waiting &gt;90 min receive a priority boost. Results are illustrative and not
        based on real hospital data.
      </p>
    </div>
  );
};

