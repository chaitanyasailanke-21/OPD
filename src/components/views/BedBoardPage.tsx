import React, { useState } from 'react';
import { 
  BedDouble, 
  Filter, 
  Wind, 
  Activity, 
  Clock, 
  ShieldAlert, 
  Sparkles, 
  CheckCircle2, 
  RefreshCw, 
  Layers,
  Check,
  AlertCircle,
  Server,
  Database
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { Bed, BedStatus, EquipmentType } from '../../types';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

export const BedBoardPage: React.FC = () => {
  const { 
    beds, 
    updateBedStatus, 
    activeRole,
    bedSourceMeta,
    isLoadingBeds,
    refreshBeds
  } = useHospital();

  const [selectedWard, setSelectedWard] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedCareLevel, setSelectedCareLevel] = useState<string>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('All');

  // Selected bed for status modification modal/popover
  const [editingBed, setEditingBed] = useState<Bed | null>(null);

  const wards = [
    'All',
    'Emergency Bay',
    'Medical ICU',
    'Surgical ICU',
    'Ward A (Medical)',
    'Ward B (Surgical)',
    'Step-Down Unit',
    'Isolation Ward',
  ];

  const filteredBeds = beds.filter(bed => {
    const matchesWard = selectedWard === 'All' || bed.ward === selectedWard;
    const matchesStatus = selectedStatus === 'All' || bed.status === selectedStatus;
    const matchesCare = selectedCareLevel === 'All' || bed.careLevel === selectedCareLevel;
    const matchesEquipment = selectedEquipment === 'All' || bed.equipment.includes(selectedEquipment as EquipmentType);

    return matchesWard && matchesStatus && matchesCare && matchesEquipment;
  });

  const getStatusBadge = (status: BedStatus) => {
    switch (status) {
      case 'Available':
        return 'bg-emerald-50 text-emerald-700 border-emerald-300';
      case 'Occupied':
        return 'bg-slate-100 text-slate-800 border-slate-300';
      case 'Cleaning':
        return 'bg-amber-50 text-amber-800 border-amber-300';
      case 'Reserved':
        return 'bg-indigo-50 text-indigo-700 border-indigo-300';
      case 'Unknown/Stale':
        return 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse';
    }
  };

  const statusOptions: BedStatus[] = ['Available', 'Occupied', 'Cleaning', 'Reserved'];

  const handleApplyStatusChange = (newStatus: BedStatus) => {
    if (!editingBed) return;
    updateBedStatus(editingBed.id, newStatus);
    setEditingBed(null);
  };

  return (
    <div className="space-y-4">
      {/* Header and Summary stats */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-text">Bed Board &amp; Inpatient Ward Telemetry</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Ward telemetry, medical equipment attachment, turnover sanitisation, and allocation controls.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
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
              aria-label="Refresh ward bed telemetry"
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center text-text-muted hover:text-primary rounded transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingBeds ? 'animate-spin text-primary' : ''}`} />
            </button>
          </div>

          {/* Quick status counters */}
          <div className="flex items-center gap-1.5 text-xs flex-wrap">
            <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800">
              {beds.filter(b => b.status === 'Available').length} Available
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-surface-muted text-text font-semibold border border-border">
              {beds.filter(b => b.status === 'Occupied').length} Occupied
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300 font-semibold border border-amber-200 dark:border-amber-800">
              {beds.filter(b => b.status === 'Cleaning').length} Cleaning
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-surface-muted text-primary font-semibold border border-border">
              {beds.filter(b => b.status === 'Reserved').length} Reserved
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-[#B91C1C] dark:text-red-300 font-semibold border border-red-200 dark:border-red-800">
              {beds.filter(b => b.status === 'Unknown/Stale').length} Stale Feed
            </span>
          </div>
        </div>
      </div>

      {/* Plain-language Error / Offline Notice */}
      {!bedSourceMeta.isLive && bedSourceMeta.error && (
        <PageErrorAlert
          title="Could not reach live ward bed telemetry — using local demo beds"
          message={bedSourceMeta.error}
          onRetry={() => refreshBeds()}
        />
      )}

      {/* Ward Tabs */}
      <div className="bg-surface p-2 rounded-xl border border-border shadow-xs overflow-x-auto flex gap-1.5">
        {wards.map(w => {
          const isSelected = selectedWard === w;
          const count = w === 'All' ? beds.length : beds.filter(b => b.ward === w).length;
          return (
            <button
              key={w}
              type="button"
              onClick={() => setSelectedWard(w)}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-primary text-primary-contrast shadow-xs'
                  : 'text-text-muted hover:bg-surface-muted hover:text-text'
              }`}
            >
              <span>{w}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? 'bg-white/20 text-white' : 'bg-surface-muted text-text-muted'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Secondary Filters Bar */}
      <div className="bg-surface p-3 rounded-xl border border-border shadow-xs flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
          <label htmlFor="bedboard-status-filter" className="text-text-muted font-medium">Status:</label>
          <select
            id="bedboard-status-filter"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="min-h-[44px] bg-background border border-border rounded-lg px-2.5 text-text font-medium"
          >
            <option value="All">All Statuses</option>
            <option value="Available">Available Only</option>
            <option value="Occupied">Occupied</option>
            <option value="Cleaning">Cleaning / Sanitisation</option>
            <option value="Reserved">Reserved</option>
            <option value="Unknown/Stale">Stale Telemetry</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="bedboard-care-filter" className="text-text-muted font-medium">Care Level:</label>
          <select
            id="bedboard-care-filter"
            value={selectedCareLevel}
            onChange={(e) => setSelectedCareLevel(e.target.value)}
            className="min-h-[44px] bg-background border border-border rounded-lg px-2.5 text-text font-medium"
          >
            <option value="All">All Care Levels</option>
            <option value="ICU">ICU (Intensive Care)</option>
            <option value="HDU">HDU (High Dependency)</option>
            <option value="General Medical">General Medical</option>
            <option value="Surgical">Surgical</option>
            <option value="Step-Down">Step-Down Unit</option>
            <option value="Isolation">Isolation Negative Pressure</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="bedboard-equip-filter" className="text-text-muted font-medium">Equipment:</label>
          <select
            id="bedboard-equip-filter"
            value={selectedEquipment}
            onChange={(e) => setSelectedEquipment(e.target.value)}
            className="min-h-[44px] bg-background border border-border rounded-lg px-2.5 text-text font-medium"
          >
            <option value="All">Any Equipment</option>
            <option value="Ventilator">Ventilator</option>
            <option value="Telemetry Monitor">Telemetry Monitor</option>
            <option value="Dialysis Machine">Dialysis Machine</option>
            <option value="BiPAP / CPAP">BiPAP / CPAP</option>
            <option value="Negative Pressure">Negative Pressure</option>
            <option value="Infusion Pumps">Infusion Pumps</option>
          </select>
        </div>

        <span className="text-text-muted ml-auto hidden sm:inline">
          Showing {filteredBeds.length} of {beds.length} beds (Select any bed to update status)
        </span>
      </div>

      {/* Bed Tiles Grid */}
      {isLoadingBeds && filteredBeds.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center shadow-xs">
          <RefreshCw className="w-8 h-8 text-primary animate-spin mx-auto mb-2" />
          <p className="font-semibold text-text text-sm">Loading ward bed telemetry...</p>
          <p className="text-xs text-text-muted">Checking ward availability</p>
        </div>
      ) : filteredBeds.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl shadow-xs">
          <EmptyState
            icon={<BedDouble className="w-5 h-5" />}
            title="No ward beds match your filters"
            description="No hospital beds match your current ward, status, care level, or equipment selection."
            action={
              <button
                type="button"
                onClick={() => {
                  setSelectedWard('All');
                  setSelectedStatus('All');
                  setSelectedCareLevel('All');
                  setSelectedEquipment('All');
                }}
                className="min-h-[44px] px-4 bg-surface-muted hover:bg-background border border-border text-text font-semibold rounded-lg text-xs transition-colors"
              >
                Reset All Filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredBeds.map(bed => {
            const isStale = bed.status === 'Unknown/Stale' || bed.staleFeedAlert;
            return (
              <button
                key={bed.id}
                type="button"
                onClick={() => setEditingBed(bed)}
                className={`text-left bg-surface border rounded-xl p-3.5 shadow-xs transition-all hover:shadow-md hover:border-primary group relative ${
                  isStale ? 'border-[#B91C1C] ring-1 ring-red-200 dark:ring-red-900' : 'border-border'
                }`}
              >
                {/* Top row: Code & Status */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <span className="font-mono font-bold text-text text-sm group-hover:text-primary transition-colors">
                      {bed.code}
                    </span>
                    <div className="text-[11px] text-text-muted">{bed.ward}</div>
                  </div>

                  <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${getStatusBadge(bed.status)}`}>
                    {bed.status}
                  </span>
                </div>

                {/* Care Level & Specialty */}
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="font-semibold text-text">{bed.careLevel}</span>
                  <span className="text-text-muted text-[11px] truncate max-w-[130px]">{bed.specialty}</span>
                </div>

                {/* Patient / Progress note */}
                {bed.assignedPatientName && (
                  <div className="bg-surface-muted border border-border rounded p-1.5 text-[11px] text-text font-medium mb-2.5 truncate">
                    {bed.assignedPatientName}
                  </div>
                )}

                {bed.status === 'Cleaning' && (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded p-1.5 text-[11px] text-amber-900 dark:text-amber-200 mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1 font-medium">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Sanitisation underway
                    </span>
                    <span className="font-bold">~{bed.cleaningProgressMinutes || 15}m</span>
                  </div>
                )}

                {isStale && (
                  <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded p-1.5 text-[11px] text-[#B91C1C] dark:text-red-300 mb-2.5 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Stale Telemetry Feed (&gt;1h)</span>
                  </div>
                )}

                {/* Equipment badges */}
                <div className="flex flex-wrap gap-1 mb-2">
                  {bed.equipment.map(eq => (
                    <span key={eq} className="px-1.5 py-0.5 rounded text-[10px] bg-surface-muted border border-border text-text-muted font-medium">
                      {eq}
                    </span>
                  ))}
                </div>

                {/* Footer: updated time and quick edit trigger */}
                <div className="pt-2 border-t border-border flex items-center justify-between text-[10px] text-text-muted">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(bed.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </span>
                  <span className="text-primary font-semibold group-hover:underline">
                    Change Status &rarr;
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Bed Status Quick Edit Modal */}
      {editingBed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-surface rounded-xl shadow-xl max-w-sm w-full p-5 border border-border space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-text text-base">Update Bed Telemetry Status</h3>
                <p className="text-xs text-text-muted">
                  {editingBed.code} • {editingBed.ward} ({editingBed.careLevel})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditingBed(null)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-text-muted hover:text-text text-sm font-bold rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-text block">Select New Operational Status:</label>
              <div className="grid grid-cols-2 gap-2">
                {statusOptions.map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleApplyStatusChange(opt)}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold border text-left transition-colors flex items-center justify-between ${
                      editingBed.status === opt
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:bg-surface-muted text-text'
                    }`}
                  >
                    <span>{opt}</span>
                    {editingBed.status === opt && <Check className="w-3.5 h-3.5 text-primary" />}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-text-muted bg-surface-muted p-2 rounded border border-border">
              Logged to Audit Trail as: <strong className="text-text">{activeRole}</strong>
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingBed(null)}
                className="min-h-[44px] px-4 text-xs text-text-muted hover:bg-surface-muted rounded-lg font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
