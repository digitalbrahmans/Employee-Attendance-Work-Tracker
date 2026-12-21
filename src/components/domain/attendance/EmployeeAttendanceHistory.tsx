import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarCheck, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  EmployeeIdChip,
  EmptyState,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTodayAttendance } from '@/src/hooks/useTodayAttendance';
import { fetchMyAttendanceHistory } from '@/src/services/attendanceService';
import type { AttendanceRecord } from '@/src/types';
import { formatISTDate, formatISTTime, getISTDateKey } from '@/src/utils/timezone';

const PAGE_SIZE = 10;

export function EmployeeAttendanceHistory() {
  const { profile } = useAuth();
  const { todayRecord, dateKey: currentIstDateKey } = useTodayAttendance();

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const uid = profile?.uid ?? null;

  const loadHistory = useCallback(async () => {
    if (!uid) {
      setRecords([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const list = await fetchMyAttendanceHistory(uid, 365);
      setRecords(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your personal attendance history.',
      );
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, todayRecord?.id]);

  const currentMonthPrefix = useMemo(() => {
    const today = currentIstDateKey || getISTDateKey();
    return today.slice(0, 7);
  }, [currentIstDateKey]);

  const thisMonthCount = useMemo(
    () => records.filter((item) => item.dateKey.startsWith(currentMonthPrefix)).length,
    [records, currentMonthPrefix],
  );

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      if (fromDate && item.dateKey < fromDate) {
        return false;
      }
      if (toDate && item.dateKey > toDate) {
        return false;
      }
      return true;
    });
  }, [records, fromDate, toDate]);

  useEffect(() => {
    setCurrentPage(1);
  }, [fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, currentPage]);

  const latestRecord = records[0] ?? null;
  const hasFilters = Boolean(fromDate || toDate);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Total Recorded Check-Ins</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {records.length}
            </p>
          )}
        </Card>

        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">This Month ({currentMonthPrefix} IST)</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
              {thisMonthCount}
            </p>
          )}
        </Card>

        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Latest Check-In</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-36" />
          ) : latestRecord ? (
            <div className="mt-2">
              <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                {formatISTTime(latestRecord.checkedInAt)}
              </p>
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {formatISTDate(`${latestRecord.dateKey}T12:00:00+05:30`)}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm font-medium text-slate-500">No records yet</p>
          )}
        </Card>
      </div>

      <Card padding="none">
        <div className="border-b border-slate-200 p-5">
          <CardHeader
            title="My Attendance History"
            description="Your personal daily check-in log in Asia/Kolkata (IST). Check-out is not required under v1.0 policy."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadHistory()}
                isLoading={loading}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Refresh
              </Button>
            }
          />

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full sm:w-44">
              <label
                htmlFor="my-attendance-from"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                From Date (IST)
              </label>
              <input
                id="my-attendance-from"
                type="date"
                value={fromDate}
                max={toDate || currentIstDateKey}
                onChange={(event) => setFromDate(event.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="w-full sm:w-44">
              <label
                htmlFor="my-attendance-to"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                To Date (IST)
              </label>
              <input
                id="my-attendance-to"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                max={currentIstDateKey}
                onChange={(event) => setToDate(event.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
              >
                Reset Dates
              </Button>
            ) : null}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <div className="p-6">
            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" strokeWidth={1.75} />
                <div>
                  <p className="text-sm font-semibold text-red-900">Unable to load attendance history</p>
                  <p className="mt-0.5 text-xs text-red-700">{error}</p>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => void loadHistory()}>
                Retry
              </Button>
            </div>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-6">
            <EmptyState
              embedded
              icon={<CalendarCheck className="h-5 w-5" strokeWidth={1.75} />}
              title={hasFilters ? 'No check-ins in selected dates' : 'No attendance records yet'}
              description={
                hasFilters
                  ? 'Try clearing or widening your IST date filter to see past check-ins.'
                  : 'Click "Check In Now" above to record your first daily attendance in Asia/Kolkata.'
              }
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setFromDate('');
                      setToDate('');
                    }}
                  >
                    Clear Date Filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200 text-left">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">
                      IST Date
                    </th>
                    <th scope="col" className="px-5 py-3">
                      Employee ID
                    </th>
                    <th scope="col" className="px-5 py-3">
                      Check-In Time
                    </th>
                    <th scope="col" className="px-5 py-3">
                      Timezone
                    </th>
                    <th scope="col" className="px-5 py-3">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                  {paginatedRecords.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="font-medium text-slate-900">
                          {formatISTDate(`${item.dateKey}T12:00:00+05:30`)}
                        </div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {item.dateKey}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <EmployeeIdChip employeeId={item.employeeId} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                        {formatISTTime(item.checkedInAt)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-500">
                        {item.timezone}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <StatusBadge tone="checked_in" label="Checked In" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-200 md:hidden">
              {paginatedRecords.map((item) => (
                <div key={item.id} className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {formatISTDate(`${item.dateKey}T12:00:00+05:30`)}
                      </p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">{item.dateKey}</p>
                    </div>
                    <StatusBadge tone="checked_in" label="Checked In" />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatISTTime(item.checkedInAt)}
                    </span>
                    <EmployeeIdChip employeeId={item.employeeId} />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 text-xs text-slate-600 sm:flex-row">
              <p className="tabular-nums">
                Showing{' '}
                <span className="font-semibold text-slate-900">
                  {(currentPage - 1) * PAGE_SIZE + 1}
                </span>
                –
                <span className="font-semibold text-slate-900">
                  {Math.min(currentPage * PAGE_SIZE, filteredRecords.length)}
                </span>{' '}
                of <span className="font-semibold text-slate-900">{filteredRecords.length}</span>{' '}
                check-ins
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Previous
                </Button>
                <span className="px-2 font-mono tabular-nums">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
