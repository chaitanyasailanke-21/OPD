import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROLE_DEMO_PROFILES, useAuth } from '../../context/AuthContext';
import {
  canAccessTab,
  getDefaultRouteForRole,
  getTabForPath,
} from '../../config/roles';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const activeUser = user ?? ROLE_DEMO_PROFILES.Nurse;

  const targetTab = getTabForPath(location.pathname);
  if (!canAccessTab(activeUser.role, targetTab)) {
    const fallbackRoute = getDefaultRouteForRole(activeUser.role);
    if (location.pathname !== fallbackRoute) {
      return <Navigate to={fallbackRoute} replace />;
    }
  }

  return <>{children}</>;
};
