import React, { useState } from 'react';
import {
  Users,
  Search,
  Filter,
  ChevronRight,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Eye,
  PlusCircle,
  RefreshCw,
  Server,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useHospital } from '../../context/HospitalContext';
import { PriorityBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

interface PatientsPageProps {
  onOpenNewTriage?: () => void;
}

export const PatientsPage: React.FC<PatientsPageProps> = ({ onOpenNewTriage }) => {
  const navigate = useNavigate();
  const _openTriage = onOpenNewTriage ?? (() => navigate('/staff/triage'));
  const {
    patients,
    setSelectedPatientId,
    patientSourceMeta,
    isLoadingPatients,
    refreshPatients,
  } = useHospital();

  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [acuityFilter, setAcuityFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const filteredPatients = patients.filter(p => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.mrn.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.chiefComplaint.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDept = deptFilter === 'All' || p.department === deptFilter;
    const matchesAcuity = acuityFilter === 'All' || p.acuityPriority.toString() === acuityFilter;
    const matchesStatus =
      statusFilter === 'All' || p.status === statusFilter || p.clinicianReviewStatus === statusFilter;

    return matchesSearch && matchesDept && matchesAcuity && matchesStatus;
  });

  const resetAllFilters = () => {
    setSearchTerm('');
    setDeptFilter('All');
    setAcuityFilter('All');
    setStatusFilter('All');
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-4 rounded-xl border border-border shadow-xs">
        <div>
          <h2 className="text-base font-bold text-text flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            <span>Active Patients &amp; Encounters Roster</span>
          </h2>
          <p className="text-xs text-text-muted mt-0.5">
            Live encounter records from the hospital database
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Data Source Badge */}
          <div className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium transition-colors bg-surface-muted border-border">
            {patientSourceMeta.isLive ? (
              <span className="inline-flex items-center gap-1.5 text-accent font-semibold">
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <Server className="w-3.5 h-3.5" />
                <span>Live Backend</span>
              </span>
            ) : (
                <span className="inline-flex items-center gap-1.5 text-text font-medium" title={patientSourceMeta.error}>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <Server className="w-3.5 h-3.5 text-primary" />
                  <span>Live data unavailable</span>
              </span>
            )}
            {patientSourceMeta.timestamp && <><span className="text-border">|</span><span className="text-xs text-text-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{patientSourceMeta.timestamp}</span>
            </span></>}

            <button
              type="button"
              onClick={() => refreshPatients()}
              disabled={isLoadingPatients}
              aria-label="Refresh patient records"
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center text-text-muted hover:text-primary rounded transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingPatients ? 'animate-spin text-primary' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={_openTriage}
            className="min-h-[44px] flex items-center gap-1.5 px-4 bg-primary hover:opacity-95 text-primary-contrast rounded-lg text-xs font-semibold shadow-xs transition-opacity"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Triage Intake</span>
          </button>
        </div>
      </div>

      {/* Plain-language Error / Offline Notice */}
      {!patientSourceMeta.isLive && patientSourceMeta.error && (
        <PageErrorAlert
          title="Could not reach the live patient database"
          message={patientSourceMeta.error}
          onRetry={() => refreshPatients()}
        />
      )}

      {/* Filter and Search Bar */}
      <div className="bg-surface p-3.5 rounded-xl border border-border shadow-xs flex flex-wrap items-center gap-3 text-xs">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search patients by name, MRN, or complaint"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, MRN, complaint..."
            className="w-full min-h-[44px] pl-9 pr-3 bg-background border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {/* Department Filter */}
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
          <label htmlFor="patients-dept-filter" className="text-text-muted font-medium">Dept:</label>
          <select
            id="patients-dept-filter"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="min-h-[44px] bg-background border border-border rounded-lg px-2.5 text-text font-medium"
          >
            <option value="All">All Departments</option>
            <option value="Emergency">Emergency</option>
            <option value="Outpatient">Outpatient</option>
            <option value="Internal Medicine">Internal Medicine</option>
            <option value="Trauma">Trauma</option>
            <option value="Pediatrics">Pediatrics</option>
          </select>
        </div>

        {/* Acuity Filter */}
        <div className="flex items-center gap-1.5">
          <label htmlFor="patients-acuity-filter" className="text-text-muted font-medium">Acuity:</label>
          <select
            id="patients-acuity-filter"
            value={acuityFilter}
            onChange={(e) => setAcuityFilter(e.target.value)}
            className="min-h-[44px] bg-background border border-border rounded-lg px-2.5 text-text font-medium"
          >
            <option value="All">All Priorities</option>
            <option value="1">L1 Resuscitation</option>
            <option value="2">L2 Emergent</option>
            <option value="3">L3 Urgent</option>
            <option value="4">L4 Less urgent</option>
            <option value="5">L5 Non-urgent</option>
          </select>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1.5">
          <label htmlFor="patients-status-filter" className="text-text-muted font-medium">Review:</label>
          <select
            id="patients-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[44px] bg-background border border-border rounded-lg px-2.5 text-text font-medium"
          >
            <option value="All">All Statuses &amp; Reviews</option>
            <option value="Pending Review">Pending Clinician Review</option>
            <option value="Needs Clinician Review">Needs Clinician Review</option>
            <option value="Clinician Confirmed">Clinician Confirmed</option>
            <option value="In Consultation">In Consultation</option>
            <option value="Awaiting Bed">Awaiting Bed</option>
            <option value="Waiting Triage">Waiting Triage</option>
          </select>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface-muted border-b border-border text-text-muted font-semibold uppercase tracking-wider text-xs">
                <th className="py-3 px-4">Patient / MRN</th>
                <th className="py-3 px-3">Acuity</th>
                <th className="py-3 px-3">Dept &amp; Arrival</th>
                <th className="py-3 px-3">Chief Complaint</th>
                <th className="py-3 px-3">Triage Vitals</th>
                <th className="py-3 px-3">Clinician Review</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoadingPatients && filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <div className="max-w-xs mx-auto space-y-2">
                      <RefreshCw className="w-8 h-8 text-primary animate-spin mx-auto" />
                      <p className="font-semibold text-text text-sm">Loading patient records...</p>
                      <p className="text-xs text-text-muted">Checking active encounters</p>
                    </div>
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={<Users className="w-5 h-5" />}
                      title={patientSourceMeta.isLive ? 'No patient records yet' : 'Live patient records are unavailable'}
                      description={patientSourceMeta.isLive ? 'New encounters will appear here after staff complete triage.' : 'Reconnect to the hospital database to load current encounters. No sample records are shown.'}
                      action={
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="min-h-[44px] px-4 bg-surface-muted hover:bg-background border border-border text-text font-semibold rounded-lg text-xs transition-colors"
                        >
                          Reset All Filters
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredPatients.map(patient => (
                  <tr
                    key={patient.id}
                    onClick={() => setSelectedPatientId(patient.id)}
                    className="hover:bg-surface-muted/60 transition-colors cursor-pointer group"
                  >
                    {/* Name & MRN */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-text group-hover:text-primary transition-colors">
                        {patient.name}
                      </div>
                      <div className="text-xs text-text-muted font-mono">
                        {patient.mrn} • {patient.age}y {patient.gender[0]}
                      </div>
                    </td>

                    {/* Acuity Badge (Number + Word) */}
                    <td className="py-3 px-3">
                      <PriorityBadge priority={patient.acuityPriority} />
                    </td>

                    {/* Dept & Arrival */}
                    <td className="py-3 px-3">
                      <div className="font-medium text-text">{patient.department}</div>
                      <div className="text-xs text-text-muted flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{patient.arrivalTime}</span>
                      </div>
                    </td>

                    {/* Chief Complaint */}
                    <td className="py-3 px-3 max-w-xs">
                      <p className="text-text line-clamp-1">{patient.chiefComplaint}</p>
                    </td>

                    {/* Vitals summary */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2 text-xs text-text-muted font-mono">
                        <span title="Heart Rate" className={patient.vitals.heartRate > 110 ? 'text-[#B91C1C] dark:text-red-400 font-bold' : ''}>
                          HR {patient.vitals.heartRate}
                        </span>
                        <span>•</span>
                        <span title="SpO2" className={patient.vitals.spO2 < 92 ? 'text-[#B91C1C] dark:text-red-400 font-bold' : ''}>
                          SpO2 {patient.vitals.spO2}%
                        </span>
                      </div>
                    </td>

                    {/* Clinician Review */}
                    <td className="py-3 px-3">
                      {patient.clinicianReviewStatus === 'Clinician Confirmed' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                          <ShieldCheck className="w-3 h-3" />
                          Confirmed
                        </span>
                      ) : patient.clinicianReviewStatus === 'Clinician Overridden' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-primary bg-surface-muted px-2 py-0.5 rounded border border-border">
                          <ShieldAlert className="w-3 h-3" />
                          Overridden
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                          <Clock className="w-3 h-3" />
                          Pending Review
                        </span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded text-xs font-semibold bg-surface-muted border border-border text-text">
                        {patient.status}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPatientId(patient.id);
                        }}
                        className="min-h-[44px] px-3 text-primary hover:bg-surface-muted rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Timeline</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
