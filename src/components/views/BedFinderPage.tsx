import React, { useState } from 'react';
import { 
  Crosshair, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  ArrowRight, 
  BedDouble, 
  Wind, 
  Activity, 
  Building2,
  ExternalLink,
  Check,
  Server,
  Database,
  RefreshCw,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useHospital } from '../../context/HospitalContext';
import { CareLevel, EquipmentType } from '../../types';
import { matchLocalBeds } from '../../services/hospitalLogic';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

interface BedFinderPageProps {
  onNavigateToPartnerTransfers?: (prefill: { careLevel: CareLevel; specialty: string; equipment: EquipmentType[] }) => void;
}

export const BedFinderPage: React.FC<BedFinderPageProps> = ({ onNavigateToPartnerTransfers }) => {
  const navigate = useNavigate();
  const _navigateToPartners = onNavigateToPartnerTransfers ??
    ((prefill: { careLevel: CareLevel; specialty: string; equipment: EquipmentType[] }) =>
      navigate('/staff/partner-hospitals', { state: { prefillCriteria: prefill } }));
  const { beds, reserveBed, bedSourceMeta, isLoadingBeds, refreshBeds } = useHospital();

  const [careLevel, setCareLevel] = useState<CareLevel>('ICU');
  const [specialty, setSpecialty] = useState<string>('Cardiology');
  const [mustBeAvailableNow, setMustBeAvailableNow] = useState<boolean>(true);
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentType[]>(['Ventilator', 'Telemetry Monitor']);
  const [reservedBedId, setReservedBedId] = useState<string | null>(null);
  const [patientNameInput, setPatientNameInput] = useState<string>('Emergency Inflow (STEMI)');

  const allEquipment: EquipmentType[] = [
    'Ventilator',
    'Telemetry Monitor',
    'Dialysis Machine',
    'BiPAP / CPAP',
    'Infusion Pumps',
    'Negative Pressure',
    'Defibrillator',
    'Oxygen Concentrator',
  ];

  const toggleEquipment = (eq: EquipmentType) => {
    setSelectedEquipment(prev => 
      prev.includes(eq) ? prev.filter(e => e !== eq) : [...prev, eq]
    );
  };

  const matchedCandidates = matchLocalBeds(beds, {
    careLevel,
    specialty,
    requiredEquipment: selectedEquipment,
    mustBeAvailableNow,
  });

  const handleReserve = (bedId: string) => {
    reserveBed(bedId, patientNameInput);
    setReservedBedId(bedId);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-text">Intelligent Local Bed Finder &amp; Match Engine</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Bed allocation matching care level intensity, medical equipment attachments, and specialty isolation requirements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {/* Data Source Badge */}
          <div className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium bg-surface-muted border-border">
            {bedSourceMeta.isLive ? (
              <span className="inline-flex items-center gap-1.5 text-accent font-semibold">
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <Server className="w-3.5 h-3.5" />
                <span>Live Backend</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-text font-medium" title={bedSourceMeta.error}>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <Database className="w-3.5 h-3.5 text-primary" />
                <span>In-Memory Demo</span>
              </span>
            )}
            <span className="text-border">|</span>
            <span className="text-[11px] text-text-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{bedSourceMeta.timestamp}</span>
            </span>

            <button
              type="button"
              onClick={() => refreshBeds()}
              disabled={isLoadingBeds}
              aria-label="Refresh bed candidates"
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center text-text-muted hover:text-primary rounded transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingBeds ? 'animate-spin text-primary' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => _navigateToPartners({ careLevel, specialty, equipment: selectedEquipment })}
            className="min-h-[44px] flex items-center gap-1.5 px-4 bg-primary hover:opacity-95 text-primary-contrast rounded-lg text-xs font-semibold shadow-xs transition-opacity"
          >
            <Building2 className="w-4 h-4" />
            <span>Check Partner Hospital Network</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Plain-language Error / Offline Notice */}
      {!bedSourceMeta.isLive && bedSourceMeta.error && (
        <PageErrorAlert
          title="Could not reach live bed inventory — matching against local demo beds"
          message={bedSourceMeta.error}
          onRetry={() => refreshBeds()}
        />
      )}

      {/* Safety Notice regarding Stale / Unknown Beds */}
      <div className="bg-surface-muted border border-border rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-text">
        <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
        <span>
          <strong>Clinical Match Safety Guardrail:</strong> Ward beds with unverified telemetry or labeled <em>Unknown/Stale</em> (&gt;60m sensor gap) are <strong>excluded</strong> from confirmed local matches to prevent false availability assurances.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Criteria Selector (4 Cols) */}
        <div className="lg:col-span-4 bg-surface p-4 rounded-xl border border-border shadow-xs space-y-4 text-xs">
          <h3 className="font-bold text-text pb-2 border-b border-border text-sm">
            Clinical Placement Criteria
          </h3>

          {/* Care Level */}
          <div>
            <label htmlFor="bf-care-level" className="block text-text font-semibold mb-1">Required Care Level:</label>
            <select
              id="bf-care-level"
              value={careLevel}
              onChange={(e) => setCareLevel(e.target.value as CareLevel)}
              className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="ICU">ICU (Intensive Care Unit)</option>
              <option value="HDU">HDU (High Dependency Unit)</option>
              <option value="General Medical">General Medical Inpatient</option>
              <option value="Surgical">Surgical Post-Op</option>
              <option value="Step-Down">Step-Down Rehabilitation</option>
              <option value="Isolation">Isolation (Negative Pressure)</option>
            </select>
          </div>

          {/* Specialty */}
          <div>
            <label htmlFor="bf-specialty" className="block text-text font-semibold mb-1">Clinical Specialty Focus:</label>
            <select
              id="bf-specialty"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="Cardiology">Cardiology / STEMI</option>
              <option value="Resuscitation">Emergency Resuscitation</option>
              <option value="Pulmonology">Pulmonology / ARDS</option>
              <option value="Trauma">Trauma &amp; Orthopedics</option>
              <option value="Nephrology">Nephrology Critical</option>
              <option value="General">General Internal Medicine</option>
            </select>
          </div>

          {/* Required Equipment Multi-Select */}
          <div>
            <span className="block text-text font-semibold mb-1.5">
              Required Medical Equipment &amp; Infrastructure:
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {allEquipment.map(eq => {
                const isSelected = selectedEquipment.includes(eq);
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => toggleEquipment(eq)}
                    className={`min-h-[44px] px-3 rounded-lg text-left font-medium border flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'bg-primary/10 text-primary border-primary font-bold'
                        : 'bg-surface-muted text-text-muted border-border hover:text-text'
                    }`}
                  >
                    <span>{eq}</span>
                    {isSelected ? <Check className="w-4 h-4 text-primary" /> : <span className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Availability checkbox */}
          <label
            htmlFor="availNow"
            className="min-h-[44px] pt-2 border-t border-border flex items-center gap-2.5 text-text font-medium cursor-pointer"
          >
            <input
              type="checkbox"
              id="availNow"
              checked={mustBeAvailableNow}
              onChange={(e) => setMustBeAvailableNow(e.target.checked)}
              className="w-4 h-4 rounded accent-primary"
            />
            <span>Filter to beds available right now</span>
          </label>

          {/* Patient name for reservation */}
          <div className="pt-1">
            <label htmlFor="bf-patient-tag" className="block text-text font-semibold mb-1">Reservation Tag / Patient:</label>
            <input
              id="bf-patient-tag"
              type="text"
              value={patientNameInput}
              onChange={(e) => setPatientNameInput(e.target.value)}
              className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text"
            />
          </div>
        </div>

        {/* Right: Matched Beds List with Explainability (8 Cols) */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between text-xs px-1">
            <span className="font-bold text-text">
              Matched Local Bed Candidates ({matchedCandidates.length} found)
            </span>
            <span className="text-text-muted">Ranked by capability &amp; proximity score</span>
          </div>

          {matchedCandidates.length === 0 ? (
            <div className="bg-surface rounded-xl border border-border shadow-xs">
              <EmptyState
                icon={<AlertCircle className="w-5 h-5" />}
                title="No matching local beds available immediately"
                description={`All local ${careLevel} beds with the requested equipment are currently occupied or in cleaning turnover.`}
                action={
                  <button
                    type="button"
                    onClick={() => _navigateToPartners({ careLevel, specialty, equipment: selectedEquipment })}
                    className="min-h-[44px] px-4 bg-primary hover:opacity-95 text-primary-contrast text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Search Regional Partner Hospitals</span>
                  </button>
                }
              />
            </div>
          ) : (
            matchedCandidates.map((candidate) => {
              const bed = candidate.bed;
              const isReserved = reservedBedId === bed.id || bed.status === 'Reserved';

              return (
                <div
                  key={bed.id}
                  className={`bg-surface border rounded-xl p-4 shadow-xs transition-all ${
                    candidate.isPerfectMatch ? 'border-primary ring-1 ring-primary/20' : 'border-border'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-text text-sm">{bed.code}</span>
                        <span className="text-xs font-semibold text-text-muted">({bed.ward})</span>
                        {candidate.isPerfectMatch && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            Optimal Match
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-muted mt-0.5">
                        {bed.careLevel} • Specialty: <strong className="text-text">{bed.specialty}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start">
                      <span className={`px-2.5 py-1 rounded text-xs font-bold border border-border ${
                        bed.status === 'Available' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300' :
                        bed.status === 'Cleaning' ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200' :
                        'bg-surface-muted text-text'
                      }`}>
                        {bed.status}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleReserve(bed.id)}
                        disabled={isReserved || bed.status !== 'Available'}
                        className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold shadow-xs transition-opacity ${
                          isReserved
                            ? 'bg-surface-muted text-text-muted border border-border cursor-not-allowed'
                            : 'bg-primary hover:opacity-95 text-primary-contrast'
                        }`}
                      >
                        {isReserved ? 'Bed Reserved' : 'Reserve Bed Now'}
                      </button>
                    </div>
                  </div>

                  {/* Explainable Match Reasons */}
                  <div className="bg-surface-muted border border-border rounded-lg p-2.5 text-xs space-y-1 mb-2.5">
                    <span className="font-semibold text-text text-[11px] block">Match Rationale &amp; Capabilities:</span>
                    <ul className="space-y-0.5">
                      {candidate.matchReasons.map((reason, rIdx) => (
                        <li key={rIdx} className="text-text-muted flex items-center gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-accent shrink-0" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Attached Equipment */}
                  <div className="flex flex-wrap gap-1 text-[11px]">
                    <span className="text-text-muted font-medium mr-1">Attached Equipment:</span>
                    {bed.equipment.map(eq => (
                      <span key={eq} className="px-1.5 py-0.5 rounded bg-surface-muted border border-border text-text">
                        {eq}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
