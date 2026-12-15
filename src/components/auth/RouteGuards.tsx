import { Loader2 } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { BrandMark } from '@/src/assets/BrandMark';
import { APP_NAME } from '@/src/constants/app';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import type { UserRole } from '@/src/types';

export function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <BrandMark className="h-10 w-10" />
        <p className="text-sm font-semibold text-slate-900">{APP_NAME}</p>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" strokeWidth={1.75} />
          <span>Verifying session...</span>
        </div>
      </div>
    </div>
  );
}

export function RequireAuth() {
  const { authReady, firebaseUser, profile } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return <AuthLoadingScreen />;
  }

  if (!firebaseUser || !profile || profile.status !== 'active') {
    return <Navigate to={ROUTES.login} state={{ from: location.pathname }} replace />;
  }

  return <Outlet />;
}

export function RequireRole({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { authReady, profile, role } = useAuth();

  if (!authReady) {
    return <AuthLoadingScreen />;
  }

  if (!profile || !role) {
    return <Navigate to={ROUTES.login} replace />;
  }

  if (!allowedRoles.includes(role)) {
    const fallbackRoute =
      role === 'admin' ? ROUTES.adminDashboard : ROUTES.employeeDashboard;
    return <Navigate to={fallbackRoute} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { authReady, firebaseUser, profile } = useAuth();

  if (!authReady) {
    return <AuthLoadingScreen />;
  }

  if (firebaseUser && profile && profile.status === 'active') {
    const destination =
      profile.role === 'admin' ? ROUTES.adminDashboard : ROUTES.employeeDashboard;
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
