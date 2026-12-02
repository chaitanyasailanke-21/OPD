import React from 'react';
import { 
  Users, 
  BedDouble, 
  Activity, 
  AlertTriangle, 
  Clock, 
  FlaskConical, 
  TrendingUp, 
  CheckCircle2, 
  ArrowUpRight, 
  ShieldAlert,
  ChevronRight,
  Flame,
  Ambulance,
  PhoneCall,
  Check,
  Eye,
  RefreshCw,
  Sparkles,
  MapPin,
  Mail,
  ExternalLink,
  Building2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useHospital } from '../../context/HospitalContext';
import { InflowChart } from '../charts/InflowChart';
import { ForecastChart } from '../charts/ForecastChart';
import { HOURLY_INFLOW_DATA, FORECAST_DATA, HOSPITAL_METRICS_BASELINE } from '../../data/mockData';
import { AIMS_OFFICIAL_INFO } from '../../data/hospitalInfo';
import { HospitalImage } from '../common/HospitalImage';
import { PriorityBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';

interface OverviewPageProps {
  onNavigateTab?: (tabId: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigateTab }) => {
  const navigate = useNavigate();
  const navigateTab = onNavigateTab ?? ((tabId: string) => navigate(`/staff/${tabId}`));
  const { 
    beds, 
    patients, 
    queues, 
    labSamples, 
    alerts, 
    auditLogs, 
    setSelectedPatientId,
    advanceQueueStage,
    acknowledgeAlert,
    assignAlert,
    resolveAlert,
    surgeActive,
    isLoadingTelemetry,
    activeRole
  } = useHospital();

  // Metrics computation
  const totalBeds = beds.length;
  const occupiedBeds = beds.filter(b => b.status === 'Occupied' || b.status === 'Reserved').length;
  const occupancyPct = Math.round((occupiedBeds / totalBeds) * 100);

  const icuBeds = beds.filter(b => b.careLevel === 'ICU');
  const icuAvailable = icuBeds.filter(b => b.status === 'Available').length;

  const waitingPatientsCount = queues.filter(q => q.status === 'Active' || q.status === 'Fast-Track').length;
  const labBacklogCount = labSamples.filter(s => s.stage !== 'Reporting' || s.isBottleneck).length;
  const activeAlerts = alerts.filter(a => !a.resolved);
  const criticalAlerts = activeAlerts.filter(a => a.severity === 'Critical');

  // Occupancy breakdown by care level
  const careLevels = ['ICU', 'HDU', 'General Medical', 'Surgical', 'Step-Down', 'Isolation'] as const;
  const careLevelStats = careLevels.map(level => {
    const subset = beds.filter(b => b.careLevel === level);
    const total = subset.length;
    const occupied = subset.filter(b => b.status === 'Occupied' || b.status === 'Reserved').length;
    const available = subset.filter(b => b.status === 'Available').length;
    const pct = total > 0 ? Math.round((occupied / total) * 100) : 0;
    return { level, total, occupied, available, pct };
  });

  // Skeleton loading view when telemetry is refreshing
  if (isLoadingTelemetry) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-surface border border-border rounded-xl p-3.5 h-24 flex flex-col justify-between">
              <div className="h-3 bg-surface-muted rounded w-20" />
              <div className="h-7 bg-surface-muted rounded w-14" />
              <div className="h-2.5 bg-surface-muted rounded w-24" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-surface border border-border rounded-xl p-5 h-72" />
          <div className="bg-surface border border-border rounded-xl p-5 h-72" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-surface border border-border rounded-xl p-5 h-64" />
          <div className="bg-surface border border-border rounded-xl p-5 h-64" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Banner Alert for Surge (if active) */}
      {surgeActive && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900 dark:text-rose-100">
          <div className="flex items-center gap-3">
            <Flame className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <p className="font-bold text-sm">SURGE CASUALTY PROTOCOL ACTIVE</p>
              <p className="text-xs text-rose-700 dark:text-rose-300">Rapid influx simulation engaged. ICU capacity strained. Automated partner hospital transfer conduits standing by.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateTab('partner-hospitals')}
            className="min-h-[44px] px-4 bg-[#B91C1C] text-white rounded-lg text-xs font-semibold hover:opacity-95 shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Open Partner Capacity
          </button>
        </div>
      )}

      {/* Official Arundhathi Institute of Medical Sciences (AIMS) Campus Header Card */}
      <div className="bg-surface border border-border rounded-2xl shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Campus Photographic Preview */}
          <div className="lg:col-span-4 relative min-h-[180px] lg:min-h-full overflow-hidden bg-slate-900 group">
            <HospitalImage
              id="campus"
              priority
              className="absolute inset-0 w-full h-full"
              imgClassName="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent flex flex-col justify-between p-3.5">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/90 text-slate-950 backdrop-blur-xs flex items-center gap-1 shadow-xs">
                  <Building2 className="w-3 h-3" />
                  <span>Main Teaching Campus</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600/90 text-white backdrop-blur-xs flex items-center gap-1 shadow-xs animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  <span>24/7 Emergency Active</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/20 shadow-md shrink-0">
                  <HospitalImage
                    id="emergency-entrance"
                    className="w-10 h-10"
                    imgClassName="w-full h-full object-cover"
                  />
                </div>
                <div className="text-white">
                  <p className="text-xs font-bold leading-tight">Dundigal Medical Campus</p>
                  <p className="text-[10px] text-teal-300">Level-1 Trauma & Super-Specialty Hub</p>
                </div>
              </div>
            </div>
          </div>

          {/* Official Institution Details & Operating Hours */}
          <div className="lg:col-span-5 p-4 lg:p-5 flex flex-col justify-between border-t lg:border-t-0 lg:border-r border-border">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <img 
                  src={AIMS_OFFICIAL_INFO.media.emblem} 
                  alt="Arundhathi Official Seal" 
                  className="w-11 h-11 rounded-full object-cover border-2 border-accent shadow-sm shrink-0 bg-white"
                />
                <div>
                  <h1 className="text-base lg:text-lg font-black text-text tracking-tight leading-tight">
                    Arundhathi Institute of Medical Sciences &amp; Hospital
                  </h1>
                  <p className="text-[11px] text-primary font-semibold flex flex-wrap items-center gap-1">
                    <span>AIMS Dundigal</span>
                    <span>•</span>
                    <span className="text-text-muted font-normal">NMC Approved • NABH Accredited • KNRUHS Affiliated</span>
                  </p>
                </div>
              </div>

              {/* Verified Campus Address */}
              <div className="mt-2.5 p-2.5 rounded-xl bg-surface-muted border border-border text-xs text-text space-y-1">
                <div className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-text">Campus Address: </span>
                    <span className="text-text-muted font-medium">{AIMS_OFFICIAL_INFO.address.full}</span>
                  </div>
                </div>
              </div>

              {/* Working Hours Badges */}
              <div className="grid grid-cols-2 gap-2 mt-2.5">
                <div className="p-2.5 rounded-lg bg-surface-muted border border-border text-[11px]">
                  <span className="text-text font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3 text-accent" />
                    <span>OPD Working Hours</span>
                  </span>
                  <span className="text-text-muted font-medium mt-0.5 block">{AIMS_OFFICIAL_INFO.workingHours.opd}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-muted border border-border text-[11px]">
                  <span className="text-text font-bold flex items-center gap-1">
                    <Ambulance className="w-3 h-3 text-primary" />
                    <span>Emergency &amp; Ambulance</span>
                  </span>
                  <span className="text-text-muted font-medium mt-0.5 block">24/7 Available (365 Days)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Direct Hotlines, Official Website & Inquiries */}
          <div className="lg:col-span-3 p-4 lg:p-5 bg-surface-muted flex flex-col justify-between space-y-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-2">
                Direct Emergency &amp; Inquiries
              </span>

              {/* Reception Phone */}
              <div className="space-y-2">
                <a 
                  href={`tel:${AIMS_OFFICIAL_INFO.contacts.reception}`}
                  className="min-h-[44px] flex items-center gap-2.5 p-2 rounded-lg bg-surface border border-border hover:border-primary transition-colors shadow-2xs group"
                >
                  <div className="w-7 h-7 rounded-lg bg-surface-muted text-accent flex items-center justify-center shrink-0 group-hover:bg-accent group-hover:text-white transition-colors">
                    <PhoneCall className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-text-muted font-medium block">Hospital &amp; Emergency Reception</span>
                    <span className="text-xs font-bold text-text font-mono tracking-tight block">
                      {AIMS_OFFICIAL_INFO.contacts.reception}
                    </span>
                  </div>
                </a>

                {/* Email Inquiry */}
                <a 
                  href={`mailto:${AIMS_OFFICIAL_INFO.contacts.email}`}
                  className="min-h-[44px] flex items-center gap-2.5 p-2 rounded-lg bg-surface border border-border hover:border-primary transition-colors shadow-2xs group"
                >
                  <div className="w-7 h-7 rounded-lg bg-surface-muted text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-contrast transition-colors">
                    <Mail className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-text-muted font-medium block">Official Email Inquiry</span>
                    <span className="text-xs font-semibold text-text truncate block">
                      {AIMS_OFFICIAL_INFO.contacts.email}
                    </span>
                  </div>
                </a>
              </div>
            </div>

            {/* Official Website Button */}
            <div className="pt-2 border-t border-border">
              <a 
                href={AIMS_OFFICIAL_INFO.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] w-full py-2 px-3 bg-primary hover:opacity-95 text-primary-contrast rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-opacity"
              >
                <span>Visit Official Website (aims.ac.in)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stat Cards (Row of 6) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Arrivals */}
        <div className="bg-surface border border-border rounded-xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-text-muted mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Arrivals Today</span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-text">{HOSPITAL_METRICS_BASELINE.arrivalsToday}</span>
            <span className="text-[11px] text-accent font-bold flex items-center">
              +12/hr <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
          <p className="text-[11px] text-text-muted mt-1">38 discharged today</p>
        </div>

        {/* Waiting Patients */}
        <button
          type="button"
          onClick={() => navigateTab('queues')}
          className="text-left bg-surface border border-border rounded-xl p-3.5 shadow-xs hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="View Waiting Queues"
        >
          <div className="flex items-center justify-between text-text-muted mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">In Queues</span>
            <Clock className="w-4 h-4 text-primary" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-text">{waitingPatientsCount}</span>
            <span className="text-[11px] text-text-muted font-semibold">Avg ~18m</span>
          </div>
          <p className="text-[11px] text-primary font-semibold mt-1">Manage queues &rarr;</p>
        </button>

        {/* Bed Occupancy */}
        <button
          type="button"
          onClick={() => navigateTab('bed-board')}
          className="text-left bg-surface border border-border rounded-xl p-3.5 shadow-xs hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="View Bed Board"
        >
          <div className="flex items-center justify-between text-text-muted mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Bed Occupancy</span>
            <BedDouble className="w-4 h-4 text-accent" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-text">{occupancyPct}%</span>
            <span className="text-[11px] text-text-muted font-medium">{occupiedBeds}/{totalBeds} beds</span>
          </div>
          <div className="w-full h-1.5 bg-surface-muted rounded-full mt-2 overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all ${occupancyPct > 90 ? 'bg-[#B91C1C]' : occupancyPct > 80 ? 'bg-[#C2410C]' : 'bg-accent'}`} 
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
        </button>

        {/* ICU Availability */}
        <button
          type="button"
          onClick={() => navigateTab('bed-board')}
          className="text-left bg-surface border border-border rounded-xl p-3.5 shadow-xs hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="View ICU Beds"
        >
          <div className="flex items-center justify-between text-text-muted mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">ICU Available</span>
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className={`text-2xl font-black ${icuAvailable <= 2 ? 'text-[#B91C1C] dark:text-red-400' : 'text-text'}`}>
              {icuAvailable}
            </span>
            <span className="text-[11px] text-text-muted font-medium">of {icuBeds.length} ICU</span>
          </div>
          <p className={`text-[11px] font-bold mt-1 ${icuAvailable <= 2 ? 'text-[#B91C1C] dark:text-red-400' : 'text-accent'}`}>
            {icuAvailable <= 2 ? 'Strained' : 'Operational'}
          </p>
        </button>

        {/* Lab Backlog */}
        <button
          type="button"
          onClick={() => navigateTab('lab-workflow')}
          className="text-left bg-surface border border-border rounded-xl p-3.5 shadow-xs hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="View Lab Pipeline"
        >
          <div className="flex items-center justify-between text-text-muted mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Lab Backlog</span>
            <FlaskConical className="w-4 h-4 text-primary" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-text">{labBacklogCount}</span>
            <span className="text-[11px] text-text-muted font-bold">1 Delay</span>
          </div>
          <p className="text-[11px] text-primary font-semibold mt-1">View samples &rarr;</p>
        </button>

        {/* Active Alerts */}
        <button
          type="button"
          onClick={() => navigateTab('alerts')}
          className="text-left bg-surface border border-border rounded-xl p-3.5 shadow-xs hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="View System Alerts"
        >
          <div className="flex items-center justify-between text-text-muted mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Active Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-text">{activeAlerts.length}</span>
            <span className="text-[11px] text-[#B91C1C] dark:text-red-400 font-bold">
              {criticalAlerts.length} Critical
            </span>
          </div>
          <p className="text-[11px] text-primary font-semibold mt-1">Review alerts &rarr;</p>
        </button>
      </div>

      {/* Main Row: Patient Inflow Chart & Real-Time Operational Alert Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Patient Inflow Stream Chart (7 Cols) */}
        <div className="lg:col-span-7 bg-surface border border-border rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <div>
              <h3 className="font-bold text-text text-sm flex items-center gap-2">
                <span>Patient Inflow &amp; Inpatient Transitions</span>
                <span className="text-[10px] font-bold text-accent bg-surface-muted px-2 py-0.5 rounded border border-border">
                  Live Stream
                </span>
              </h3>
              <p className="text-xs text-text-muted mt-0.5">Real-time hourly arrivals vs confirmed admissions</p>
            </div>
            <button
              type="button"
              onClick={() => navigateTab('analytics')}
              className="min-h-[44px] px-3 text-xs text-primary font-semibold hover:underline flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span>Trends</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <InflowChart data={HOURLY_INFLOW_DATA} />
        </div>

        {/* Operational Alert Rail (5 Cols) */}
        <div className="lg:col-span-5 bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#C2410C]" />
                <h3 className="font-bold text-text text-sm">Operational Alert Rail</h3>
              </div>
              <span className="text-xs bg-surface-muted text-text border border-border px-2.5 py-0.5 rounded font-bold">
                {activeAlerts.length} Unresolved
              </span>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {activeAlerts.length === 0 ? (
                <EmptyState
                  title="No active alerts"
                  description="All clinical and capacity thresholds are operating within normal parameters."
                  className="py-6"
                />
              ) : (
                activeAlerts.slice(0, 3).map(alert => (
                  <div
                    key={alert.id}
                    className="p-3 rounded-lg border border-border bg-surface-muted text-xs transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        alert.severity === 'Critical'
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-[#FACC15] text-[#12263F]'
                      }`}>
                        {alert.severity} • {alert.category}
                      </span>
                      <span className="text-[10px] text-text-muted font-mono">{alert.timestamp}</span>
                    </div>

                    <h4 className="font-bold text-text text-xs mb-0.5">{alert.title}</h4>
                    <p className="text-text-muted text-[11px] line-clamp-2 mb-2">{alert.message}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                      <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                        <label htmlFor={`alert-role-${alert.id}`}>Role:</label>
                        <select
                          id={`alert-role-${alert.id}`}
                          value={alert.assignedRole || 'Bed Manager'}
                          onChange={(e) => assignAlert(alert.id, e.target.value as any)}
                          className="min-h-[44px] bg-surface border border-border rounded-lg px-2 text-xs font-semibold text-text"
                        >
                          <option value="Bed Manager">Bed Manager</option>
                          <option value="Doctor">Doctor</option>
                          <option value="Nurse">Nurse</option>
                          <option value="Lab Technician">Lab Technician</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!alert.acknowledged && (
                          <button
                            type="button"
                            onClick={() => acknowledgeAlert(alert.id)}
                            className="min-h-[44px] px-3 bg-surface border border-border hover:bg-background text-text text-xs font-semibold rounded-lg"
                          >
                            Acknowledge
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => resolveAlert(alert.id)}
                          className="min-h-[44px] px-3 bg-accent hover:opacity-95 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Resolve</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-border flex items-center justify-between text-xs mt-2">
            <span className="text-text-muted text-[11px]">Threshold monitoring auto-refreshes</span>
            <button
              type="button"
              onClick={() => navigateTab('alerts')}
              className="min-h-[44px] px-2 text-primary font-semibold hover:underline flex items-center gap-1"
            >
              <span>View all operational alerts</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Second Row: Capacity by Care Level & Live Queue Snapshot & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Capacity by Care Level (4 Cols) */}
        <div className="lg:col-span-4 bg-surface border border-border rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <div>
              <h3 className="font-bold text-text text-sm">Capacity by Care Level</h3>
              <p className="text-xs text-text-muted">Ward allocation and headroom</p>
            </div>
            <button
              type="button"
              onClick={() => navigateTab('bed-board')}
              className="min-h-[44px] px-2 text-xs text-primary font-semibold hover:underline"
            >
              Bed Board
            </button>
          </div>

          <div className="space-y-2.5">
            {careLevelStats.map(stat => (
              <div key={stat.level} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-text">{stat.level}</span>
                  <span className="text-text-muted">
                    <strong className="text-text">{stat.occupied}</strong>/{stat.total} beds ({stat.available} free)
                  </span>
                </div>
                <div className="w-full h-2 bg-surface-muted rounded-full overflow-hidden flex">
                  <div
                    className={`h-full rounded-full transition-all ${
                      stat.pct >= 90 ? 'bg-[#B91C1C]' : stat.pct >= 75 ? 'bg-[#C2410C]' : 'bg-accent'
                    }`}
                    style={{ width: `${stat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
            <span>Overall Campus Saturation</span>
            <span className="font-bold text-text">{occupancyPct}% full</span>
          </div>
        </div>

        {/* Live Queue Snapshot (4 Cols) */}
        <div className="lg:col-span-4 bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
              <div>
                <h3 className="font-bold text-text text-sm">Live Queue Snapshot</h3>
                <p className="text-xs text-text-muted">Next tokens awaiting consultation</p>
              </div>
              <button
                type="button"
                onClick={() => navigateTab('queues')}
                className="min-h-[44px] px-2 text-xs text-primary font-semibold hover:underline flex items-center gap-1"
              >
                <span>All Queues</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {queues.length === 0 ? (
              <EmptyState
                title="No tokens waiting"
                description="Active patient queue tokens will appear here."
                className="py-6"
              />
            ) : (
              <div className="space-y-2">
                {queues.slice(0, 3).map(item => (
                  <div
                    key={item.id}
                    className="p-2.5 bg-surface-muted rounded-lg border border-border text-xs transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded font-bold font-mono text-[11px] bg-surface border border-border text-text shrink-0">
                          {item.token}
                        </span>
                        <span className="font-bold text-text truncate">{item.patientName}</span>
                      </div>
                      <PriorityBadge priority={item.priority} />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-text-muted">
                      <span className="truncate">
                        {item.assignedDoctorOrStation} · ~{item.estimatedWaitMins}m wait
                      </span>
                      <button
                        type="button"
                        onClick={() => advanceQueueStage(item.id, 'In Consultation')}
                        className="min-h-[44px] px-3 bg-primary hover:opacity-95 text-primary-contrast font-semibold rounded-lg text-xs shadow-xs flex items-center gap-1 shrink-0"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>Call</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-text-muted mt-2">
            <span>Avg Wait: ~18 mins</span>
            <button
              type="button"
              onClick={() => navigateTab('queues')}
              className="min-h-[44px] px-2 text-primary font-semibold hover:underline"
            >
              Open Queue Manager &rarr;
            </button>
          </div>
        </div>

        {/* Recent Governance & Clinical Activity Feed (4 Cols) */}
        <div className="lg:col-span-4 bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
              <div>
                <h3 className="font-bold text-text text-sm">Recent Activity Trail</h3>
                <p className="text-xs text-text-muted">Triage confirmations &amp; bed moves</p>
              </div>
              <button
                type="button"
                onClick={() => navigateTab('audit-log')}
                className="min-h-[44px] px-2 text-xs text-primary font-semibold hover:underline flex items-center gap-1"
              >
                <span>Audit</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {auditLogs.length === 0 ? (
              <EmptyState
                title="No recent activity"
                description="Triage confirmations, overrides, and bed actions will appear here."
                className="py-6"
              />
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {auditLogs.slice(0, 3).map(log => (
                  <div key={log.id} className="p-2.5 bg-surface-muted rounded-lg border border-border text-xs">
                    <div className="flex items-center justify-between text-text-muted text-[11px] mb-0.5">
                      <span className="font-bold text-text">{log.actionType}</span>
                      <span className="font-mono text-[10px]">{log.timestamp}</span>
                    </div>
                    <p className="text-text-muted text-[11px] line-clamp-2 leading-relaxed">{log.details}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-text-muted mt-2">
            <span>Immutable regulatory record</span>
            <button
              type="button"
              onClick={() => navigateTab('audit-log')}
              className="min-h-[44px] px-2 text-primary font-semibold hover:underline"
            >
              Full Log &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Illustrative 24-72 Hour Predictive Capacity Forecast */}
      <div className="bg-surface border border-border rounded-xl p-4 shadow-xs">
        <ForecastChart forecasts={FORECAST_DATA} />
      </div>
    </div>
  );
};
