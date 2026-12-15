import { Link } from 'react-router-dom';
import { CalendarCheck, Clock, Play } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { Button, Card, CardHeader, EmployeeIdChip, EmptyState, StatusBadge } from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useIstClock } from '@/src/hooks/useIstClock';

export function EmployeeDashboardPage() {
  const { profile } = useAuth();
  const { fullDate } = useIstClock();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Dashboard"
        description="Daily check-in and independent multi-website work tracking in Asia/Kolkata (IST)."
        actions={
          <Link to={ROUTES.teamActivity}>
            <Button variant="secondary">View Team Activity</Button>
          </Link>
        }
      />

      <Card padding="lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Daily Attendance</h2>
              <StatusBadge tone="planned" label="Phase 5 Check-In" />
            </div>
            <p className="font-mono text-xs text-slate-500 tabular-nums">{fullDate}</p>
            <p className="text-sm text-slate-600">
              Signed in as <span className="font-medium text-slate-900">{profile?.name}</span>.
              Daily attendance is Check-In only and independent of website work sessions.
            </p>
          </div>
          <Button disabled leftIcon={<CalendarCheck className="h-4 w-4" />}>
            Check In Now
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Active Work Sessions"
            description="Start and stop concurrent sessions across client websites."
            action={<StatusBadge tone="not_checked_in" label="0 Active" />}
          />
          <div className="mt-5">
            <EmptyState
              icon={<Clock className="h-5 w-5" strokeWidth={1.75} />}
              title="No active work sessions"
              description="Website work tracking and live session timers will become active in Phase 7."
              action={
                <Button variant="secondary" disabled leftIcon={<Play className="h-4 w-4" />}>
                  Start Work Session
                </Button>
              }
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Authenticated Profile"
            description="Verified account details from Cloud Firestore."
          />
          <dl className="mt-4 divide-y divide-slate-200 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Employee ID</dt>
              <dd>
                <EmployeeIdChip employeeId={profile?.employeeId ?? '—'} />
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Role</dt>
              <dd className="font-medium capitalize text-slate-900">{profile?.role ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Designation</dt>
              <dd className="font-medium text-slate-900">{profile?.designation ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Account Status</dt>
              <dd>
                <StatusBadge
                  tone={profile?.status === 'active' ? 'active' : 'inactive'}
                  label={profile?.status === 'active' ? 'Active' : 'Inactive'}
                />
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
