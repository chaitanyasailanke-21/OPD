import React, { useCallback, useEffect, useState } from 'react';
import {
  FileCheck2,
  Search,
  Filter,
  Download,
} from 'lucide-react';
import { localApi } from '../../lib/localApi';
import { EmptyState } from '../ui/EmptyState';

export const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<Array<{ id: string; timestamp: string; actorName: string; actorRole: string; actionType: string; details: string; patientId?: string; referenceId?: string }>>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loadError, setLoadError] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [actionFilter, setActionFilter] = useState<string>('All');

  const refresh = useCallback(async () => {
    if (!localApi) { setLoadError('Audit data is unavailable until local database API is ready.'); return; }
    const { data, error } = await localApi.from('audit_log').select('id,at,actor_name,action,target,details').order('at', { ascending: false }).limit(500);
    if (error) { setLoadError('Could not load the audit log. Check the Admin role and database policy.'); return; }
    setLogs((data ?? []).map((row: Record<string, any>) => ({
      id: String(row.id), timestamp: row.at, actorName: row.actor_name || 'Staff', actorRole: 'Staff',
      actionType: row.action, details: typeof row.details === 'string' ? row.details : JSON.stringify(row.details ?? row.action),
      patientId: row.target ?? undefined,
      referenceId: row.target ?? undefined,
    })));
    setLoadError('');
  }, []);

  useEffect(() => {
    void refresh();
    if (!localApi) return;
    const channel = localApi.channel('audit-log-live').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'audit_log' }, () => { void refresh(); }).subscribe();
    return () => { void localApi?.removeChannel(channel); };
  }, [refresh]);

  const filteredLogs = logs.filter(log => {
    const matchesSearch =
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.actorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.patientId && log.patientId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (log.referenceId && log.referenceId.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesRole = roleFilter === 'All' || log.actorRole === roleFilter;
    const matchesAction = actionFilter === 'All' || log.actionType === actionFilter;

    return matchesSearch && matchesRole && matchesAction;
  });

  const getActionBadge = (type: string) => {
    switch (type) {
      case 'Clinician Confirmation':
      case 'Triage Accepted':
      case 'Discharge Summary Verified':
        return 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800';
      case 'Clinician Override':
      case 'Triage Override':
      case 'Admin Triage Override':
      case 'Admin Clinical Edit':
        return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800';
      case 'Triage Recommendation':
      case 'Medicine Interaction Check':
        return 'bg-surface-muted text-text border-border';
      case 'Bed Status Change':
      case 'Transfer Request':
      case 'Transfer Approval':
        return 'bg-surface-muted text-text border-border';
      case 'Alert Acknowledged':
        return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800';
      default:
        return 'bg-surface-muted text-text border-border';
    }
  };

  const handleExportCSV = () => {
    const header = 'Timestamp,Action,Actor,Role,Details,PatientID,ReferenceID\n';
    const rows = filteredLogs.map(l =>
      `"${l.timestamp}","${l.actionType}","${l.actorName}","${l.actorRole}","${l.details.replace(/"/g, '""')}","${l.patientId || ''}","${l.referenceId || ''}"`
    ).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `government-hospital-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-accent" />
            <h2 className="text-base font-bold text-text">Clinical Governance &amp; Decision Support Audit Trail</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Immutable regulatory log of advisory recommendations, clinician reviews, override justifications, bed moves and transfer orders.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-xs font-semibold shadow-xs transition-colors self-start md:self-auto cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Audit Log (CSV)</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-surface p-3.5 rounded-xl border border-border shadow-xs flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search details, actor, MRN, or reference ID..."
            aria-label="Search audit log"
            className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-surface-muted border border-border rounded-lg text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-text-muted" />
          <label htmlFor="audit-role-filter" className="text-text-muted font-medium">Role:</label>
          <select
            id="audit-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="min-h-[44px] bg-surface-muted border border-border rounded-lg px-3 py-2 text-text font-semibold"
          >
            <option value="All">All Roles</option>
            <option value="Staff">Staff</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="audit-action-filter" className="text-text-muted font-medium">Action:</label>
          <select
            id="audit-action-filter"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="min-h-[44px] bg-surface-muted border border-border rounded-lg px-3 py-2 text-text font-semibold"
          >
            <option value="All">All Actions</option>
            <option value="Triage Recommendation">Triage Recommendation</option>
            <option value="Triage Accepted">Triage Accepted</option>
            <option value="Triage Override">Triage Override</option>
            <option value="Admin Triage Save">Admin Triage Save</option>
            <option value="Admin Consultation Note Edit">Admin Consultation Note Edit</option>
            <option value="Admin Discharge Summary Create">Admin Discharge Summary Create</option>
            <option value="Medicine Interaction Check">Medicine Interaction Check</option>
            <option value="Discharge Summary Verified">Discharge Summary Verified</option>
            <option value="Appointment Booked">Appointment Booked</option>
            <option value="Readmission Call Logged">Readmission Call Logged</option>
            <option value="User Role / Links Updated">User Role / Links Updated</option>
            <option value="Clinician Confirmation">Clinician Confirmation</option>
            <option value="Clinician Override">Clinician Override</option>
            <option value="Bed Status Change">Bed Status Change</option>
            <option value="Transfer Request">Transfer Request</option>
            <option value="Transfer Approval">Transfer Approval</option>
            <option value="Alert Acknowledged">Alert Acknowledged</option>
          </select>
        </div>

        <span className="text-text-muted ml-auto hidden sm:inline">
          {filteredLogs.length} entries recorded
        </span>
      </div>

      {loadError && <p role="alert" className="rounded-lg border border-border bg-surface-muted p-3 text-sm text-text">{loadError}</p>}

      {/* Audit Log Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-xs">
        {filteredLogs.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<FileCheck2 className="w-8 h-8" />}
              title="No audit records match the current filters"
              description="Clear the search query or filters to view all clinical governance entries."
              action={
                (searchTerm || roleFilter !== 'All' || actionFilter !== 'All') ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setRoleFilter('All');
                      setActionFilter('All');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
                  >
                    Reset audit filters
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-text-muted font-semibold uppercase tracking-wider text-xs">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-3">Action Type</th>
                  <th className="py-2.5 px-3">Responsible Actor</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-4">Event Details &amp; Justification</th>
                  <th className="py-2.5 px-3">Patient / Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLogs.map(log => (
                  <tr key={log.id} className="hover:bg-surface-muted transition-colors">
                    <td className="py-3 px-4 text-text-muted font-mono text-xs whitespace-nowrap">
                      {log.timestamp}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`inline-block whitespace-nowrap px-2 py-0.5 rounded text-xs font-semibold border ${getActionBadge(log.actionType)}`}>
                        {log.actionType}
                      </span>
                    </td>

                    <td className="py-3 px-3 font-semibold text-text whitespace-nowrap">
                      {log.actorName}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-block whitespace-nowrap px-2 py-0.5 rounded text-xs bg-surface-muted border border-border text-text font-medium">
                        {log.actorRole}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-text">
                      {log.details}
                    </td>

                    <td className="py-3 px-3 font-mono text-xs text-text-muted">
                      {log.patientId || log.referenceId || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

