import React from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Stethoscope, 
  BedDouble, 
  Crosshair, 
  Building2, 
  ListOrdered, 
  FlaskConical, 
  Ambulance, 
  AlertTriangle, 
  BarChart3, 
  FileCheck2, 
  Settings, 
  Tv, 
  Activity,
  Layers,
  MapPin,
  PhoneCall,
  ExternalLink,
  ClipboardEdit,
  PhoneForwarded,
  UserCog,
  Cpu,
  ShieldCheck
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { canAccessTab } from '../../config/roles';
import { GH_OFFICIAL_INFO } from '../../data/hospitalInfo';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tabId: string) => void;
  onOpenWaitingDisplay: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
  badgeColor?: string;
  subtext?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab, onOpenWaitingDisplay }) => {
  const { activeRole, patients, beds, queues, labSamples, transfers, alerts, mobileSidebarOpen, setMobileSidebarOpen } = useHospital();

  const pendingTriageCount = patients.filter(p => p.clinicianReviewStatus === 'Pending Review').length;
  const availableIcuBeds = beds.filter(b => b.careLevel === 'ICU' && b.status === 'Available').length;
  const activeQueueCount = queues.filter(q => q.status === 'Active' || q.status === 'Fast-Track').length;
  const labBottlenecksCount = labSamples.filter(s => s.isBottleneck).length;
  const pendingTransfersCount = transfers.filter(t => t.status === 'Pending Review' || t.status === 'In-Transit').length;
  const unacknowledgedAlertsCount = alerts.filter(a => !a.acknowledged && !a.resolved).length;

  const allNavSections: NavSection[] = [
    {
      title: 'COMMAND & PATIENTS',
      items: [
        { id: 'overview', label: 'Command Centre', icon: LayoutDashboard },
        { id: 'patients', label: 'Patients Roster', icon: Users, badge: patients.length },
        { id: 'triage', label: 'Triage Workbench', icon: Stethoscope, badge: pendingTriageCount > 0 ? pendingTriageCount : undefined, badgeColor: 'bg-amber-500' },
        { id: 'doctor-console', label: 'Doctor Console', icon: ClipboardEdit },
        { id: 'care-coordinator', label: 'Care Coordinator', icon: PhoneForwarded },
      ],
    },
    {
      title: 'BED & NETWORK CAPACITY',
      items: [
        { id: 'bed-board', label: 'Bed Board', icon: BedDouble, subtext: `${availableIcuBeds} ICU Avail` },
        { id: 'bed-finder', label: 'Bed Finder', icon: Crosshair },
        { id: 'partner-hospitals', label: 'Partner Hospitals', icon: Building2 },
      ],
    },
    {
      title: 'FLOW & CLINICAL WORKFLOW',
      items: [
        { id: 'queues', label: 'Queue Operations', icon: ListOrdered, badge: activeQueueCount },
        { id: 'lab-workflow', label: 'Lab Workflow', icon: FlaskConical, badge: labBottlenecksCount > 0 ? `${labBottlenecksCount} bottleneck` : undefined, badgeColor: 'bg-rose-500' },
        { id: 'transfers', label: 'Transfers', icon: Ambulance, badge: pendingTransfersCount > 0 ? pendingTransfersCount : undefined },
      ],
    },
    {
      title: 'GOVERNANCE & AUDIT',
      items: [
        { id: 'alerts', label: 'System Alerts', icon: AlertTriangle, badge: unacknowledgedAlertsCount > 0 ? unacknowledgedAlertsCount : undefined, badgeColor: 'bg-rose-600' },
        { id: 'analytics', label: 'Flow Analytics', icon: BarChart3 },
        { id: 'admin-users', label: 'Users & Roles', icon: UserCog },
        { id: 'model-monitor', label: 'Model Monitor', icon: Cpu },
        { id: 'rules', label: 'Rules & Safety', icon: ShieldCheck },
        { id: 'audit-log', label: 'Audit & Governance', icon: FileCheck2 },
        { id: 'settings', label: 'Network Settings', icon: Settings },
      ],
    },
  ];

  const navSections = allNavSections
    .map(sec => ({
      ...sec,
      items: sec.items.filter(item => canAccessTab(activeRole, item.id)),
    }))
    .filter(sec => sec.items.length > 0);

  const handleItemClick = (id: string) => {
    onSelectTab(id);
    setMobileSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0c1a2e] text-slate-300 select-none">
      {/* Brand Header */}
      <div className="p-3.5 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <img 
            src={GH_OFFICIAL_INFO.media.emblem} 
            alt="GH Official Crest" 
            className="w-10 h-10 rounded-full object-cover border-2 border-teal-400/60 shadow-md shadow-teal-500/20 shrink-0 bg-white"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-white text-sm tracking-tight leading-tight truncate">
                Government Hospital
              </h1>
              <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                GH
              </span>
            </div>
            <p className="text-[10px] text-teal-400 font-medium truncate">Medical Sciences & Hospital</p>
          </div>
        </div>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-400 hover:text-white rounded-lg cursor-pointer"
          aria-label="Close sidebar"
        >
          ✕
        </button>
      </div>

      {/* Nav List */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5 text-xs">
        {navSections.map((sec, idx) => (
          <div key={idx}>
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {sec.title}
            </div>
            <ul className="space-y-0.5">
              {sec.items.map(item => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleItemClick(item.id)}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg font-medium transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer ${
                        isActive
                          ? 'bg-teal-600/20 text-teal-300 font-semibold border-l-3 border-teal-400'
                          : 'hover:bg-slate-800/60 hover:text-white text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-400' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.subtext && (
                          <span className="text-[10px] text-slate-400 font-normal hidden lg:inline">
                            {item.subtext}
                          </span>
                        )}
                        {item.badge !== undefined && (
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold text-white ${
                              item.badgeColor || 'bg-slate-700'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {/* Public Waiting TV Kiosk Quick Launch */}
        <div className="pt-2 border-t border-slate-800/80">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            PUBLIC ROUTE
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenWaitingDisplay();
              setMobileSidebarOpen(false);
            }}
            className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg font-medium bg-slate-800/40 hover:bg-slate-800 text-teal-300 border border-teal-900/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Tv className="w-4 h-4 text-teal-400" />
              <span>Waiting Display Screen</span>
            </div>
            <span className="text-[10px] bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded font-mono">
              KIOSK
            </span>
          </button>
        </div>
      </nav>

      {/* Footer System Status & Verified Official Campus Info */}
      <div className="p-3 bg-slate-950/80 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-2">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-slate-300 font-medium text-[10px]">GH Command Online</span>
          </span>
          <a
            href={GH_OFFICIAL_INFO.officialWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-2 inline-flex items-center gap-1 text-xs text-teal-400 hover:text-teal-300"
            title="Open official GH website (governmenthospital.example)"
          >
            <span>governmenthospital.example</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Official Address & Emergency line */}
        <div className="pt-1.5 border-t border-slate-800/60 text-[10px] leading-tight space-y-1">
          <div className="flex items-start gap-1.5 text-slate-300">
            <MapPin className="w-3 h-3 text-teal-400 shrink-0 mt-0.5" />
            <span className="line-clamp-2">Beside MLRIT, Dundigal, Gandi Maisamma, Telangana 500043</span>
          </div>
          <div className="flex items-center gap-1.5 text-rose-300 font-medium">
            <PhoneCall className="w-3 h-3 text-rose-400 shrink-0" />
            <span>24/7 Emergency: {GH_OFFICIAL_INFO.contacts.reception}</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Drawer Overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div 
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
