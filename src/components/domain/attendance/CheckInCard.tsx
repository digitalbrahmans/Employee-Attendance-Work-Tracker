import { AlertCircle, CalendarCheck, CheckCircle2, Clock } from 'lucide-react';
import { Button, Card, EmployeeIdChip, Skeleton, StatusBadge } from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useIstClock } from '@/src/hooks/useIstClock';
import { useTodayAttendance } from '@/src/hooks/useTodayAttendance';
import { cn } from '@/src/utils/cn';
import { formatISTTime } from '@/src/utils/timezone';

interface CheckInCardProps {
  compact?: boolean;
}

export function CheckInCard({ compact = false }: CheckInCardProps) {
  const { profile } = useAuth();
  const { fullDate, headerClock, dateKey } = useIstClock();
  const { todayRecord, loading, checkingIn, error, checkIn } = useTodayAttendance();

  const isCheckedIn = Boolean(todayRecord);
  const checkInTimeLabel = todayRecord ? formatISTTime(todayRecord.checkedInAt) : null;

  return (
    <Card
      padding={compact ? 'md' : 'lg'}
      className={cn(
        'transition-colors',
        isCheckedIn && 'border-emerald-200 bg-emerald-50/40',
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              {compact ? 'Personal Daily Check-In' : 'Daily Attendance'}
            </h2>
            {loading ? (
              <Skeleton className="h-5 w-24 rounded-md" />
            ) : isCheckedIn ? (
              <StatusBadge tone="checked_in" label="Checked In Today" />
            ) : (
              <StatusBadge tone="not_checked_in" label="Not Checked In" />
            )}
            {profile?.employeeId ? <EmployeeIdChip employeeId={profile.employeeId} /> : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
              {fullDate}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>{headerClock}</span>
          </div>

          {loading ? (
            <Skeleton className="mt-1 h-4 w-72 max-w-full" />
          ) : isCheckedIn && todayRecord ? (
            <p className="text-sm text-emerald-900">
              Checked in for <span className="font-mono font-medium">{todayRecord.dateKey}</span> at{' '}
              <span className="font-mono font-semibold tabular-nums">{checkInTimeLabel}</span>. Daily
              attendance is Check-In only (Asia/Kolkata).
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              Signed in as <span className="font-medium text-slate-900">{profile?.name}</span>. Record
              your one-time daily check-in for{' '}
              <span className="font-mono text-xs font-medium text-slate-700">{dateKey}</span>{' '}
              (Check-In only, independent of website work sessions).
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
          {loading ? (
            <Skeleton className="h-10 w-36 rounded-lg" />
          ) : isCheckedIn ? (
            <Button
              variant="secondary"
              disabled
              leftIcon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              className="border-emerald-200 bg-white text-emerald-800 disabled:opacity-90"
            >
              Checked In · {checkInTimeLabel}
            </Button>
          ) : (
            <Button
              variant="primary"
              isLoading={checkingIn}
              disabled={!profile || profile.status !== 'active'}
              onClick={() => void checkIn()}
              leftIcon={<CalendarCheck className="h-4 w-4" />}
            >
              {checkingIn ? 'Checking In...' : 'Check In Now'}
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      ) : null}
    </Card>
  );
}
