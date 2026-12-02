import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ShieldCheck, UserCog } from 'lucide-react';
import { Logo } from '../components/brand/Logo';
import { ClinicalFooter } from '../components/common/ClinicalFooter';
import { DisclaimerBanner } from '../components/common/DisclaimerBanner';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { WorkspaceRoleSwitcher } from '../components/common/WorkspaceRoleSwitcher';
import { useAuth } from '../context/AuthContext';

const PORTAL_NAV = [
  { label: 'Appointments', to: '/app/appointments' },
  { label: 'My Medicines', to: '/app/medicines' },
  { label: 'Care Plan', to: '/app/careplan' },
] as const;

export const PortalLayout: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-background text-text antialiased">
      <DisclaimerBanner />

      <header className="sticky top-0 z-30 bg-surface border-b border-border shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-[60px] py-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              aria-label="Government Hospital — Home"
              className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
            >
              <Logo size="sm" variant="light" className="dark:hidden" />
              <Logo size="sm" variant="dark" className="hidden dark:flex" />
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-surface-muted text-text border border-border">
              <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>{user?.role || 'Portal'}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <LanguageToggle />
            <WorkspaceRoleSwitcher />
            <ThemeToggle compact />

            <Link
              to="/staff/login"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-border bg-surface hover:bg-surface-muted text-xs font-semibold text-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <UserCog className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">All Roles</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Portal navigation bar ─────────────────────────────────── */}
      <nav
        className="bg-surface border-b border-border"
        aria-label="Patient portal navigation"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto">
          {PORTAL_NAV.map(({ label, to }) => {
            const active = location.pathname === to || location.pathname.startsWith(to + '/');
            return (
              <Link
                key={to}
                to={to}
                className={[
                  'inline-flex items-center min-h-[44px] px-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset',
                  active
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-text-muted hover:text-text hover:border-border',
                ].join(' ')}
                aria-current={active ? 'page' : undefined}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>

      <ClinicalFooter />
    </div>
  );
};
