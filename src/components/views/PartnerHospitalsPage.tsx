import React, { useState } from 'react';
import { 
  Building2, 
  MapPin, 
  Clock, 
  BedDouble, 
  ShieldCheck, 
  AlertTriangle, 
  Ambulance, 
  Phone, 
  Activity, 
  Sparkles,
  ArrowRight,
  Send
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useHospital } from '../../context/HospitalContext';
import { CareLevel, EquipmentType, PartnerHospital, TransportMode } from '../../types';
import { EmptyState } from '../ui/EmptyState';

interface PartnerHospitalsPageProps {
  onNavigateToTransfers?: () => void;
  prefillCriteria?: { careLevel: CareLevel; specialty: string; equipment: EquipmentType[] } | null;
}

export const PartnerHospitalsPage: React.FC<PartnerHospitalsPageProps> = ({ 
  onNavigateToTransfers, 
  prefillCriteria: prefillProp 
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const locationPrefill = (location.state as { prefillCriteria?: { careLevel: CareLevel; specialty: string; equipment: EquipmentType[] } } | null)?.prefillCriteria ?? null;
  const prefillCriteria = prefillProp ?? locationPrefill;
  const _navigateToTransfers = onNavigateToTransfers ?? (() => navigate('/staff/transfers'));
  const { partnerHospitals, createTransferRequest, patients } = useHospital();

  const [selectedHospitalForTransfer, setSelectedHospitalForTransfer] = useState<PartnerHospital | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(patients[0]?.id || '');
  const [careLevel, setCareLevel] = useState<CareLevel>(prefillCriteria?.careLevel || 'ICU');
  const [urgency, setUrgency] = useState<'Immediate' | 'Urgent' | 'Planned within 24h'>('Urgent');
  const [transportMode, setTransportMode] = useState<TransportMode>('Advanced Life Support (ALS)');
  const [clinicalIndication, setClinicalIndication] = useState<string>(
    prefillCriteria 
      ? `Local capacity saturated for ${prefillCriteria.careLevel} (${prefillCriteria.specialty}); transferring for specialized tertiary care.`
      : 'Local ICU capacity saturation; requiring specialized cardiology/cath backup.'
  );
  const [transferSubmittedSuccess, setTransferSubmittedSuccess] = useState(false);

  const handleInitiateTransfer = (hospital: PartnerHospital) => {
    setSelectedHospitalForTransfer(hospital);
    setTransferSubmittedSuccess(false);
  };

  const handleConfirmTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHospitalForTransfer) return;

    const targetPatient = patients.find(p => p.id === selectedPatientId) || patients[0];

    createTransferRequest({
      patientId: targetPatient.id,
      patientName: targetPatient.name,
      age: targetPatient.age,
      originWard: 'Emergency Resuscitation Unit',
      targetHospitalId: selectedHospitalForTransfer.id,
      targetHospitalName: selectedHospitalForTransfer.name,
      requiredCareLevel: careLevel,
      requiredEquipment: selectedHospitalForTransfer.capabilities,
      clinicalIndication,
      urgency,
      transportMode,
    });

    setTransferSubmittedSuccess(true);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-text">Regional Partner Hospital Network &amp; Capacity Grid</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Inter-hospital bed capacity, telemetry freshness, capabilities matrix, and coordinated transfer conduits.
          </p>
        </div>

        <button
          type="button"
          onClick={_navigateToTransfers}
          className="min-h-[44px] flex items-center gap-1.5 px-4 bg-primary hover:opacity-95 text-primary-contrast rounded-lg text-xs font-semibold shadow-xs transition-opacity self-start md:self-auto"
        >
          <Ambulance className="w-4 h-4" />
          <span>Active Transfers Log</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Synthetic Distance Notice */}
      <div className="bg-surface-muted border border-border rounded-xl p-3 flex items-center gap-2.5 text-xs text-text">
        <Sparkles className="w-4 h-4 text-accent shrink-0" />
        <span>
          <strong>Synthetic Protocol Notice:</strong> Distance, transit durations, and bed capacity feeds represent simulated regional network nodes for testing surge coordination and inter-facility transfers.
        </span>
      </div>

      {/* Bed Finder Criteria Banner (Carried Context) */}
      {prefillCriteria && (
        <div className="bg-primary/10 border border-primary/30 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-text shadow-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary shrink-0" />
            <div>
              <span className="font-bold">Carrying Bed Finder Criteria: </span>
              <span>
                Care Level: <strong>{prefillCriteria.careLevel}</strong> • Specialty: <strong>{prefillCriteria.specialty}</strong> • Equipment: <strong>{prefillCriteria.equipment.join(', ') || 'Standard Monitoring'}</strong>
              </span>
            </div>
          </div>
          <span className="text-[10px] bg-surface text-primary border border-border font-bold px-2 py-0.5 rounded-full shrink-0">
            Transferred from Bed Finder
          </span>
        </div>
      )}

      {/* Partner Hospital Cards */}
      {partnerHospitals.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl shadow-xs">
          <EmptyState
            icon={<Building2 className="w-5 h-5" />}
            title="No partner hospitals configured"
            description="Regional network hospitals accepting transfers will appear here once configured."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {partnerHospitals.map(hospital => {
            const isStale = hospital.dataFreshnessMins > 30;

            const matchesSpecialty = prefillCriteria
              ? hospital.specialties.some(s => s.toLowerCase().includes(prefillCriteria.specialty.toLowerCase()))
              : false;
            const matchingEquipmentCount = prefillCriteria
              ? prefillCriteria.equipment.filter(eq => hospital.capabilities.includes(eq)).length
              : 0;
            const isOptimalPartnerMatch = prefillCriteria && matchesSpecialty && (prefillCriteria.equipment.length === 0 || matchingEquipmentCount > 0);

            return (
              <div
                key={hospital.id}
                className={`bg-surface border rounded-xl p-4 shadow-xs flex flex-col justify-between transition-all hover:border-primary ${
                  isOptimalPartnerMatch ? 'border-primary ring-1 ring-primary/30' :
                  !hospital.acceptingTransfers ? 'border-border opacity-90' : 'border-border'
                }`}
              >
                <div>
                  {/* Header: Name, Location, Status */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-text text-sm">{hospital.name}</h3>
                        {isOptimalPartnerMatch && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">
                            Target Match
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-text-muted flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>{hospital.location}</span>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      hospital.acceptingTransfers
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-red-100 text-[#B91C1C] dark:bg-red-950/40 dark:text-red-300'
                    }`}>
                      {hospital.acceptingTransfers ? 'Accepting' : 'Diversion'}
                    </span>
                  </div>

                  {/* Distance & Travel time */}
                  <div className="bg-surface-muted p-2 rounded-lg border border-border mb-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-text">
                      <Ambulance className="w-3.5 h-3.5 text-accent" />
                      <span>{hospital.distanceKm} km (~{hospital.estimatedTravelMins} mins)</span>
                    </div>
                    <span className="text-[10px] bg-surface border border-border px-1.5 py-0.5 rounded font-mono text-text-muted">
                      [SYNTHETIC]
                    </span>
                  </div>

                  {/* Capacity Gauges */}
                  <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
                    <div className="bg-surface-muted border border-border p-2 rounded-lg">
                      <span className="text-text-muted text-[10px] block font-semibold uppercase">Total Available</span>
                      <span className="text-base font-black text-text">{hospital.availableBeds}</span>
                      <span className="text-text-muted text-[10px] font-normal"> / {hospital.totalBeds} beds</span>
                    </div>

                    <div className="bg-surface-muted border border-border p-2 rounded-lg">
                      <span className="text-text-muted text-[10px] block font-semibold uppercase">ICU Available</span>
                      <span className={`text-base font-black ${hospital.icuAvailable <= 2 ? 'text-[#C2410C] dark:text-amber-400' : 'text-accent'}`}>
                        {hospital.icuAvailable}
                      </span>
                      <span className="text-text-muted text-[10px] font-normal"> / {hospital.icuTotal} beds</span>
                    </div>
                  </div>

                  {/* Specialties & Capabilities */}
                  <div className="space-y-1.5 mb-3 text-xs">
                    <span className="text-[11px] font-bold text-text block">Top Specialties:</span>
                    <div className="flex flex-wrap gap-1">
                      {hospital.specialties.map(spec => (
                        <span key={spec} className="px-1.5 py-0.5 rounded text-[10px] bg-surface-muted border border-border text-text-muted font-medium">
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Data freshness */}
                  <div className="flex items-center justify-between text-[11px] mb-3 text-text-muted">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Feed Sync:</span>
                      <strong className={isStale ? 'text-[#B91C1C] dark:text-red-400' : 'text-text'}>
                        {hospital.dataFreshnessMins}m ago
                      </strong>
                    </span>
                    {isStale && (
                      <span className="text-[10px] text-[#B91C1C] dark:text-red-300 font-semibold bg-red-50 dark:bg-red-950/30 px-1.5 py-0.5 rounded">
                        Stale Feed
                      </span>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                  <a
                    href={`tel:${hospital.contactEmergency}`}
                    className="min-h-[44px] px-3 rounded-lg border border-border text-text hover:bg-surface-muted text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-primary" />
                    <span className="hidden sm:inline">Emergency Desk</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleInitiateTransfer(hospital)}
                    disabled={!hospital.acceptingTransfers}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold shadow-xs transition-opacity flex items-center gap-1.5 ${
                      !hospital.acceptingTransfers
                        ? 'bg-surface-muted text-text-muted border border-border cursor-not-allowed'
                        : 'bg-primary hover:opacity-95 text-primary-contrast'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Request Transfer</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Transfer Initiation Modal */}
      {selectedHospitalForTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-surface rounded-xl shadow-xl max-w-lg w-full p-5 border border-border space-y-4">
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-bold text-text text-base">
                  Initiate Inter-Hospital Transfer Request
                </h3>
                <p className="text-xs text-text-muted">
                  Target: <strong className="text-primary">{selectedHospitalForTransfer.name}</strong> ({selectedHospitalForTransfer.distanceKm} km)
                </p>
              </div>
              <button
                type="button"
                aria-label="Close transfer modal"
                onClick={() => setSelectedHospitalForTransfer(null)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-text-muted hover:text-text font-bold rounded-lg"
              >
                ✕
              </button>
            </div>

            {transferSubmittedSuccess ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 text-center space-y-2 text-xs text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="w-8 h-8 text-accent mx-auto" />
                <h4 className="font-bold text-sm">Transfer Request Dispatched to Receiving Hospital</h4>
                <p>
                  Synthetic protocol dispatched. Status set to &ldquo;Pending Review&rdquo; awaiting qualified clinician review.
                </p>
                <div className="pt-2 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedHospitalForTransfer(null);
                      _navigateToTransfers();
                    }}
                    className="min-h-[44px] px-4 bg-accent text-white rounded-lg font-semibold hover:opacity-95"
                  >
                    View in Transfers Page
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedHospitalForTransfer(null)}
                    className="min-h-[44px] px-4 bg-surface text-text border border-border rounded-lg font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmTransferSubmit} className="space-y-3 text-xs">
                {/* Select Patient */}
                <div>
                  <label htmlFor="partner-transfer-patient" className="block text-text font-semibold mb-1">Select Patient to Transfer:</label>
                  <select
                    id="partner-transfer-patient"
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text font-medium"
                  >
                    {patients.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.mrn}) — {p.department} (L{p.acuityPriority})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="partner-transfer-care" className="block text-text font-semibold mb-1">Required Care Level:</label>
                    <select
                      id="partner-transfer-care"
                      value={careLevel}
                      onChange={(e) => setCareLevel(e.target.value as CareLevel)}
                      className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text"
                    >
                      <option value="ICU">ICU (Intensive Care)</option>
                      <option value="HDU">HDU (High Dependency)</option>
                      <option value="General Medical">General Medical</option>
                      <option value="Surgical">Surgical Specialty</option>
                      <option value="Isolation">Isolation</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="partner-transfer-urgency" className="block text-text font-semibold mb-1">Transfer Urgency:</label>
                    <select
                      id="partner-transfer-urgency"
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value as any)}
                      className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text"
                    >
                      <option value="Immediate">Immediate / Emergent</option>
                      <option value="Urgent">Urgent (&lt; 2h)</option>
                      <option value="Planned within 24h">Planned within 24h</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-transfer-mode" className="block text-text font-semibold mb-1">Transport Vehicle Mode:</label>
                  <select
                    id="partner-transfer-mode"
                    value={transportMode}
                    onChange={(e) => setTransportMode(e.target.value as TransportMode)}
                    className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text"
                  >
                    <option value="Advanced Life Support (ALS)">Advanced Life Support (ALS)</option>
                    <option value="Critical Care Transport (CCT)">Critical Care Transport (CCT with Physician)</option>
                    <option value="Basic Life Support (BLS)">Basic Life Support (BLS)</option>
                    <option value="Standard Medical Van">Standard Medical Van</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="partner-transfer-indication" className="block text-text font-semibold mb-1">Clinical Indication &amp; Summary:</label>
                  <textarea
                    id="partner-transfer-indication"
                    rows={2}
                    value={clinicalIndication}
                    onChange={(e) => setClinicalIndication(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text"
                  />
                </div>

                <div className="bg-surface-muted p-2.5 rounded-lg border border-border text-[11px] text-text-muted">
                  <strong>Protocol Note:</strong> Do not treat a transfer as confirmed until an authorized clinician approves it.
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedHospitalForTransfer(null)}
                    className="min-h-[44px] px-4 text-text-muted hover:bg-surface-muted rounded-lg font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 bg-primary hover:opacity-95 text-primary-contrast rounded-lg font-semibold shadow-xs"
                  >
                    Submit Transfer Request
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
