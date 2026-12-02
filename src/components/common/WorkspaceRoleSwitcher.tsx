import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, UserCheck } from 'lucide-react';
import { ALL_USER_ROLES, getDefaultRouteForRole } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';

export const WorkspaceRoleSwitcher: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { user, switchRole } = useAuth();
  const navigate = useNavigate();

  const currentRole: UserRole = user?.role ?? 'Nurse';

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextRole = e.target.value as UserRole;
    switchRole(nextRole);
    navigate(getDefaultRouteForRole(nextRole));
  };

  return (
    <div className={`relative flex items-center min-w-0 ${className}`}>
      <UserCheck
        className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
      <select
        aria-label="Switch workspace role"
        value={currentRole}
        onChange={handleChange}
        className="min-h-[44px] max-w-[145px] sm:max-w-[220px] truncate appearance-none pl-9 pr-8 py-2 rounded-lg border border-border bg-surface text-text text-xs sm:text-sm font-semibold hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-colors cursor-pointer"
      >
        {ALL_USER_ROLES.map(role => (
          <option key={role} value={role}>
            {role}
          </option>
        ))}
      </select>
      <ChevronDown
        className="w-4 h-4 text-text-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
};
