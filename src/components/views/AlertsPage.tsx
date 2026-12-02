import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Check,
  Filter,
  ExternalLink,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useHospital } from '../../context/HospitalContext';
import { AlertSeverity, UserRole } from '../../types';
import { EmptyState } from '../ui/EmptyState';

interface AlertsPageProps {
  onNavigateTab?: (tabId: string) => void;
}

export const AlertsPage: React.FC<AlertsPageProps> = ({ onNavigateTab }) => {
  const navigate = useNavigate();
  const _navigateTab = onNavigateTab ?? ((tabId: string) => navigate(`/staff/${tabId}`));
  const { alerts, acknowledgeAlert, assignAlert, resolveAlert, activeRole } = useHospital();
  const [filterSeverity, setFilterSeverity] = useState<string>('All');
  const [filterCategory, setFilterCategory] = useState<string>('All');

  const filteredAlerts = alerts.filter(a => {
    const matchesSev = filterSeverity === 'All' || a.severity === filterSeverity;
    const matchesCat = filterCategory === 'All' || a.category === filterCategory;
    return matchesSev && matchesCat;
  });

  const getSeverityBadge = (severity: AlertSeverity) => {
    switch (severity) {
      case 'Critical':
        return 'bg-rose-700 text-white border-rose-800 font-bold';
      case 'Warning':
        return 'bg-amber-400 text-[#12263F] border-amber-500 font-bold';
      default:
        return 'bg-primary text-white border-primary font-semibold';
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <h2 className="text-base font-bold text-text">Hospital Operations Alerts &amp; Incident Resolution</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Automated threshold surveillance for capacity saturation, long emergency wait times, stale bed telemetry feeds, and bottlenecks.
          </p>
        </div>

        {/* Severity counters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 font-bold rounded-lg border border-rose-200 dark:border-rose-800">
            {alerts.filter(a => a.severity === 'Critical' && !a.resolved).length} Critical
          </span>
          <span className="px-2.5 py-1.5 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-bold rounded-lg border border-amber-200 dark:border-amber-800">
            {alerts.filter(a => a.severity === 'Warning' && !a.resolved).length} Warnings
          </span>
          <span className="px-2.5 py-1.5 bg-surface-muted text-text-muted font-medium rounded-lg border border-border">
            {alerts.filter(a => a.resolved).length} Resolved
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-surface p-3 rounded-xl border border-border shadow-xs flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-text-muted" />
          <label htmlFor="alert-severity-filter" className="text-text-muted font-medium">Severity:</label>
          <select
            id="alert-severity-filter"
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="min-h-[44px] bg-surface-muted border border-border rounded-lg px-3 py-2 text-text font-semibold"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="Warning">Warning</option>
            <option value="Info">Info</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="alert-category-filter" className="text-text-muted font-medium">Category:</label>
          <select
            id="alert-category-filter"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="min-h-[44px] bg-surface-muted border border-border rounded-lg px-3 py-2 text-text font-semibold"
          >
            <option value="All">All Categories</option>
            <option value="Capacity">Capacity Threshold</option>
            <option value="Wait Time">Wait Time SLA</option>
            <option value="Stale Feed">Stale Sensor Telemetry</option>
            <option value="Lab Bottleneck">Lab Bottleneck</option>
            <option value="Transfer Delay">Transfer Delay</option>
          </select>
        </div>

        <span className="text-text-muted ml-auto hidden sm:inline">
          Showing {filteredAlerts.length} operational alerts
        </span>
      </div>

      {/* Alert Cards */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <div className="bg-surface rounded-xl border border-border p-4">
            <EmptyState
              icon={<CheckCircle2 className="w-8 h-8" />}
              title="No operational alerts match the selected filters"
              description="Reset filters to view all active and resolved hospital alerts."
              action={
                (filterSeverity !== 'All' || filterCategory !== 'All') ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterSeverity('All');
                      setFilterCategory('All');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
                  >
                    Clear alert filters
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          filteredAlerts.map(alert => (
            <div
              key={alert.id}
              className={`bg-surface border rounded-xl p-4 shadow-xs transition-all ${
                alert.resolved
                  ? 'opacity-70 bg-surface-muted border-border'
                  : alert.severity === 'Critical'
                  ? 'border-rose-400 ring-1 ring-rose-300'
                  : 'border-border'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-xs uppercase font-bold border ${getSeverityBadge(alert.severity)}`}>
                    {alert.severity} • {alert.category}
                  </span>

                  <span className="text-xs text-text-muted font-mono">
                    {alert.timestamp}
                  </span>

                  {alert.acknowledged && !alert.resolved && (
                    <span className="text-xs font-semibold text-accent bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                      Acknowledged by {alert.acknowledgedBy || 'Staff'}
                    </span>
                  )}

                  {alert.resolved && (
                    <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Resolved
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor={`assign-${alert.id}`} className="text-text-muted font-medium">Assigned:</label>
                  <select
                    id={`assign-${alert.id}`}
                    disabled={alert.resolved}
                    value={alert.assignedRole || ''}
                    onChange={(e) => assignAlert(alert.id, e.target.value as UserRole)}
                    className="min-h-[44px] bg-surface-muted border border-border rounded-lg px-2.5 py-2 text-xs font-semibold text-text disabled:opacity-50"
                  >
                    <option value="Bed Manager">Bed Manager</option>
                    <option value="Doctor">Doctor</option>
                    <option value="Nurse">Nurse</option>
                    <option value="Lab Technician">Lab Technician</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
              </div>

              <h3 className="font-bold text-text text-sm mb-1">{alert.title}</h3>
              <p className="text-xs text-text-muted mb-3">{alert.message}</p>

              <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                {alert.targetLink ? (
                  <button
                    type="button"
                    onClick={() => _navigateTab(alert.targetLink!.replace('/', ''))}
                    className="min-h-[44px] text-primary hover:underline font-semibold flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <span>Open associated workflow module</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                ) : <div />}

                <div className="flex flex-wrap items-center gap-2">
                  {!alert.acknowledged && !alert.resolved && (
                    <button
                      type="button"
                      onClick={() => acknowledgeAlert(alert.id)}
                      className="min-h-[44px] px-3.5 py-2 bg-surface border border-border hover:bg-surface-muted text-text font-semibold rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Acknowledge (as {activeRole})
                    </button>
                  )}

                  {!alert.resolved && (
                    <button
                      type="button"
                      onClick={() => resolveAlert(alert.id)}
                      className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-xs shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Resolve Alert</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

