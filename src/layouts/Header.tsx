import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, LogOut, Menu } from 'lucide-react';
import { EmployeeAvatar } from '@/src/components/domain/employees/EmployeeAvatar';
import { Button, EmployeeIdChip } from '@/src/components/ui';
import { ROUTE_TITLES } from '@/src/constants/navigation';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useIstClock } from '@/src/hooks/useIstClock';
import { useTodayAttendance } from '@/src/hooks/useTodayAttendance';
import { formatISTTime } from '@/src/utils/timezone';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { profile, logout } = useAuth();
  const { showToast } = useToast();
  const { headerClock } = useIstClock();
  const { todayRecord, loading: attendanceLoading, checkingIn, checkIn } = useTodayAttendance();
  const [signingOut, setSigningOut] = useState(false);

  const routeInfo =
    ROUTE_TITLES[pathname] ??
    (pathname.startsWith(`${ROUTES.employees}/`)
      ? {
          title: 'Employee Profile',
          subtitle: 'Employee identity, status, and activity summary',
        }
      : {
          title: 'Digital Brahmans',
          subtitle: 'Employee Attendance & Work Tracker',
        });

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      showToast({
        variant: 'info',
        title: 'Signed out',
        description: 'You have been securely logged out.',
      });
      navigate(ROUTES.login, { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">
            {routeInfo.title}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        <div
          className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-medium text-slate-700 tabular-nums lg:flex"
          title="Standard workspace timezone: Asia/Kolkata"
        >
          <span>{headerClock}</span>
        </div>

        {profile && !attendanceLoading ? (
          todayRecord ? (
            <div
              className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-mono text-xs font-medium text-emerald-700 tabular-nums sm:inline-flex"
              title={`Checked in on ${todayRecord.dateKey}`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.75} />
              <span>Checked In · {formatISTTime(todayRecord.checkedInAt)}</span>
            </div>
          ) : profile.status === 'active' ? (
            <Button
              variant="primary"
              size="sm"
              isLoading={checkingIn}
              onClick={() => void checkIn()}
              leftIcon={<CalendarCheck className="h-3.5 w-3.5" />}
              className="hidden sm:inline-flex"
            >
              {checkingIn ? 'Checking In...' : 'Check In'}
            </Button>
          ) : null
        ) : null}

        {profile ? (
          <div className="flex items-center gap-2.5">
            <Link
              to={ROUTES.profile}
              className="hidden items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 md:flex"
              title="Open My Profile"
            >
              <EmployeeAvatar
                name={profile.name}
                photoURL={profile.photoURL}
                size="sm"
                shape="circle"
                className="h-8 w-8"
              />
              <span className="text-sm font-medium text-slate-700">{profile.name}</span>
              <EmployeeIdChip employeeId={profile.employeeId} />
            </Link>
            <Button
              variant="secondary"
              size="sm"
              isLoading={signingOut}
              onClick={() => void handleSignOut()}
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
            >
              Sign Out
            </Button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
