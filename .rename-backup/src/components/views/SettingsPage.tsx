import React, { useState } from 'react';
import {
  Settings,
  Flame,
  RotateCcw,
  Server,
  Lock,
  MapPin,
  PhoneCall,
  Mail,
  ExternalLink,
  Clock,
  Database,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { AIMS_OFFICIAL_INFO } from '../../data/hospitalInfo';
import { HospitalImage } from '../common/HospitalImage';

export const SettingsPage: React.FC = () => {
  const {
    surgeActive,
    triggerSurgeScenario,
    resetToBaseline,
    isLiveFeedOnline,
    setIsLiveFeedOnline,
    activeRole,
  } = useHospital();

  const [patientId, setPatientId] = useState('');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [showSecondConfirm, setShowSecondConfirm] = useState(false);
  const [typedConfirm, setTypedConfirm] = useState('');
  const [deleted, setDeleted] = useState(false);

  const deleteButtonEnabled = confirmChecked && patientId.trim().length > 0;

  const handleFinalDelete = () => {
    if (typedConfirm.trim() !== 'DELETE') return;
    // Demo: clear all localStorage keys that may hold this patient's data
    try {
      ['aims-medicines', 'aims-dose-events', 'aims-caregiver-alerts'].forEach((key) => {
        localStorage.removeItem(key);
      });
    } catch {
      // localStorage unavailable — nothing to clear in this demo
    }
    setShowSecondConfirm(false);
    setTypedConfirm('');
    setConfirmChecked(false);
    setPatientId('');
    setDeleted(true);
  };

  const roleMatrix = [
    { role: 'Emergency Desk', triage: 'Register & Monitor', beds: 'View Emergency Bays', transfers: 'Coordinate & Dispatch', lab: 'View Priority', alerts: 'Acknowledge Emergency' },
    { role: 'Nurse', triage: 'Input & Verify', beds: 'View & Request Clean', transfers: 'View Status', lab: 'View & Order', alerts: 'Acknowledge' },
    { role: 'Doctor', triage: 'Confirm / Override', beds: 'Assign & Allocate', transfers: 'Authorize Transfer', lab: 'Review Stat Results', alerts: 'Resolve' },
    { role: 'Bed Manager', triage: 'View Acuity', beds: 'Full Board Control', transfers: 'Coordinate Beds', lab: 'View Specimen TAT', alerts: 'Resolve Capacity' },
    { role: 'Lab Technician', triage: 'View Priority', beds: 'View Ward Locations', transfers: 'View Transport', lab: 'Full Access & Run Batch', alerts: 'Acknowledge Lab TAT' },
    { role: 'Admin', triage: 'Audit & Governance', beds: 'Full Administrative', transfers: 'Full Network Authority', lab: 'Full Governance', alerts: 'Resolve All' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-accent" />
            <h2 className="text-base font-bold text-text">Hospital Network Configuration &amp; Integration Gateways</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Campus configuration, synthetic FHIR/HL7 connectivity status, role permissions matrix and demo surge orchestrator.
          </p>
        </div>

        {/* Quick Reset & Surge */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetToBaseline}
            className="min-h-[44px] px-3.5 py-2 bg-surface-muted hover:bg-background text-text font-semibold rounded-lg border border-border text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo to Baseline</span>
          </button>
          <button
            type="button"
            onClick={triggerSurgeScenario}
            disabled={surgeActive}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-white shadow-xs transition-colors ${
              surgeActive ? 'bg-rose-400 cursor-not-allowed' : 'bg-rose-700 hover:bg-rose-800 cursor-pointer'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{surgeActive ? 'Surge Engaged' : 'Trigger Surge Scenario'}</span>
          </button>
        </div>
      </div>

      {/* Hospital Profile & Gateways Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Hospital Profile with Verified Institutional Details */}
        <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border gap-3">
            <div className="flex items-center gap-3">
              <img
                src={AIMS_OFFICIAL_INFO.media.emblem}
                alt="AIMS Official Crest"
                className="w-10 h-10 rounded-full object-cover border-2 border-accent bg-surface shadow-xs"
              />
              <div>
                <h3 className="font-bold text-text text-sm">{AIMS_OFFICIAL_INFO.name}</h3>
                <p className="text-xs text-accent font-medium">AIMS Dundigal • Official Hospital Profile</p>
              </div>
            </div>
            <a
              href={AIMS_OFFICIAL_INFO.officialWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold bg-surface-muted text-primary hover:bg-background border border-border flex items-center gap-1.5 transition-colors"
            >
              <span>aims.ac.in</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Campus Photo & Emergency Photo Preview */}
          <div className="grid grid-cols-2 gap-2">
            <div className="relative rounded-lg overflow-hidden h-24 bg-slate-900 border border-border">
              <HospitalImage
                id="campus"
                className="w-full h-24"
                imgClassName="w-full h-full object-cover"
              />
              <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-950/80 text-white backdrop-blur-xs">
                Main Campus Building
              </span>
            </div>
            <div className="relative rounded-lg overflow-hidden h-24 bg-slate-900 border border-border">
              <HospitalImage
                id="emergency-entrance"
                className="w-full h-24"
                imgClassName="w-full h-full object-cover"
              />
              <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-950/80 text-rose-200 backdrop-blur-xs">
                24/7 Emergency &amp; Trauma
              </span>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-start justify-between py-1.5 border-b border-border gap-2">
              <span className="text-text-muted shrink-0 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-accent" />
                <span>Campus Address:</span>
              </span>
              <span className="font-semibold text-text text-right">{AIMS_OFFICIAL_INFO.address.full}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-text-muted flex items-center gap-1">
                <PhoneCall className="w-3.5 h-3.5 text-accent" />
                <span>Reception / Helpline:</span>
              </span>
              <span className="font-bold text-text font-mono">{AIMS_OFFICIAL_INFO.contacts.reception}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-text-muted flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-accent" />
                <span>Email Inquiry:</span>
              </span>
              <span className="font-semibold text-text">{AIMS_OFFICIAL_INFO.contacts.email}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-text-muted flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-accent" />
                <span>OPD Working Hours:</span>
              </span>
              <span className="font-semibold text-text">{AIMS_OFFICIAL_INFO.workingHours.opd}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-text-muted">Emergency &amp; Ambulance:</span>
              <span className="font-bold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800">
                24/7 Available (365 Days)
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-text-muted">Accreditations &amp; Affiliation:</span>
              <span className="font-medium text-text text-right">
                NMC &amp; INC Approved • NABH • KNRUHS Warangal
              </span>
            </div>
          </div>
        </div>

        {/* Integration Gateways Status */}
        <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-accent" />
              <h3 className="font-bold text-text text-sm">Simulated Integration Feeds &amp; Protocols</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsLiveFeedOnline(!isLiveFeedOnline)}
              className="min-h-[44px] px-3 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Toggle Feed Online
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-muted border border-border">
              <div>
                <span className="font-bold text-text block">HL7 v2.5.1 Admission/Discharge Feed (ADT)</span>
                <span className="text-xs text-text-muted">Socket port 2575 (Simulated Event Stream)</span>
              </div>
              <span className={`px-2 py-0.5 rounded text-xs font-bold ${isLiveFeedOnline ? 'bg-emerald-700 text-white' : 'bg-amber-400 text-[#12263F]'}`}>
                {isLiveFeedOnline ? 'Connected' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-muted border border-border">
              <div>
                <span className="font-bold text-text block">FHIR R4 Regional Network Endpoint</span>
                <span className="text-xs text-text-muted">Inter-hospital Encounter &amp; Location resources</span>
              </div>
              <span className={`px-2 py-0.5 rounded text-xs font-bold ${isLiveFeedOnline ? 'bg-emerald-700 text-white' : 'bg-amber-400 text-[#12263F]'}`}>
                {isLiveFeedOnline ? 'Synchronized' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-muted border border-border">
              <div>
                <span className="font-bold text-text block">IoT Smart Bed Sensor Gateway</span>
                <span className="text-xs text-text-muted">BLE mesh / Wi-Fi telemetry for bed occupancy &amp; weight</span>
              </div>
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-400 text-[#12263F]">
                2 Stale Nodes
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-muted border border-border">
              <div>
                <span className="font-bold text-text block">LIS Instrument Interface</span>
                <span className="text-xs text-text-muted">Direct bidirectional analyzer ASTM 1394-97</span>
              </div>
              <span className={`px-2 py-0.5 rounded text-xs font-bold ${isLiveFeedOnline ? 'bg-emerald-700 text-white' : 'bg-amber-400 text-[#12263F]'}`}>
                {isLiveFeedOnline ? 'Active' : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Role-Based Access Control (RBAC) Permissions Matrix */}
      <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between pb-2 border-b border-border gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-accent" />
            <h3 className="font-bold text-text text-sm">Clinical Role Permissions Matrix (Active Session: {activeRole})</h3>
          </div>
          <span className="text-xs text-text-muted">Permissions are enforced per active clinical role</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface-muted border-b border-border text-text-muted font-semibold uppercase tracking-wider text-xs">
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Triage &amp; Acuity</th>
                <th className="py-2.5 px-3">Bed Board Operations</th>
                <th className="py-2.5 px-3">Transfers</th>
                <th className="py-2.5 px-3">Diagnostic Lab</th>
                <th className="py-2.5 px-3">System Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {roleMatrix.map((r, idx) => {
                const isCurrent = activeRole === r.role;
                return (
                  <tr key={idx} className={`hover:bg-surface-muted transition-colors ${isCurrent ? 'bg-primary/10 font-semibold' : ''}`}>
                    <td className="py-2.5 px-3 font-bold text-text flex items-center gap-2">
                      <span>{r.role}</span>
                      {isCurrent && (
                        <span className="text-xs bg-primary text-white px-2 py-0.5 rounded font-bold">
                          ACTIVE
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-text-muted">{r.triage}</td>
                    <td className="py-2.5 px-3 text-text-muted">{r.beds}</td>
                    <td className="py-2.5 px-3 text-text-muted">{r.transfers}</td>
                    <td className="py-2.5 px-3 text-text-muted">{r.lab}</td>
                    <td className="py-2.5 px-3 text-text-muted">{r.alerts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Data Retention */}
      <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-5">
        <div className="flex items-center gap-2 pb-2 border-b border-border">
          <Database className="w-5 h-5 text-accent" />
          <h3 className="text-[20px] font-semibold" style={{ color: '#12263F' }}>Data Retention</h3>
        </div>

        {/* Retention policy (read-only) */}
        <div className="rounded-lg border border-border bg-surface-muted p-4 text-xs space-y-2">
          <p className="font-semibold text-text">Current policy (demo):</p>
          <ul className="list-disc list-inside text-text-muted space-y-1">
            <li>Patient records: Retained indefinitely for the demo</li>
            <li>Audit logs: Retained indefinitely</li>
            <li>Triage assessments: Retained 1 year (demo setting)</li>
          </ul>
          <p className="text-text-muted">
            Production policy must comply with applicable data protection regulations.
          </p>
          <p className="text-amber-700 dark:text-amber-300 font-medium">
            [PLACEHOLDER — final policy to be confirmed by hospital administration]
          </p>
        </div>

        {/* Delete demo patient */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Trash2 className="w-4 h-4" style={{ color: '#B91C1C' }} />
            <h4 className="font-semibold text-text text-sm">Delete synthetic demo patient</h4>
          </div>

          <div className="space-y-3 max-w-xl">
            <div className="space-y-1">
              <label htmlFor="demo-patient-id" className="text-xs font-medium text-text">
                Patient ID
              </label>
              <input
                id="demo-patient-id"
                type="text"
                value={patientId}
                onChange={(e) => {
                  setPatientId(e.target.value);
                  setDeleted(false);
                }}
                placeholder="Enter patient ID, e.g. usr-demo-patient"
                className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-surface text-text text-xs placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-text cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => {
                  setConfirmChecked(e.target.checked);
                  setDeleted(false);
                }}
                className="mt-0.5 w-4 h-4 accent-red-700 focus:outline-none focus:ring-2 focus:ring-primary rounded"
              />
              <span>
                I understand this permanently deletes all data for this patient. This cannot be undone.
              </span>
            </label>

            <button
              type="button"
              disabled={!deleteButtonEnabled}
              onClick={() => setShowSecondConfirm(true)}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary ${
                deleteButtonEnabled
                  ? 'cursor-pointer hover:opacity-90'
                  : 'opacity-50 cursor-not-allowed'
              }`}
              style={{ backgroundColor: '#B91C1C' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Demo Patient Data</span>
            </button>

            {deleted && (
              <p className="text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5" />
                Demo patient data deleted.
              </p>
            )}
          </div>
        </div>

        {/* Second confirmation dialog */}
        {showSecondConfirm && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-confirm-title"
          >
            <div className="bg-surface rounded-xl border border-border shadow-lg max-w-md w-full p-5 space-y-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" style={{ color: '#B91C1C' }} />
                <h3 id="delete-confirm-title" className="font-bold text-text text-sm">
                  Are you sure? Type DELETE to confirm
                </h3>
              </div>
              <p className="text-xs text-text-muted">
                This will permanently remove all stored data for patient
                <span className="font-mono font-semibold text-text"> {patientId.trim()} </span>
                from this demo.
              </p>
              <div className="space-y-1">
                <label htmlFor="typed-confirm" className="text-xs font-medium text-text">
                  Type DELETE
                </label>
                <input
                  id="typed-confirm"
                  type="text"
                  value={typedConfirm}
                  onChange={(e) => setTypedConfirm(e.target.value)}
                  placeholder="DELETE"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-surface text-text text-xs placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowSecondConfirm(false);
                    setTypedConfirm('');
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold bg-surface-muted hover:bg-background text-text border border-border cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={typedConfirm.trim() !== 'DELETE'}
                  onClick={handleFinalDelete}
                  className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary ${
                    typedConfirm.trim() === 'DELETE'
                      ? 'cursor-pointer hover:opacity-90'
                      : 'opacity-50 cursor-not-allowed'
                  }`}
                  style={{ backgroundColor: '#B91C1C' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Permanently</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <p className="text-xs text-text-muted border-t border-border pt-3">
          Decision support only. A clinician decides.
        </p>
      </div>
    </div>
  );
};

