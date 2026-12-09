import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, getHomePathForRole, getLoginPathForRole } from '../context/AuthContext';
import type { UserRole } from '../types/database';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mint p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-outline-variant border-t-primary" />
          <p className="text-sm font-medium text-on-surface-muted">Memuat sesi Desalink...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    const loginPath =
      allowedRoles.length === 1 ? getLoginPathForRole(allowedRoles[0]) : '/portal/login';
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to={getHomePathForRole(profile.role)} replace />;
  }

  return <>{children}</>;
}
