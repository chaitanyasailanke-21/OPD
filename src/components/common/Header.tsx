import React, { useState } from 'react';
import { LogOut, Search, Bell, UserCheck, Tv, AlertTriangle, X, ExternalLink } from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';

interface HeaderProps {
  onOpenWaitingDisplay: () => void;
  onNavigateTab: (tabId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenWaitingDisplay, onNavigateTab }) => {
  const {
    globalSearch, setGlobalSearch,
    alerts,
    patients, beds, queues,
    setSelectedPatientId,
    setMobileSidebarOpen,
  } = useHospital();

  const { user, logout } = useAuth();

  const [showNotifications, setShowNotifications] = useState(false);
  const activeAlerts = alerts.filter(a => !a.resolved);
  const criticalCount = activeAlerts.filter(a => a.severity === 'Critical').length;

  const query = globalSearch.trim().toLowerCase();
  const matchedPatients = query.length > 1
    ? patients.filter(p => p.name.toLowerCase().includes(query) || p.mrn.toLowerCase().includes(query)).slice(0, 3)
    : [];
  const matchedBeds = query.length > 1
    ? beds.filter(b => b.code.toLowerCase().includes(query) || b.ward.toLowerCase().includes(query)).slice(0, 2)
    : [];
  const matchedTokens = query.length > 1
    ? queues.filter(q => q.token.toLowerCase().includes(query) || q.patientName.toLowerCase().includes(query)).slice(0, 2)
    : [];
  const hasMatches = matchedPatients.length > 0 || matchedBeds.length > 0 || matchedTokens.length > 0;

  return (
    <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-xs">
      <div className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-3">

        {/* Left: mobile hamburger + search */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
          <button
            onClick={() => setMobileSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="Open navigation sidebar"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={e => setGlobalSearch(e.target.value)}
              placeholder="Search patients, MRN, beds, tokens…"
              className="w-full pl-9 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs md:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all"
            />
            {globalSearch && (
              <button onClick={() => setGlobalSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-teal-500 rounded p-0.5" aria-label="Clear search">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {hasMatches && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-xl py-1.5 z-40 text-xs divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {matchedPatients.length > 0 && (
                  <div>
                    <div className="px-3 py-1 font-semibold text-slate-500 bg-slate-50 text-[11px]">Patients</div>
                    {matchedPatients.map(p => (
                      <button key={p.id} onClick={() => { setSelectedPatientId(p.id); onNavigateTab('patients'); setGlobalSearch(''); }} className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between focus-visible:ring-2 focus-visible:ring-teal-500">
                        <span className="font-semibold text-slate-900">{p.name} <span className="text-slate-500 font-normal">({p.mrn})</span></span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">{p.department} · P{p.acuityPriority}</span>
                      </button>
                    ))}
                  </div>
                )}
                {matchedBeds.length > 0 && (
                  <div>
                    <div className="px-3 py-1 font-semibold text-slate-500 bg-slate-50 text-[11px]">Beds</div>
                    {matchedBeds.map(b => (
                      <button key={b.id} onClick={() => { onNavigateTab('bed-board'); setGlobalSearch(''); }} className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between focus-visible:ring-2 focus-visible:ring-teal-500">
                        <span className="font-mono font-bold text-slate-900">{b.code} <span className="text-slate-500 font-normal">({b.ward})</span></span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${b.status === 'Available' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>{b.status}</span>
                      </button>
                    ))}
                  </div>
                )}
                {matchedTokens.length > 0 && (
                  <div>
                    <div className="px-3 py-1 font-semibold text-slate-500 bg-slate-50 text-[11px]">Queue Tokens</div>
                    {matchedTokens.map(q => (
                      <button key={q.id} onClick={() => { onNavigateTab('queues'); setGlobalSearch(''); }} className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between focus-visible:ring-2 focus-visible:ring-teal-500">
                        <span className="font-mono font-bold text-slate-900">{q.token} <span className="text-slate-600 font-normal">{q.patientName}</span></span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">{q.queueType}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: waiting display, alerts, staff badge, logout */}
        <div className="flex items-center gap-2 shrink-0">

          {/* Waiting Room TV */}
          <button
            onClick={onOpenWaitingDisplay}
            title="Open Public Waiting Room Display"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Tv className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Waiting Display</span>
          </button>

          {/* Alerts bell */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 relative focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              aria-label={`Active alerts (${activeAlerts.length})`}
            >
              <Bell className="w-4 h-4" />
              {activeAlerts.length > 0 && (
                <span className={`absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${criticalCount > 0 ? 'bg-rose-600 animate-pulse' : 'bg-amber-600'}`}>
                  {activeAlerts.length}
                </span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl py-2 z-50">
                <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span className="font-bold text-slate-800 text-sm">Alerts</span>
                  </div>
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{activeAlerts.length} active</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {activeAlerts.length === 0 ? (
                    <div className="px-4 py-6 text-center text-slate-400 text-xs">No active alerts.</div>
                  ) : (
                    activeAlerts.slice(0, 5).map(alert => (
                      <div key={alert.id} className="p-3 hover:bg-slate-50">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${alert.severity === 'Critical' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>{alert.severity}</span>
                          <span className="text-[11px] text-slate-400">{alert.timestamp}</span>
                        </div>
                        <h4 className="font-semibold text-slate-800 text-xs mt-1">{alert.title}</h4>
                        <p className="text-slate-600 text-[11px] line-clamp-2 mt-0.5">{alert.message}</p>
                      </div>
                    ))
                  )}
                </div>
                <div className="px-3 pt-2 border-t border-slate-100 text-center">
                  <button onClick={() => { onNavigateTab('alerts'); setShowNotifications(false); }} className="w-full py-1.5 text-xs text-teal-700 hover:text-teal-800 font-semibold flex items-center justify-center gap-1">
                    <span>View all alerts</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Signed-in staff badge */}
          {user && (
            <div className="flex items-center gap-1.5 bg-teal-50/90 px-2.5 py-1 rounded-lg border border-teal-200/90 text-xs" aria-label="Signed in as">
              <UserCheck className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              <span className="text-teal-900 font-semibold truncate max-w-[90px]" title={user.email}>{user.name}</span>
              <span className="text-teal-600 text-[10px] font-medium hidden md:inline">({user.role})</span>
            </div>
          )}

          {/* Logout */}
          <button
            onClick={() => logout('manual')}
            aria-label="Sign out"
            title="Sign out"
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-rose-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>

        </div>
      </div>
    </header>
  );
};
