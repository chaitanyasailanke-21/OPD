/**
 * StaffLayout — full staff portal layout.
 *
 * Contains:
 * - DisclaimerBanner (top governance notice)
 * - Sidebar (router-linked, no prop drilling)
 * - StaffHeader (search + notifications + theme toggle + profile menu)
 * - Outlet (the active staff page)
 * - PatientDrawer, ToastContainer, ConfirmationModal (global overlays)
 * - CoachMarkTour (first-time guide, restartable)
 * - HelpDrawer (FAQ)
 */

import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Search, Bell, AlertTriangle, X, ExternalLink,
  Settings, HelpCircle, ChevronDown, User,
  FileText, Shield, UserCog,
} from 'lucide-react';
import {
  LayoutDashboard, Users, Stethoscope, BedDouble, Crosshair,
  Building2, ListOrdered, FlaskConical, Ambulance,
  BarChart3, FileCheck2, Tv, MapPin, PhoneCall,
  ClipboardEdit, Cpu, PhoneForwarded,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import { useC5Data } from '../context/C5DataContext';
import { useLanguage } from '../context/LanguageContext';
import { canAccessTab, ROUTE_TO_TAB } from '../config/roles';
import { GH_OFFICIAL_INFO } from '../data/hospitalInfo';
import { DisclaimerBanner } from '../components/common/DisclaimerBanner';
import { ClinicalFooter } from '../components/common/ClinicalFooter';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { WorkspaceRoleSwitcher } from '../components/common/WorkspaceRoleSwitcher';
import { PatientDrawer } from '../components/common/PatientDrawer';
import { ToastContainer } from '../components/common/ToastContainer';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { CoachMarkTour, TOUR_STORAGE_KEY } from '../components/common/CoachMarkTour';
import { HelpDrawer } from '../components/common/HelpDrawer';
import { PriorityBadge } from '../components/ui/Badge';

const TAB_TO_ROUTE: Record<string, string> = {
  overview: '/staff',
  'doctor-console': '/staff/doctor',
  'care-coordinator': '/staff/care-coordinator',
  'admin-users': '/staff/admin-users',
  'model-monitor': '/staff/model-monitor',
};

/* ─── Sidebar ─────────────────────────────────────────────────────────────── */
const Sidebar: React.FC<{ onOpenDisplay: () => void }> = ({ onOpenDisplay }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeRole, patients, beds, queues, labSamples, transfers, alerts, mobileSidebarOpen, setMobileSidebarOpen } = useHospital();
  const { c5Queue, c5Readmissions } = useC5Data();

  const currentTab = ROUTE_TO_TAB[location.pathname] ?? 'overview';

  const pendingTriage = patients.filter(p => p.clinicianReviewStatus === 'Pending Review').length;
  const icuAvail = beds.filter(b => b.careLevel === 'ICU' && b.status === 'Available').length;
  const activeQ = queues.filter(q => q.status === 'Active' || q.status === 'Fast-Track').length;
  const labBottlenecks = labSamples.filter(s => s.isBottleneck).length;
  const pendingTransfers = transfers.filter(t => t.status === 'Pending Review' || t.status === 'In-Transit').length;
  const unackAlerts = alerts.filter(a => !a.acknowledged && !a.resolved).length;
  const pendingCalls = c5Readmissions.filter(r => r.callStatus === 'Pending Call').length;

  interface NavItem { id: string; label: string; icon: React.ComponentType<{className?:string}>; badge?: number|string; badgeColor?: string; subtext?: string; }
  const allSections: { title: string; items: NavItem[] }[] = [
    { title: 'COMMAND & PATIENTS', items: [
      { id: 'overview', label: 'Command Centre', icon: LayoutDashboard },
      { id: 'patients', label: 'Patients Roster', icon: Users, badge: patients.length },
      { id: 'triage', label: 'Triage Workbench', icon: Stethoscope, badge: pendingTriage || undefined, badgeColor: 'bg-amber-500' },
      { id: 'doctor-console', label: 'Doctor Console', icon: ClipboardEdit, badge: c5Queue.length || undefined },
      { id: 'care-coordinator', label: 'Care Coordinator', icon: PhoneForwarded, badge: pendingCalls || undefined, badgeColor: 'bg-sky-600' },
    ]},
    { title: 'BED & NETWORK', items: [
      { id: 'bed-board', label: 'Bed Board', icon: BedDouble, subtext: `${icuAvail} ICU` },
      { id: 'bed-finder', label: 'Bed Finder', icon: Crosshair },
      { id: 'partner-hospitals', label: 'Partner Hospitals', icon: Building2 },
    ]},
    { title: 'CLINICAL WORKFLOW', items: [
      { id: 'queues', label: 'Queue Operations', icon: ListOrdered, badge: activeQ },
      { id: 'lab-workflow', label: 'Lab Workflow', icon: FlaskConical, badge: labBottlenecks ? `${labBottlenecks} delay` : undefined, badgeColor: 'bg-rose-500' },
      { id: 'transfers', label: 'Transfers', icon: Ambulance, badge: pendingTransfers || undefined },
    ]},
    { title: 'GOVERNANCE', items: [
      { id: 'alerts', label: 'System Alerts', icon: AlertTriangle, badge: unackAlerts || undefined, badgeColor: 'bg-rose-600' },
      { id: 'analytics', label: 'Flow Analytics', icon: BarChart3 },
      { id: 'admin-users', label: 'Users & Roles', icon: UserCog },
      { id: 'model-monitor', label: 'Model Monitor', icon: Cpu },
      { id: 'rules', label: 'Rules & Safety', icon: Shield },
      { id: 'audit-log', label: 'Audit & Governance', icon: FileCheck2 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ]},
  ];

  const sections = allSections
    .map(sec => ({
      ...sec,
      items: sec.items.filter(item => canAccessTab(activeRole, item.id)),
    }))
    .filter(sec => sec.items.length > 0);

  const goTo = (id: string) => {
    const path = TAB_TO_ROUTE[id] ?? `/staff/${id}`;
    navigate(path);
    setMobileSidebarOpen(false);
  };

  const content = (
    <div className="flex flex-col h-full bg-[#0c1a2e] text-slate-300 select-none">
      {/* Brand */}
      <div className="p-3.5 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={GH_OFFICIAL_INFO.media.emblem} alt="GH crest"
            className="w-10 h-10 rounded-full object-cover border-2 border-teal-400/60 shadow-md shrink-0 bg-white" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-white text-sm tracking-tight leading-tight truncate">Government Hospital</h1>
              <span className="px-1 rounded text-[9px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">GH</span>
            </div>
            <p className="text-[10px] text-teal-400 font-medium truncate">Staff Portal</p>
          </div>
        </div>
        <button onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg" aria-label="Close sidebar">✕</button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5 text-xs" aria-label="Staff navigation">
        {sections.map((sec, i) => (
          <div key={i}>
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{sec.title}</div>
            <ul className="space-y-1">
              {sec.items.map(item => {
                const Icon = item.icon;
                const active = currentTab === item.id;
                return (
                  <li key={item.id}>
                    <button onClick={() => goTo(item.id)}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg font-medium transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                        active ? 'bg-teal-600/20 text-teal-300 font-semibold border-l-2 border-teal-400'
                               : 'hover:bg-slate-800/60 hover:text-white text-slate-300'}`}>
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-400' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.subtext && <span className="text-[10px] text-slate-300 hidden lg:inline">{item.subtext}</span>}
                        {item.badge !== undefined && (
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold text-white ${item.badgeColor || 'bg-slate-700'}`}>{item.badge}</span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {/* Waiting display kiosk */}
        <div className="pt-2 border-t border-slate-800/80">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">PUBLIC ROUTE</div>
          <button onClick={onOpenDisplay}
            className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg font-medium bg-slate-800/40 hover:bg-slate-800 text-teal-300 border border-teal-900/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400">
            <div className="flex items-center gap-2.5"><Tv className="w-4 h-4 text-teal-400" /><span>Waiting Display</span></div>
            <span className="text-[10px] bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded font-mono">KIOSK</span>
          </button>
        </div>
      </nav>

      {/* Footer */}
      <div className="p-3 bg-slate-950/80 border-t border-slate-800/80 text-[10px] text-slate-400 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /><span className="text-slate-300 font-medium">GH Online</span></span>
          <a href={GH_OFFICIAL_INFO.officialWebsite} target="_blank" rel="noopener noreferrer"
            className="min-h-[44px] px-1 text-teal-400 hover:text-teal-300 flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400">
            <span>governmenthospital.example</span><ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
        <div className="flex items-start gap-1.5 text-slate-400"><MapPin className="w-3 h-3 text-teal-400 shrink-0 mt-0.5" /><span className="line-clamp-2">Beside MLRIT, Dundigal, Telangana 500043</span></div>
        <div className="flex items-center gap-1.5 text-rose-300"><PhoneCall className="w-3 h-3 text-rose-400 shrink-0" /><span>24/7: {GH_OFFICIAL_INFO.contacts.reception}</span></div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-slate-800">{content}</aside>
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setMobileSidebarOpen(false)} aria-hidden="true" />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200">{content}</aside>
        </div>
      )}
    </>
  );
};

/* ─── Staff Header ────────────────────────────────────────────────────────── */
const StaffHeader: React.FC<{ onOpenHelp: () => void }> = ({
  onOpenHelp,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { locale } = useLanguage();
  const {
    activeRole,
    globalSearch, setGlobalSearch,
    alerts, patients, beds, queues,
    setSelectedPatientId,
    setMobileSidebarOpen,
  } = useHospital();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const activeAlerts = alerts.filter(a => !a.resolved);
  const criticalCount = activeAlerts.filter(a => a.severity === 'Critical').length;

  const query = globalSearch.trim().toLowerCase();
  const matchPatients = query.length > 1 && canAccessTab(activeRole, 'patients')
    ? patients.filter(p => p.name.toLowerCase().includes(query) || p.mrn.toLowerCase().includes(query)).slice(0,3)
    : [];
  const matchBeds = query.length > 1 && canAccessTab(activeRole, 'bed-board')
    ? beds.filter(b => b.code.toLowerCase().includes(query) || b.ward.toLowerCase().includes(query)).slice(0,2)
    : [];
  const matchTokens = query.length > 1 && canAccessTab(activeRole, 'queues')
    ? queues.filter(q => q.token.toLowerCase().includes(query) || q.patientName.toLowerCase().includes(query)).slice(0,2)
    : [];
  const hasMatches = matchPatients.length > 0 || matchBeds.length > 0 || matchTokens.length > 0;

  // Close menus on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfile(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifications(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <header className="bg-surface border-b border-border sticky top-0 z-30 shadow-xs">
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: hamburger + search */}
        <div className="flex items-center gap-2.5 flex-1 min-w-[200px] max-w-xl">
          <button onClick={() => setMobileSidebarOpen(true)}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Open navigation">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input type="text" value={globalSearch} onChange={e => setGlobalSearch(e.target.value)}
              placeholder="Search patients, MRN, beds, tokens…"
              className="w-full min-h-[44px] pl-9 pr-10 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all" />
            {globalSearch && (
              <button onClick={() => setGlobalSearch('')}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-text-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                aria-label="Clear search">
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Search popover */}
            {hasMatches && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-border rounded-xl shadow-xl py-1.5 z-40 text-xs divide-y divide-border max-h-80 overflow-y-auto">
                {matchPatients.length > 0 && (
                  <div>
                    <div className="px-3 py-1 text-[10px] font-semibold text-text-muted bg-surface-muted flex justify-between">
                      <span>Patients</span><span className="text-primary font-normal">Opens drawer</span>
                    </div>
                    {matchPatients.map(p => (
                      <button key={p.id} onClick={() => { setSelectedPatientId(p.id); navigate('/staff/patients'); setGlobalSearch(''); }}
                        className="w-full min-h-[44px] text-left px-3 py-2 hover:bg-surface-muted flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <div><span className="font-semibold text-text">{p.name}</span><span className="text-text-muted ml-2">({p.mrn})</span></div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-text-muted">{p.department}</span>
                          <PriorityBadge priority={p.acuityPriority} />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {matchBeds.length > 0 && (
                  <div>
                    <div className="px-3 py-1 text-[10px] font-semibold text-text-muted bg-surface-muted">Beds</div>
                    {matchBeds.map(b => (
                      <button key={b.id} onClick={() => { navigate('/staff/bed-board'); setGlobalSearch(''); }}
                        className="w-full min-h-[44px] text-left px-3 py-2 hover:bg-surface-muted flex items-center justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <div><span className="font-mono font-bold text-text">{b.code}</span><span className="text-text-muted ml-2">({b.ward})</span></div>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${b.status === 'Available' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-surface-muted text-text-muted'}`}>{b.status}</span>
                      </button>
                    ))}
                  </div>
                )}
                {matchTokens.length > 0 && (
                  <div>
                    <div className="px-3 py-1 text-[10px] font-semibold text-text-muted bg-surface-muted">Queue Tokens</div>
                    {matchTokens.map(q => (
                      <button key={q.id} onClick={() => { navigate('/staff/queues'); setGlobalSearch(''); }}
                        className="w-full min-h-[44px] text-left px-3 py-2 hover:bg-surface-muted flex items-center justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <div><span className="font-mono font-bold text-text">{q.token}</span><span className="text-text-muted ml-2">{q.patientName}</span></div>
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-surface-muted text-text-muted">{q.queueType} · {q.stage}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: language + role switcher + theme toggle + notifications + profile */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto min-w-0">
          {locale !== 'en' && (
            <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg border border-border bg-surface-muted text-[11px] font-medium text-text-muted">
              Staff UI stays in English
            </span>
          )}

          <LanguageToggle />
          <WorkspaceRoleSwitcher />
          <ThemeToggle compact />

          {/* Notifications */}
          <div ref={notifRef} className="relative">
            <button onClick={() => setShowNotifications(v => !v)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:text-text hover:bg-surface-muted relative focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label={`Alerts (${activeAlerts.length})`}>
              <Bell className="w-4 h-4" />
              {activeAlerts.length > 0 && (
                <span className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${criticalCount > 0 ? 'bg-danger' : 'bg-warning'}`}>
                  {activeAlerts.length}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-full mt-2 w-80 md:w-96 bg-surface border border-border rounded-xl shadow-xl py-2 z-50 animate-in fade-in-0 zoom-in-95 duration-100">
                <div className="px-4 py-2 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-warning" /><span className="font-bold text-text text-sm">System Alerts</span></div>
                  <span className="text-xs bg-surface-muted text-text-muted px-2 py-0.5 rounded-full">{activeAlerts.length} active</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {activeAlerts.length === 0
                    ? <div className="px-4 py-6 text-center text-text-muted text-xs">All systems nominal.</div>
                    : activeAlerts.slice(0, 5).map(alert => (
                      <div key={alert.id} className="p-3 hover:bg-surface-muted transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${alert.severity === 'Critical' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' : 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300'}`}>
                            {alert.severity} · {alert.category}
                          </span>
                          <span className="text-[11px] text-text-muted">{alert.timestamp}</span>
                        </div>
                        <h4 className="font-semibold text-text text-xs mt-1">{alert.title}</h4>
                        <p className="text-text-muted text-[11px] line-clamp-2 mt-0.5">{alert.message}</p>
                      </div>
                    ))
                  }
                </div>
                <div className="px-3 pt-2 border-t border-border text-center">
                  <button onClick={() => { navigate('/staff/alerts'); setShowNotifications(false); }}
                    className="w-full min-h-[44px] py-2 text-xs text-primary font-semibold flex items-center justify-center gap-1 hover:underline">
                    View all alerts <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Profile / Workspace menu */}
          <div ref={profileRef} className="relative">
            <button onClick={() => setShowProfile(v => !v)}
              className="flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-lg border border-border bg-surface text-text hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary text-xs"
              aria-expanded={showProfile} aria-haspopup="menu">
              <User className="w-4 h-4 text-primary shrink-0" />
              <span className="hidden sm:inline font-semibold truncate max-w-[140px]">
                {user?.name || 'Clinical Staff'}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-text-muted transition-transform ${showProfile ? 'rotate-180' : ''}`} />
            </button>

            {showProfile && (
              <div role="menu" className="absolute right-0 top-full mt-1.5 w-60 bg-surface border border-border rounded-xl shadow-xl py-1 z-50 animate-in fade-in-0 zoom-in-95 duration-100">
                <div className="px-3 py-2.5 border-b border-border space-y-0.5">
                  <p className="text-xs font-bold text-text truncate">{user?.name || 'Clinical Staff'}</p>
                  <p className="text-[11px] font-semibold text-primary">{user?.role || activeRole}</p>
                </div>
                {[
                  { icon: UserCog, label: 'Switch Role Directory', action: () => { navigate('/staff/login'); setShowProfile(false); } },
                  ...(canAccessTab(activeRole, 'settings')
                    ? [{ icon: Settings, label: 'Settings', action: () => { navigate('/staff/settings'); setShowProfile(false); } }]
                    : []),
                  { icon: HelpCircle, label: 'Help & FAQ', action: () => { onOpenHelp(); setShowProfile(false); } },
                  { icon: FileText, label: 'Terms of Use', action: () => { navigate('/terms'); setShowProfile(false); } },
                  { icon: Shield, label: 'Privacy Policy', action: () => { navigate('/privacy'); setShowProfile(false); } },
                ].map(item => (
                  <button key={item.label} role="menuitem" onClick={item.action}
                    className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs text-text-muted hover:text-text hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <item.icon className="w-4 h-4 shrink-0" />{item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

/* ─── StaffLayout (root) ──────────────────────────────────────────────────── */
export const StaffLayout: React.FC = () => {
  const navigate = useNavigate();
  const [helpOpen, setHelpOpen] = useState(false);
  const [showTour, setShowTour] = useState(() => {
    if (typeof localStorage === 'undefined') return false;
    return !localStorage.getItem(TOUR_STORAGE_KEY);
  });

  return (
    <div className="min-h-screen flex flex-col bg-background text-text antialiased">
      <DisclaimerBanner />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar onOpenDisplay={() => navigate('/display')} />

        <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
          <StaffHeader onOpenHelp={() => setHelpOpen(true)} />
          <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
          <ClinicalFooter />
        </div>
      </div>

      {/* Global overlays */}
      <PatientDrawer />
      <ToastContainer />
      <ConfirmationModal />

      {/* First-time tour */}
      {showTour && <CoachMarkTour onDone={() => setShowTour(false)} />}

      {/* Help drawer */}
      <HelpDrawer
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onRestartTour={() => { setHelpOpen(false); localStorage.removeItem(TOUR_STORAGE_KEY); setShowTour(true); }}
      />
    </div>
  );
};
