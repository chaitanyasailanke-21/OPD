import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

// Roles permitted to access /staff routes (V1 access control)
const STAFF_ALLOWED_ROLES = ['Nurse', 'Admin', 'Emergency Desk', 'Bed Manager', 'Lab Technician', 'Doctor'] as const;

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();

  // Not logged in at all — go to login
  if (!user) {
    return <Navigate to="/staff/login" state={{ from: location }} replace />;
  }

  // Attempting to access /staff routes with a non-staff role
  if (location.pathname.startsWith('/staff') && !(STAFF_ALLOWED_ROLES as readonly string[]).includes(user.role)) {
    return <Navigate to="/403" replace />;
  }

  return <>{children}</>;
};