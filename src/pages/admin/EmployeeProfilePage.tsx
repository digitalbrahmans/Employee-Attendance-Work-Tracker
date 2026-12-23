import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Briefcase,
  CalendarCheck,
  Clock,
  Mail,
  Pencil,
  Phone,
  Shield,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { EditEmployeeModal } from '@/src/components/domain/employees/EditEmployeeModal';
import { EmployeeAvatar } from '@/src/components/domain/employees/EmployeeAvatar';
import { ToggleEmployeeStatusModal } from '@/src/components/domain/employees/ToggleEmployeeStatusModal';
import {
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmployeeIdChip,
  EmptyState,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import {
  fetchEmployeeActivitySnapshot,
  subscribeToEmployeeProfile,
  type EmployeeActivitySnapshot,
} from '@/src/services/employeeService';
import { resolveWebsiteDisplayName } from '@/src/services/websiteService';
import type { UserProfile } from '@/src/types';
import { formatISTDate, formatISTDateTime, formatISTTime, getISTDateKey } from '@/src/utils/timezone';

export function EmployeeProfilePage() {
  const { uid = '' } = useParams<{ uid: string }>();
  const { profile: currentAdmin } = useAuth();

  const [employee, setEmployee] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activityLoading, setActivityLoading] = useState(true);
  const [activity, setActivity] = useState<EmployeeActivitySnapshot>({
    attendanceRecords: [],
    activeSessions: [],
  });

  const [editOpen, setEditOpen] = useState(false);
  const [toggleStatusOpen, setToggleStatusOpen] = useState(false);

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      setEmployee(null);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const unsubscribe = subscribeToEmployeeProfile(
      uid,
      (loaded) => {
        setEmployee(loaded);
        setLoading(false);
      },
      (err) => {
        setErrorMessage(err.message || 'Unable to load employee profile.');
        setLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [uid]);

  useEffect(() => {
    if (!uid || !employee) {
      setActivityLoading(false);
      return;
    }

    let cancelled = false;
    setActivityLoading(true);

    fetchEmployeeActivitySnapshot(uid)
      .then((snapshot) => {
        if (!cancelled) {
          setActivity(snapshot);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActivity({ attendanceRecords: [], activeSessions: [] });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setActivityLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [uid, employee?.uid]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-36" />
        </div>
        <Card padding="lg">
          <div className="flex items-center gap-4">
            <Skeleton className="h-16 w-16 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <ButtonLink
          to={ROUTES.employees}
          variant="secondary"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Employees
        </ButtonLink>
        <Card>
          <EmptyState
            embedded
            icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
            title="Unable to load employee profile"
            description={errorMessage}
          />
        </Card>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="space-y-6">
        <ButtonLink
          to={ROUTES.employees}
          variant="secondary"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Employees
        </ButtonLink>
        <Card>
          <EmptyState
            embedded
            icon={<Users className="h-5 w-5" strokeWidth={1.75} />}
            title="Employee profile not found"
            description="No employee profile exists for this ID."
            action={
              <ButtonLink to={ROUTES.employees} variant="secondary">
                Return to Employee Directory
              </ButtonLink>
            }
          />
        </Card>
      </div>
    );
  }

  const isSelf = currentAdmin?.uid === employee.uid;
  const todayIST = getISTDateKey();
  const todayAttendance = activity.attendanceRecords.find((record) => record.dateKey === todayIST);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <ButtonLink
          to={ROUTES.employees}
          variant="secondary"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Employees
        </ButtonLink>
      </div>

      <PageHeader
        title={employee.name}
        description="Employee identity, account permissions, attendance summary, and live session visibility."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setEditOpen(true)}
              leftIcon={<Pencil className="h-4 w-4" />}
            >
              Edit Profile
            </Button>
            <Button
              variant={employee.status === 'active' ? 'danger' : 'primary'}
              disabled={isSelf && employee.status === 'active'}
              title={
                isSelf && employee.status === 'active'
                  ? 'Cannot deactivate your own signed-in Admin account'
                  : undefined
              }
              onClick={() => setToggleStatusOpen(true)}
              leftIcon={
                employee.status === 'active' ? (
                  <UserX className="h-4 w-4" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )
              }
            >
              {employee.status === 'active' ? 'Deactivate Account' : 'Reactivate Account'}
            </Button>
          </>
        }
      />

      <Card padding="lg">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <EmployeeAvatar
              name={employee.name}
              photoURL={employee.photoURL}
              status={employee.status}
              size="lg"
            />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <EmployeeIdChip employeeId={employee.employeeId} className="px-2.5 py-1 text-sm" />
                <StatusBadge
                  tone={employee.status === 'active' ? 'active' : 'inactive'}
                  label={employee.status === 'active' ? 'Active' : 'Inactive'}
                />
                <StatusBadge
                  tone={employee.role === 'admin' ? 'working' : 'available'}
                  label={employee.role === 'admin' ? 'Admin' : 'Employee'}
                />
              </div>
              <p className="text-sm text-slate-600">
                {employee.designation?.trim() ? employee.designation : 'No designation assigned'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <p className="text-slate-500">Joining Date (IST)</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {formatISTDate(employee.createdAt)}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Email Address</p>
              <p className="mt-0.5 truncate text-sm font-medium text-slate-900">{employee.email}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Phone Number</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">
                {employee.phoneNumber?.trim() ? employee.phoneNumber : 'Not provided'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Designation</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">
                {employee.designation?.trim() ? employee.designation : 'Not specified'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Firebase Auth UID</p>
              <p className="mt-0.5 truncate font-mono text-xs text-slate-700">{employee.uid}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Profile Last Updated</p>
              <p className="mt-0.5 font-mono text-xs text-slate-700 tabular-nums">
                {formatISTDateTime(employee.updatedAt)}
              </p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Attendance Summary"
            description="Daily check-ins recorded in Asia/Kolkata (IST)."
            action={
              todayAttendance ? (
                <StatusBadge
                  tone="checked_in"
                  label={`Checked In · ${formatISTTime(todayAttendance.checkedInAt)}`}
                />
              ) : (
                <StatusBadge tone="not_checked_in" label="Not Checked In Today" />
              )
            }
          />
          <div className="mt-5">
            {activityLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : activity.attendanceRecords.length === 0 ? (
              <EmptyState
                embedded
                icon={<CalendarCheck className="h-5 w-5" strokeWidth={1.75} />}
                title="No attendance records yet"
                description="Daily check-in records for this employee will appear here once they check in."
              />
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-slate-500">
                  Recent check-ins ({activity.attendanceRecords.length} recorded)
                </p>
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {activity.attendanceRecords.slice(0, 7).map((record) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-mono font-medium text-slate-800 tabular-nums">
                        {record.dateKey}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {formatISTTime(record.checkedInAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Current Active Work Sessions"
            description="Concurrent client website tasks currently running."
            action={
              <StatusBadge
                tone={activity.activeSessions.length > 0 ? 'working' : 'completed'}
                label={`${activity.activeSessions.length} Active`}
              />
            }
          />
          <div className="mt-5">
            {activityLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : activity.activeSessions.length === 0 ? (
              <EmptyState
                embedded
                icon={<Activity className="h-5 w-5" strokeWidth={1.75} />}
                title="No active work sessions"
                description="Active website work sessions started by this employee will appear here in real time."
              />
            ) : (
              <div className="space-y-3">
                {activity.activeSessions.map((session) => (
                  <div
                    key={session.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {resolveWebsiteDisplayName({
                          websiteId: session.websiteId,
                          websiteName: session.websiteName,
                        })}
                      </span>
                      <StatusBadge tone="working" label="Active" />
                    </div>
                    <p className="mt-1 text-slate-600">{session.description}</p>
                    <p className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
                      IST Date: {session.dateKey}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <EditEmployeeModal
        employee={employee}
        open={editOpen}
        onClose={() => setEditOpen(false)}
      />

      <ToggleEmployeeStatusModal
        employee={employee}
        open={toggleStatusOpen}
        onClose={() => setToggleStatusOpen(false)}
      />
    </div>
  );
}
