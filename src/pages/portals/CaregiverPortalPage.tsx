import React, { useMemo } from 'react';
import { Bell, Lock, Pill, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useC5Data } from '../../context/C5DataContext';
import { EmptyState } from '../../components/ui/EmptyState';

export const CaregiverPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { c5Patients, c5AdherenceLogs, c5Alerts } = useC5Data();

  const linkedIds = useMemo(
    () => (user?.linkedPatientIds?.length ? user.linkedPatientIds : ['usr-demo-patient']),
    [user?.linkedPatientIds],
  );

  const linkedPatients = useMemo(
    () => c5Patients.filter(p => linkedIds.includes(p.patientId)),
    [c5Patients, linkedIds],
  );

  const linkedAdherence = useMemo(
    () => c5AdherenceLogs.filter(l => linkedIds.includes(l.patientId)),
    [c5AdherenceLogs, linkedIds],
  );

  const linkedAlerts = useMemo(
    () => c5Alerts.filter(a => linkedIds.includes(a.patientId)),
    [c5Alerts, linkedIds],
  );

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-primary" aria-hidden="true" />
            <h1 className="text-lg font-bold text-text">Caregiver Portal — {user?.name}</h1>
          </div>
          <p className="text-xs text-text-muted">
            Monitor linked patient medicine adherence and care alerts.
          </p>
        </div>

        <div className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-muted border border-border text-xs text-text-muted">
          <Lock className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
          <span>Read-only caregiver access — clinical records cannot be edited</span>
        </div>
      </div>

      {/* Linked Patients */}
      <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-text">Linked Patients ({linkedPatients.length})</h2>
        </div>

        {linkedPatients.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="w-7 h-7" />}
            title="No patients linked to your caregiver account"
            description="Ask an administrator to assign linked patient IDs to view adherence and alerts."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {linkedPatients.map(pt => (
              <div key={pt.patientId} className="p-4 rounded-xl bg-surface-muted border border-border space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-text text-sm">{pt.name}</span>
                  <span className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono">
                    {pt.phoneMasked}
                  </span>
                </div>
                <div className="text-text-muted">
                  {pt.age} yrs · {pt.sex}
                </div>
                <div className="text-text-muted">
                  <strong className="text-text">Conditions:</strong>{' '}
                  {pt.conditions.length ? pt.conditions.join(', ') : 'None listed'}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Linked Patient Adherence */}
        <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Pill className="w-4 h-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-text">Linked Medicine Adherence</h2>
          </div>

          {linkedAdherence.length === 0 ? (
            <EmptyState
              icon={<Pill className="w-7 h-7" />}
              title="No adherence entries recorded yet"
              description="Taken, late, skipped, and missed doses logged by your linked patient appear here."
            />
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {linkedAdherence.map(log => (
                <div key={log.logId} className="px-3.5 py-2.5 bg-surface flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-text">{log.medicineName}</div>
                    <div className="text-text-muted">Due {new Date(log.dueAt).toLocaleString()}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      log.status === 'Taken'
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : log.status === 'Missed'
                          ? 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Linked Patient Alerts (Read-Only) */}
        <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Bell className="w-4 h-4 text-warning" aria-hidden="true" />
            <h2 className="text-sm font-bold text-text">Linked Patient Alerts (Read-Only)</h2>
          </div>

          {linkedAlerts.length === 0 ? (
            <EmptyState
              icon={<Bell className="w-7 h-7" />}
              title="No active alerts for linked patients"
              description="Care alerts for missed doses or urgent symptoms will be shown here."
            />
          ) : (
            <div className="space-y-2.5">
              {linkedAlerts.map(alert => (
                <div
                  key={alert.alertId}
                  className="p-3.5 rounded-xl bg-surface-muted border border-border text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                        alert.severity === 'Critical'
                          ? 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                      }`}
                    >
                      {alert.severity} · {alert.type}
                    </span>
                    <span className="text-text-muted">
                      {new Date(alert.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-text font-medium">{alert.message}</p>
                  {alert.acknowledgedBy && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      Acknowledged by {alert.acknowledgedBy}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

