import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Loading } from '../common/ui';
import AccessDenied from '../../pages/auth/AccessDenied';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, isAuthenticated } = useAuth();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  }
  return <>{children}</>;
}

export function RequireAdminPanel({ children }: { children: ReactNode }) {
  const { loading, isAuthenticated, isAdminStaff, user } = useAuth();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  }
  if (user?.mustChangePassword && isAdminStaff && loc.pathname !== '/admin/mi-perfil') return <Navigate to="/admin/mi-perfil" replace />;
  if (!isAdminStaff) {
    return <Navigate to="/acceso-denegado" replace />;
  }
  return <>{children}</>;
}

export function RequirePermission({ permissions, children }: { permissions: string[]; children: ReactNode }) {
  const { loading, isAuthenticated, hasAnyPermission } = useAuth();
  if (loading) return <Loading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!hasAnyPermission(permissions)) {
    return <AccessDenied embedded requiredPermissions={permissions} />;
  }
  return <>{children}</>;
}
