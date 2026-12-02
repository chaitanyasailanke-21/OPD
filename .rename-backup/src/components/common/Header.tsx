import React, { useState } from 'react';
import { 
  Search, 
  Bell, 
  Building2, 
  UserCheck, 
  Radio, 
  RotateCcw, 
  Flame, 
  Tv, 
  AlertTriangle,
  X,
  ExternalLink,
  PhoneCall
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { AIMS_OFFICIAL_INFO } from '../../data/hospitalInfo';

interface HeaderProps {
  onOpenWaitingDisplay: () => void;
  onNavigateTab: (tabId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenWaitingDisplay, onNavigateTab }) => {
  const { 
    activeRole, 
    selectedHospitalName, 
    setSelectedHospitalName,
    isLiveFeedOnline, 
    setIsLiveFeedOnline, 
    globalSearch, 
    setGlobalSearch,
    alerts,
    surgeActive,
    triggerSurgeScenario,
    resetToBaseline,
    patients,
    beds,
    queues,
    setSelectedPatientId,
    isLoadingTelemetry,
    refreshTelemetry,
    setMobileSidebarOpen,
    requestConfirmation
  } = useHospital();

  const [showNotifications, setShowNotifications] = useState(false);
  const activeAlerts = alerts.filter(a => !a.resolved);
  const criticalCount = activeAlerts.filter(a => a.severity === 'Critical').length;

  const handleTriggerSurgeWithConfirm = () => {
    requestConfirmation({
      title: 'Simulate Emergency Casualty Surge Protocol?',
      description: 'This will inject 8 high-acuity polytrauma arrivals, saturate local ICU beds, and trigger automated regional partner diversion alerts.',
      confirmLabel: 'Engage Casualty Surge',
      onConfirm: triggerSurgeScenario,
    });
  };

  // Search auto-complete across Patients, Beds, and Queue Tokens
  const query = globalSearch.trim().toLowerCase();
  const searchMatchedPatients = query.length > 1 
    ? patients.filter(p => 
        p.name.toLowerCase().includes(query) || 
        p.mrn.toLowerCase().includes(query) ||
        p.department.toLowerCase().includes(query)
      ).slice(0, 3)
    : [];

  const searchMatchedBeds = query.length > 1
    ? beds.filter(b => 
        b.code.toLowerCase().includes(query) || 
        b.ward.toLowerCase().includes(query) ||
        b.specialty.toLowerCase().includes(query)
      ).slice(0, 2)
    : [];

  const searchMatchedTokens = query.length > 1
    ? queues.filter(q => 
        q.token.toLowerCase().includes(query) || 
        q.patientName.toLowerCase().includes(query)
      ).slice(0, 2)
    : [];

  const hasMatches = searchMatchedPatients.length > 0 || searchMatchedBeds.length > 0 || searchMatchedTokens.length > 0;

  return (
    <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-xs">
      <div className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Mobile hamburger & Global search */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
          <button
            onClick={() => setMobileSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="Open navigation sidebar"
          >
            <span className="sr-only">Toggle navigation</span>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search patients, MRN, beds, tokens or staff..."
              className="w-full pl-9 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs md:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all focus-visible:ring-2 focus-visible:ring-teal-500"
            />
            {globalSearch && (
              <button 
                onClick={() => setGlobalSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-teal-500 rounded p-0.5"
                aria-label="Clear search input"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Quick multi-entity search match popover */}
            {hasMatches && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-xl py-1.5 z-40 text-xs divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {/* Patients Matches */}
                {searchMatchedPatients.length > 0 && (
                  <div>
                    <div className="px-3 py-1 font-semibold text-slate-500 bg-slate-50 flex justify-between text-[11px]">
                      <span>Patients</span>
                      <span className="text-[10px] text-teal-600 font-normal">Opens Patient Drawer</span>
                    </div>
                    {searchMatchedPatients.map(p => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedPatientId(p.id);
                          onNavigateTab('patients');
                          setGlobalSearch('');
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between focus-visible:ring-2 focus-visible:ring-teal-500"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{p.name}</span>
                          <span className="text-slate-500 ml-2">({p.mrn})</span>
                        </div>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                          {p.department} • P{p.acuityPriority}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Bed Matches */}
                {searchMatchedBeds.length > 0 && (
                  <div>
                    <div className="px-3 py-1 font-semibold text-slate-500 bg-slate-50 flex justify-between text-[11px]">
                      <span>Beds</span>
                      <span className="text-[10px] text-teal-600 font-normal">Jumps to Bed Board</span>
                    </div>
                    {searchMatchedBeds.map(b => (
                      <button
                        key={b.id}
                        onClick={() => {
                          onNavigateTab('bed-board');
                          setGlobalSearch('');
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between focus-visible:ring-2 focus-visible:ring-teal-500"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-900">{b.code}</span>
                          <span className="text-slate-500 ml-2">({b.ward})</span>
                        </div>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          b.status === 'Available' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {b.status} • {b.careLevel}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Token Matches */}
                {searchMatchedTokens.length > 0 && (
                  <div>
                    <div className="px-3 py-1 font-semibold text-slate-500 bg-slate-50 flex justify-between text-[11px]">
                      <span>Queue Tokens</span>
                      <span className="text-[10px] text-teal-600 font-normal">Jumps to Queues</span>
                    </div>
                    {searchMatchedTokens.map(q => (
                      <button
                        key={q.id}
                        onClick={() => {
                          onNavigateTab('queues');
                          setGlobalSearch('');
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between focus-visible:ring-2 focus-visible:ring-teal-500"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-900">{q.token}</span>
                          <span className="text-slate-600 ml-2">{q.patientName}</span>
                        </div>
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">
                          {q.queueType} • {q.stage}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right controls: Demo hospital selector, Role switcher, Live indicator, Refresh, Surge & Alerts */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* 24/7 Emergency Quick Hotline Badge */}
          <a
            href={`tel:${AIMS_OFFICIAL_INFO.contacts.reception}`}
            title="Call 24/7 Emergency & Reception (+91 80556 67888)"
            className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-semibold transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
            <span>24/7 Emergency: {AIMS_OFFICIAL_INFO.contacts.reception}</span>
          </a>

          {/* Hospital Network Switcher */}
          <div className="hidden xl:flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-xs">
            <Building2 className="w-3.5 h-3.5 text-teal-600" />
            <select
              value={selectedHospitalName}
              onChange={(e) => setSelectedHospitalName(e.target.value)}
              className="bg-transparent text-slate-800 font-medium focus:outline-none cursor-pointer max-w-[210px] truncate"
              aria-label="Select Hospital Campus"
            >
              <option value="Arundathi Hospital">AIMS Dundigal (Main Campus)</option>
              <option value="Arundathi Hospital Annex">AIMS Trauma &amp; Annex</option>
            </select>
          </div>

          {/* Authenticated Role Indicator */}
          <div className="flex items-center gap-1 sm:gap-1.5 bg-teal-50/90 px-2 sm:px-2.5 py-1 rounded-lg border border-teal-200/90 text-xs shrink-0">
            <UserCheck className="w-3.5 h-3.5 text-teal-700" />
            <span className="text-teal-900 font-medium hidden md:inline">Role:</span>
            <span className="text-teal-950 font-bold max-w-[90px] sm:max-w-none truncate">{activeRole}</span>
          </div>

          {/* Refresh Telemetry */}
          <button
            onClick={refreshTelemetry}
            disabled={isLoadingTelemetry}
            className="hidden sm:inline-flex p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-teal-500"
            title="Poll fresh telemetry across wards and analyzers"
            aria-label="Refresh operational telemetry"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isLoadingTelemetry ? 'animate-spin text-teal-600' : ''}`} />
          </button>

          {/* Live / Simulated feed toggle */}
          <button
            onClick={() => setIsLiveFeedOnline(!isLiveFeedOnline)}
            title="Toggle Live telemetry stream vs Simulated offline mode"
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors focus-visible:ring-2 focus-visible:ring-teal-500 ${
              isLiveFeedOnline 
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70' 
                : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100/70'
            }`}
          >
            <Radio className={`w-3 h-3 ${isLiveFeedOnline ? 'animate-pulse text-emerald-600' : 'text-amber-600'}`} />
            <span className="hidden sm:inline">{isLiveFeedOnline ? 'Live Feed' : 'Simulated Offline'}</span>
          </button>

          {/* Surge Simulator button */}
          <button
            onClick={handleTriggerSurgeWithConfirm}
            disabled={surgeActive}
            title="Simulate high-acuity casualty surge scenario"
            className={`hidden md:flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all focus-visible:ring-2 focus-visible:ring-rose-500 ${
              surgeActive
                ? 'bg-rose-100 text-rose-800 border-rose-300 opacity-80 cursor-not-allowed'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-rose-600" />
            <span className="hidden md:inline">{surgeActive ? 'Surge Active' : 'Trigger Surge'}</span>
          </button>

          {/* Reset Demo Data button */}
          <button
            onClick={resetToBaseline}
            title="Restore baseline busy-day demo scenario"
            className="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors focus-visible:ring-2 focus-visible:ring-slate-500"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden lg:inline">Reset Demo</span>
          </button>

          {/* Public Waiting TV Display launcher */}
          <button
            onClick={onOpenWaitingDisplay}
            title="Open Privacy-Preserving Public Waiting Room Display"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition-colors focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Tv className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Waiting Room TV</span>
          </button>

          {/* Notifications / Alerts Popover Toggle */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 relative focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              title="Active System Alerts"
              aria-label={`Active alerts (${activeAlerts.length})`}
            >
              <Bell className="w-4 h-4" />
              {activeAlerts.length > 0 && (
                <span className={`absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${
                  criticalCount > 0 ? 'bg-rose-600 animate-pulse' : 'bg-amber-600'
                }`}>
                  {activeAlerts.length}
                </span>
              )}
            </button>

            {/* Notifications Menu */}
            {showNotifications && (
              <div className="absolute right-0 top-full mt-2 w-80 md:w-96 bg-white border border-slate-200 rounded-xl shadow-xl py-2 z-50">
                <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span className="font-bold text-slate-800 text-sm">System Alerts</span>
                  </div>
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                    {activeAlerts.length} active
                  </span>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {activeAlerts.length === 0 ? (
                    <div className="px-4 py-6 text-center text-slate-400 text-xs">
                      No unresolved active alerts. All operations nominal.
                    </div>
                  ) : (
                    activeAlerts.slice(0, 5).map(alert => (
                      <div key={alert.id} className="p-3 hover:bg-slate-50 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            alert.severity === 'Critical' 
                              ? 'bg-rose-100 text-rose-700' 
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {alert.severity} • {alert.category}
                          </span>
                          <span className="text-[11px] text-slate-400">{alert.timestamp}</span>
                        </div>
                        <h4 className="font-semibold text-slate-800 text-xs mt-1">{alert.title}</h4>
                        <p className="text-slate-600 text-[11px] line-clamp-2 mt-0.5">{alert.message}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="px-3 pt-2 border-t border-slate-100 text-center">
                  <button
                    onClick={() => {
                      onNavigateTab('alerts');
                      setShowNotifications(false);
                    }}
                    className="w-full py-1.5 text-xs text-teal-700 hover:text-teal-800 font-semibold flex items-center justify-center gap-1"
                  >
                    <span>View all operational alerts</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
