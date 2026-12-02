import React, { useState } from 'react';
import {
  Ambulance,
  CheckCircle2,
  ShieldAlert,
  Building2,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { TransferStatus } from '../../types';
import { EmptyState } from '../ui/EmptyState';

export const TransfersPage: React.FC = () => {
  const { transfers, updateTransferStatus, activeRole, setSelectedPatientId } = useHospital();
  const [filterStatus, setFilterStatus] = useState<string>('All');

  const filteredTransfers = transfers.filter(t =>
    filterStatus === 'All' || t.status === filterStatus
  );

  const getStatusBadge = (status: TransferStatus) => {
    switch (status) {
      case 'Pending Review':
        return 'bg-amber-100 text-amber-900 border-amber-300 font-bold dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800';
      case 'Accepted':
        return 'bg-emerald-100 text-emerald-900 border-emerald-300 font-bold dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800';
      case 'In-Transit':
        return 'bg-sky-100 text-[#12263F] border-sky-300 font-bold dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800';
      case 'Completed':
        return 'bg-surface-muted text-text border-border';
      case 'Declined':
      case 'Cancelled':
        return 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800';
      default:
        return 'bg-surface-muted text-text border-border';
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Ambulance className="w-5 h-5 text-accent" />
            <h2 className="text-base font-bold text-text">Inter-Hospital Patient Transfer Coordination</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Cross-facility clinical transfers, critical care transport (ALS/CCT) dispatch, and receiving medical authorizations.
          </p>
        </div>

        {/* Filter status */}
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="transfer-status-filter" className="text-text-muted font-medium">Filter Status:</label>
          <select
            id="transfer-status-filter"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="min-h-[44px] bg-surface-muted border border-border rounded-lg px-3 py-2 text-text font-semibold"
          >
            <option value="All">All Transfers ({transfers.length})</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Accepted">Accepted</option>
            <option value="In-Transit">In-Transit</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </div>

      {/* Safety Notice */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-amber-950 dark:text-amber-100">
        <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
        <span>
          <strong>Transfer Safety Gate:</strong> Transfers remain tentative until an authorized clinician or facility administrator confirms receiving hospital acceptance and bed reservation.
        </span>
      </div>

      {/* Transfer List */}
      <div className="space-y-3">
        {filteredTransfers.length === 0 ? (
          <div className="bg-surface rounded-xl border border-border p-4">
            <EmptyState
              icon={<Ambulance className="w-8 h-8" />}
              title="No transfer requests in this category"
              description="Try changing the status filter or initiate a transfer from the Partner Hospitals network."
              action={
                filterStatus !== 'All' ? (
                  <button
                    type="button"
                    onClick={() => setFilterStatus('All')}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
                  >
                    Show all transfers
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          filteredTransfers.map(trf => (
            <div
              key={trf.id}
              className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 transition-colors hover:border-primary/50"
            >
              {/* Header row */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-text text-sm">{trf.referenceNo}</span>
                    <span className={`px-2 py-0.5 rounded text-xs border ${getStatusBadge(trf.status)}`}>
                      {trf.status}
                    </span>
                    <span className="text-xs font-bold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800">
                      {trf.urgency}
                    </span>
                  </div>

                  <div className="text-xs text-text-muted mt-1 flex flex-wrap items-center gap-2">
                    <span>Patient:</span>
                    <button
                      type="button"
                      onClick={() => setSelectedPatientId(trf.patientId)}
                      className="min-h-[44px] inline-flex items-center font-bold text-primary hover:underline cursor-pointer"
                    >
                      {trf.patientName} ({trf.age}y)
                    </button>
                    <span>• Origin: <strong className="text-text">{trf.originWard}</strong></span>
                  </div>
                </div>

                <div className="text-left sm:text-right text-xs text-text-muted">
                  <span>Created: <strong className="text-text">{trf.createdAt}</strong></span>
                  <div className="text-xs">Updated: {trf.updatedAt}</div>
                </div>
              </div>

              {/* Transfer Target & Mode */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-surface-muted p-3 rounded-lg border border-border text-xs">
                <div>
                  <span className="text-xs uppercase font-bold text-text-muted block">Receiving Facility</span>
                  <span className="font-bold text-text flex items-center gap-1.5 mt-0.5">
                    <Building2 className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>{trf.targetHospitalName}</span>
                  </span>
                </div>

                <div>
                  <span className="text-xs uppercase font-bold text-text-muted block">Transport Mode &amp; Level</span>
                  <span className="font-semibold text-text flex items-center gap-1.5 mt-0.5">
                    <Ambulance className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>{trf.transportMode}</span>
                  </span>
                </div>

                <div>
                  <span className="text-xs uppercase font-bold text-text-muted block">Target Care Level</span>
                  <span className="font-semibold text-accent mt-0.5 inline-block">
                    {trf.requiredCareLevel}
                  </span>
                </div>
              </div>

              {/* Clinical Indication */}
              <div className="text-xs text-text-muted">
                <span className="font-semibold text-text">Clinical Indication: </span>
                <span>{trf.clinicalIndication}</span>
              </div>

              {/* Authorized by footer and action buttons */}
              <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-text-muted">
                  Medical Direction: <strong className="text-text">{trf.authorizedBy || 'Pending Medical Officer Authorization'}</strong>
                </div>

                {/* Status action transitions */}
                <div className="flex flex-wrap items-center gap-2">
                  {trf.status === 'Pending Review' && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateTransferStatus(trf.id, 'Accepted')}
                        className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        Authorize &amp; Accept (as {activeRole})
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTransferStatus(trf.id, 'Declined')}
                        className="min-h-[44px] px-3.5 py-2 bg-surface border border-border text-text hover:bg-surface-muted rounded-lg font-semibold transition-colors cursor-pointer"
                      >
                        Decline
                      </button>
                    </>
                  )}

                  {trf.status === 'Accepted' && (
                    <button
                      type="button"
                      onClick={() => updateTransferStatus(trf.id, 'In-Transit')}
                      className="min-h-[44px] px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Ambulance className="w-4 h-4" />
                      <span>Dispatch Ambulance (Start Transit)</span>
                    </button>
                  )}

                  {trf.status === 'In-Transit' && (
                    <button
                      type="button"
                      onClick={() => updateTransferStatus(trf.id, 'Completed')}
                      className="min-h-[44px] px-3.5 py-2 bg-accent hover:opacity-90 text-white rounded-lg font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm Arrival &amp; Handover</span>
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

