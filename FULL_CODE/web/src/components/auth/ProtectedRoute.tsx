import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { canAccessTab, getTabForPath } from '../../config/roles';

const STAFF_ALLOWED_ROLES = ['Nurse', 'Admin'] as const;

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <div className="p-6 text-sm text-slate-600">Checking staff session…</div>;

  // Not logged in at all — go to login
  if (!user) {
    return <Navigate to="/staff/login" state={{ from: location }} replace />;
  }

  // Attempting to access /staff routes with a non-staff role
  if (location.pathname.startsWith('/staff') && !(STAFF_ALLOWED_ROLES as readonly string[]).includes(user.role)) {
    return <Navigate to="/403" replace />;
  }

  const tab = getTabForPath(location.pathname);
  if (location.pathname.startsWith('/staff') && !canAccessTab(user.role, tab)) {
    return <Navigate to="/403" replace />;
  }

  return <>{children}</>;
};
