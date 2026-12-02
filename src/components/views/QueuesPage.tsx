import React, { useState } from 'react';
import { 
  ListOrdered, 
  Search, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  PhoneCall, 
  Zap, 
  Check, 
  User, 
  Filter,
  Plus,
  X,
  Play,
  Ban,
  UserCheck,
  Server,
  Database,
  RefreshCw,
  Ambulance
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useC5Data } from '../../context/C5DataContext';
import { AcuityPriority, QueueType } from '../../types';
import { PriorityBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

export const QueuesPage: React.FC = () => {
  const { 
    queues, 
    advanceQueueStage, 
    addQueueItem, 
    updateQueueItemAction, 
    setSelectedPatientId,
    requestConfirmation,
    queueSourceMeta,
    isLoadingQueues,
    refreshQueues
  } = useHospital();
  const { c5Queue, c5AmbulanceRequests, advanceAmbulanceStatus } = useC5Data();
  
  const [activeTab, setActiveTab] = useState<QueueType>('OPD');
  const [filterStage, setFilterStage] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New Token form state
  const [newTokenName, setNewTokenName] = useState('');
  const [newTokenPriority, setNewTokenPriority] = useState<AcuityPriority>(3);
  const [newTokenStation, setNewTokenStation] = useState('Room 3 — Dr. Archana Rao');
  const [newTokenQueueType, setNewTokenQueueType] = useState<QueueType>(activeTab);

  const filteredItems = queues.filter(q => {
    const matchesTab = q.queueType === activeTab;
    const matchesStage = filterStage === 'All' || q.stage === filterStage;
    const matchesSearch = !searchQuery.trim() || 
      q.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.token.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.assignedDoctorOrStation.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesStage && matchesSearch;
  });

  const handleOpenAddModal = () => {
    setNewTokenQueueType(activeTab);
    setNewTokenName('');
    setNewTokenPriority(3);
    setNewTokenStation(
      activeTab === 'OPD' ? 'Room 3 — Dr. Archana Rao' :
      activeTab === 'IPD Admission' ? 'Inpatient Bed Admission Desk' :
      'Diagnostic Phlebotomy Bay 1'
    );
    setIsAddModalOpen(true);
  };

  const handleCreateToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTokenName.trim()) return;
    addQueueItem({
      queueType: newTokenQueueType,
      patientName: newTokenName.trim(),
      priority: newTokenPriority,
      station: newTokenStation,
    });
    setIsAddModalOpen(false);
  };

  const handleCancelToken = (queueId: string, token: string) => {
    requestConfirmation({
      title: `Cancel Queue Token ${token}?`,
      description: `This will mark token ${token} as cancelled and remove the patient from the active waiting roster. This action is recorded in the clinical audit log.`,
      confirmLabel: 'Cancel Token',
      onConfirm: () => updateQueueItemAction(queueId, 'cancel'),
    });
  };

  const tabs: QueueType[] = ['OPD', 'IPD Admission', 'Diagnostic Lab'];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ListOrdered className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-text">Hospital Patient Queues &amp; Service Stage Control</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Real-time token dispatch, L1–L5 priority fast tracking, consultation advancement, and wait estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {/* Tab switchers */}
          <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-xl border border-border text-xs whitespace-nowrap">
            {tabs.map(tab => {
              const count = queues.filter(q => q.queueType === tab && q.status !== 'Completed' && q.status !== 'Cancelled').length;
              const isSelected = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab);
                    setFilterStage('All');
                  }}
                  className={`min-h-[44px] px-3 rounded-lg font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    isSelected
                      ? 'bg-surface text-primary shadow-xs border border-border'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  <span>{tab}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${isSelected ? 'bg-primary/10 text-primary' : 'bg-surface border border-border text-text-muted'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Data Source Badge */}
          <div className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium bg-surface-muted border-border whitespace-nowrap shrink-0">
            {queueSourceMeta.isLive ? (
              <span className="inline-flex items-center gap-1.5 text-accent font-semibold">
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <Server className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Live Backend</span>
                <span className="sm:hidden">Live</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-text font-medium" title={queueSourceMeta.error}>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <Database className="w-3.5 h-3.5 text-primary" />
                <span className="hidden sm:inline">In-Memory Demo</span>
                <span className="sm:hidden">Demo</span>
              </span>
            )}
            <span className="text-border">|</span>
            <span className="text-[11px] text-text-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{queueSourceMeta.timestamp}</span>
            </span>

            <button
              type="button"
              onClick={() => refreshQueues()}
              disabled={isLoadingQueues}
              aria-label="Refresh queues"
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center text-text-muted hover:text-primary rounded transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingQueues ? 'animate-spin text-primary' : ''}`} />
            </button>
          </div>

          {/* Add Queue Token Action */}
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="min-h-[44px] px-4 bg-primary hover:opacity-95 text-primary-contrast rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Token</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>

      {/* Plain-language Error / Offline Notice */}
      {!queueSourceMeta.isLive && queueSourceMeta.error && (
        <PageErrorAlert
          title="Could not reach live queue service — using local demo queue"
          message={queueSourceMeta.error}
          onRetry={() => refreshQueues()}
        />
      )}

      {/* Queue items table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-xs">
        <div className="p-3 border-b border-border bg-surface-muted flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <label htmlFor="queues-stage-filter" className="font-bold text-text">Service Stage:</label>
              <select
                id="queues-stage-filter"
                value={filterStage}
                onChange={(e) => setFilterStage(e.target.value)}
                className="min-h-[44px] bg-surface border border-border rounded-lg px-2.5 text-text font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="All">All Stages</option>
                <option value="Waiting Call">Waiting Call</option>
                <option value="In Consultation">In Consultation</option>
                <option value="Under Investigation">Under Investigation</option>
                <option value="Awaiting Bed">Awaiting Bed</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {/* In-page queue search */}
            <div className="relative">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search queue by patient, token, or station"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patient, token, station..."
                className="min-h-[44px] pl-9 pr-10 bg-surface border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary w-56 sm:w-64"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[44px] min-w-[44px] absolute right-0 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-text-muted hover:text-text"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <span className="text-text-muted text-[11px]">
            Showing {filteredItems.length} tokens in {activeTab}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface-muted text-text-muted font-semibold uppercase tracking-wider text-[10px] border-b border-border">
                <th className="py-3 px-4">Token #</th>
                <th className="py-3 px-3">Patient Name</th>
                <th className="py-3 px-3">Acuity</th>
                <th className="py-3 px-3">Arrival</th>
                <th className="py-3 px-3">Current Stage</th>
                <th className="py-3 px-3">Station / Clinician</th>
                <th className="py-3 px-3">Est. Wait</th>
                <th className="py-3 px-4 text-right">Queue Operations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoadingQueues && filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <RefreshCw className="w-8 h-8 text-primary animate-spin mx-auto mb-2" />
                    <p className="font-semibold text-text text-sm">Loading queue roster...</p>
                    <p className="text-xs text-text-muted">Synchronizing active tokens</p>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={<ListOrdered className="w-5 h-5" />}
                      title="No active tokens in this queue"
                      description="No tokens match the selected service stage or search query."
                      action={
                        (filterStage !== 'All' || searchQuery) ? (
                          <button
                            type="button"
                            onClick={() => { setFilterStage('All'); setSearchQuery(''); }}
                            className="min-h-[44px] px-4 bg-surface-muted hover:bg-background border border-border text-text rounded-lg text-xs font-semibold"
                          >
                            Reset Queue Filters
                          </button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => (
                  <tr key={item.id} className="hover:bg-surface-muted/50 transition-colors">
                    {/* Token */}
                    <td className="py-3 px-4">
                      <span className="font-mono font-black text-text bg-surface-muted px-2.5 py-1 rounded-md text-xs border border-border">
                        {item.token}
                      </span>
                    </td>

                    {/* Patient Name */}
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => setSelectedPatientId(item.patientId)}
                        className="min-h-[44px] font-bold text-text hover:text-primary hover:underline text-left inline-flex items-center"
                      >
                        {item.patientName}
                      </button>
                    </td>

                    {/* Acuity */}
                    <td className="py-3 px-3">
                      <PriorityBadge priority={item.priority} />
                    </td>

                    {/* Arrival */}
                    <td className="py-3 px-3 text-text-muted font-mono text-[11px]">
                      {item.arrivalTime}
                    </td>

                    {/* Current Stage */}
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border border-border ${
                        item.stage === 'In Consultation' ? 'bg-primary/10 text-primary' :
                        item.stage === 'Awaiting Bed' ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200' :
                        item.stage === 'Under Investigation' ? 'bg-surface-muted text-text' :
                        item.stage === 'Completed' ? 'bg-surface-muted text-text-muted line-through' :
                        item.stage === 'Cancelled' ? 'bg-red-50 text-[#B91C1C] dark:bg-red-950/30 dark:text-red-300 line-through' :
                        'bg-surface-muted text-text'
                      }`}>
                        {item.stage}
                      </span>
                    </td>

                    {/* Station */}
                    <td className="py-3 px-3 text-text font-medium">
                      {item.assignedDoctorOrStation}
                    </td>

                    {/* Est. Wait */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 text-text-muted font-semibold">
                        <Clock className="w-3 h-3" />
                        <span>{item.estimatedWaitMins} mins</span>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.stage === 'Waiting Call' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateQueueItemAction(item.id, 'call_next')}
                              className="min-h-[44px] px-3 bg-primary hover:opacity-95 text-primary-contrast rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1"
                              title="Call next patient into station"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              <span>Call Next</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => updateQueueItemAction(item.id, 'in_progress')}
                              className="min-h-[44px] px-3 bg-surface-muted hover:bg-background border border-border text-text rounded-lg text-xs font-semibold flex items-center gap-1"
                              title="Set status directly to in-progress"
                            >
                              <Play className="w-3.5 h-3.5 text-text-muted" />
                              <span>In Progress</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelToken(item.id, item.token)}
                              aria-label={`Cancel token ${item.token}`}
                              className="min-h-[44px] min-w-[44px] bg-surface hover:bg-red-50 dark:hover:bg-red-950/30 text-[#B91C1C] dark:text-red-400 border border-border rounded-lg text-xs font-medium inline-flex items-center justify-center"
                              title="Cancel token (no-show/withdrawn)"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        {item.stage === 'In Consultation' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateQueueItemAction(item.id, 'complete')}
                              className="min-h-[44px] px-3 bg-accent hover:opacity-95 text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1"
                              title="Complete consultation / service"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Complete</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelToken(item.id, item.token)}
                              aria-label={`Cancel token ${item.token}`}
                              className="min-h-[44px] min-w-[44px] bg-surface hover:bg-red-50 dark:hover:bg-red-950/30 text-[#B91C1C] dark:text-red-400 border border-border rounded-lg text-xs font-medium inline-flex items-center justify-center"
                              title="Cancel / void consultation"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        {item.stage === 'Under Investigation' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateQueueItemAction(item.id, 'complete')}
                              className="min-h-[44px] px-3 bg-accent hover:opacity-95 text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Complete</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelToken(item.id, item.token)}
                              aria-label={`Cancel token ${item.token}`}
                              className="min-h-[44px] min-w-[44px] bg-surface hover:bg-red-50 dark:hover:bg-red-950/30 text-[#B91C1C] dark:text-red-400 border border-border rounded-lg text-xs font-medium inline-flex items-center justify-center"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        {item.stage === 'Awaiting Bed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateQueueItemAction(item.id, 'complete')}
                              className="min-h-[44px] px-3 bg-primary hover:opacity-95 text-primary-contrast rounded-lg text-xs font-semibold shadow-xs"
                            >
                              Admit to Ward
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelToken(item.id, item.token)}
                              aria-label={`Cancel token ${item.token}`}
                              className="min-h-[44px] min-w-[44px] bg-surface hover:bg-red-50 dark:hover:bg-red-950/30 text-[#B91C1C] dark:text-red-400 border border-border rounded-lg text-xs font-medium inline-flex items-center justify-center"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        {item.status === 'Completed' && (
                          <span className="text-[11px] text-text-muted font-medium">Completed</span>
                        )}

                        {item.status === 'Cancelled' && (
                          <span className="text-[11px] text-[#B91C1C] dark:text-red-400 font-medium">Cancelled</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* C5 Priority-Sorted Triage Queue & Live Ambulance Dispatch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-surface border border-border rounded-xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-border bg-surface-muted/60 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-text">
                Triage Priority Queue (Sorted by Level, then Waiting Time)
              </h3>
              <p className="text-[11px] text-text-muted">
                Firestore `queue` collection view synchronized with triage saves
              </p>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface border border-border text-text-muted">
              {c5Queue.length} active
            </span>
          </div>
          {c5Queue.length === 0 ? (
            <EmptyState
              title="No priority triage visits in queue"
              description="Confirmed triage assessments appear here sorted by level and arrival time."
              className="py-6"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase tracking-wider text-text-muted bg-surface-muted/40">
                    <th className="py-2 px-3">Token</th>
                    <th className="py-2 px-3">Patient</th>
                    <th className="py-2 px-3">Level</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Since</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {c5Queue.map(q => (
                    <tr key={q.visitId} className="hover:bg-surface-muted/40">
                      <td className="py-2 px-3 font-mono font-bold text-text">{q.token}</td>
                      <td className="py-2 px-3 font-semibold text-text">{q.patientName}</td>
                      <td className="py-2 px-3">
                        <PriorityBadge priority={q.level as 1 | 2 | 3 | 4 | 5} />
                      </td>
                      <td className="py-2 px-3 text-text-muted">{q.department}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-text-muted">
                        {new Date(q.since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-2 px-3 text-text">{q.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-surface border border-border rounded-xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-border bg-surface-muted/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Ambulance className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
              <h3 className="text-xs font-bold text-text">Ambulance Dispatch Queue</h3>
            </div>
            <span className="text-[11px] text-text-muted">{c5AmbulanceRequests.length} request(s)</span>
          </div>
          {c5AmbulanceRequests.length === 0 ? (
            <EmptyState
              title="No active ambulance dispatches"
              description="Emergency ambulance requests will appear here."
              className="py-6"
            />
          ) : (
            <div className="divide-y divide-border">
              {c5AmbulanceRequests.map(req => (
                <div key={req.requestId} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-text truncate">{req.patientName}</div>
                    <div className="text-[11px] text-text-muted">
                      Status: <strong className="text-text">{req.status}</strong> · ETA {req.etaMin} min
                    </div>
                  </div>
                  {req.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => advanceAmbulanceStatus(req.requestId)}
                      className="min-h-[44px] px-3 rounded-lg bg-primary text-primary-contrast text-xs font-semibold hover:opacity-90 shrink-0"
                    >
                      Advance Status
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Token Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-surface rounded-xl shadow-2xl max-w-md w-full border border-border overflow-hidden">
            <div className="p-4 bg-surface-muted border-b border-border text-text flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListOrdered className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-sm">Issue New Queue Token (Synthetic)</h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setIsAddModalOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-text-muted hover:text-text rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateToken} className="p-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="queue-modal-dept" className="block text-text font-semibold mb-1">Queue Department / Stream</label>
                <select
                  id="queue-modal-dept"
                  value={newTokenQueueType}
                  onChange={(e) => {
                    const qType = e.target.value as QueueType;
                    setNewTokenQueueType(qType);
                    setNewTokenStation(
                      qType === 'OPD' ? 'Room 3 — Dr. Archana Rao' :
                      qType === 'IPD Admission' ? 'Inpatient Bed Admission Desk' :
                      'Diagnostic Phlebotomy Bay 1'
                    );
                  }}
                  className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="OPD">OPD (Outpatient Consultations)</option>
                  <option value="IPD Admission">IPD Admission (Bed Handover)</option>
                  <option value="Diagnostic Lab">Diagnostic Lab (Phlebotomy &amp; Sample Intake)</option>
                </select>
              </div>

              <div>
                <label htmlFor="queue-modal-name" className="block text-text font-semibold mb-1">Patient Full Name</label>
                <input
                  id="queue-modal-name"
                  type="text"
                  required
                  placeholder="e.g. Ramesh Chandra"
                  value={newTokenName}
                  onChange={(e) => setNewTokenName(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="queue-modal-priority" className="block text-text font-semibold mb-1">Clinical Acuity Level</label>
                <select
                  id="queue-modal-priority"
                  value={newTokenPriority}
                  onChange={(e) => setNewTokenPriority(Number(e.target.value) as AcuityPriority)}
                  className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value={1}>L1 Resuscitation (Immediate Fast-Track)</option>
                  <option value={2}>L2 Emergent (Urgent Queue under 10 mins)</option>
                  <option value={3}>L3 Urgent (Target under 30 mins)</option>
                  <option value={4}>L4 Less urgent (Standard OPD)</option>
                  <option value={5}>L5 Non-urgent (Routine Review)</option>
                </select>
              </div>

              <div>
                <label htmlFor="queue-modal-station" className="block text-text font-semibold mb-1">Assigned Station / Room</label>
                <input
                  id="queue-modal-station"
                  type="text"
                  required
                  value={newTokenStation}
                  onChange={(e) => setNewTokenStation(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-background border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="bg-surface-muted p-2.5 rounded-lg border border-border text-text-muted text-[11px]">
                Tokens update the waiting display, calculate estimated wait, and log an auditable event.
              </div>

              <div className="pt-2 border-t border-border flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[44px] px-4 text-text-muted hover:bg-surface-muted rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 bg-primary hover:opacity-95 text-primary-contrast rounded-lg font-semibold shadow-xs"
                >
                  Issue Queue Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
