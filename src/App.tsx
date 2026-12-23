import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PublicOnlyRoute, RequireAuth, RequireRole } from '@/src/components/auth/RouteGuards';
import { ErrorBoundary } from '@/src/components/common/ErrorBoundary';
import { ROUTES } from '@/src/constants/routes';
import { AuthProvider, useAuth } from '@/src/contexts/AuthContext';
import { ToastProvider } from '@/src/contexts/ToastContext';
import { AppShell } from '@/src/layouts/AppShell';
import { AttendancePage } from '@/src/pages/AttendancePage';
import { EmployeeDashboardPage } from '@/src/pages/EmployeeDashboardPage';
import { LoginPage } from '@/src/pages/LoginPage';
import { MyProfilePage } from '@/src/pages/MyProfilePage';
import { MyWorkHistoryPage } from '@/src/pages/MyWorkHistoryPage';
import { NotFoundPage } from '@/src/pages/NotFoundPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { TeamActivityPage } from '@/src/pages/TeamActivityPage';
import { UnauthorizedPage } from '@/src/pages/UnauthorizedPage';
import { AdminDashboardPage } from '@/src/pages/admin/AdminDashboardPage';
import { EmployeeProfilePage } from '@/src/pages/admin/EmployeeProfilePage';
import { EmployeesPage } from '@/src/pages/admin/EmployeesPage';
import { ReportsPage } from '@/src/pages/admin/ReportsPage';
import { WebsitesPage } from '@/src/pages/admin/WebsitesPage';

function RoleHomeRedirect() {
  const { role } = useAuth();
  return (
    <Navigate
      to={role === 'admin' ? ROUTES.adminDashboard : ROUTES.employeeDashboard}
      replace
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicOnlyRoute />}>
                <Route path={ROUTES.login} element={<LoginPage />} />
              </Route>

              <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
                  <Route path={ROUTES.root} element={<RoleHomeRedirect />} />
                  <Route path={ROUTES.employeeDashboard} element={<EmployeeDashboardPage />} />
                  <Route path={ROUTES.teamActivity} element={<TeamActivityPage />} />
                  <Route path={ROUTES.attendance} element={<AttendancePage />} />
                  <Route path={ROUTES.workHistory} element={<MyWorkHistoryPage />} />
                  <Route path={ROUTES.profile} element={<MyProfilePage />} />
                  <Route path={ROUTES.settings} element={<SettingsPage />} />
                  <Route path={ROUTES.unauthorized} element={<UnauthorizedPage />} />

                  <Route element={<RequireRole allowedRoles={['admin']} />}>
                    <Route path={ROUTES.adminDashboard} element={<AdminDashboardPage />} />
                    <Route path={ROUTES.employees} element={<EmployeesPage />} />
                    <Route path={ROUTES.employeeProfile} element={<EmployeeProfilePage />} />
                    <Route path={ROUTES.websites} element={<WebsitesPage />} />
                    <Route path={ROUTES.reports} element={<ReportsPage />} />
                  </Route>

                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
