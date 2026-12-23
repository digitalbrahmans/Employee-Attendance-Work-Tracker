import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { DeleteAttendanceModal } from '@/src/components/domain/attendance/DeleteAttendanceModal';
import { EmployeeAvatar } from '@/src/components/domain/employees/EmployeeAvatar';
import {
  Button,
  Card,
  CardHeader,
  EmployeeIdChip,
  EmptyState,
  Select,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { useIstClock } from '@/src/hooks/useIstClock';
import {
  fetchAdminAttendanceByRange,
  subscribeToAdminAttendanceByDate,
} from '@/src/services/attendanceService';
import { parseEmployeeIdNumber, subscribeToEmployees } from '@/src/services/employeeService';
import type { AttendanceRecord, UserProfile } from '@/src/types';
import { formatISTDate, formatISTTime, toDate } from '@/src/utils/timezone';

type ViewMode = 'single_date' | 'date_range';
type SingleDateStatusFilter = 'all' | 'checked_in' | 'not_checked_in';

interface DailyTeamRow {
  uid: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  photoURL?: string;
  accountStatus: 'active' | 'inactive';
  checkedIn: boolean;
  record: AttendanceRecord | null;
}

const PAGE_SIZE = 15;

export function AdminAttendanceDashboard() {
  const { dateKey: todayDateKey } = useIstClock();

  const [viewMode, setViewMode] = useState<ViewMode>('single_date');
  const [selectedDate, setSelectedDate] = useState<string>(todayDateKey);
  const [fromDate, setFromDate] = useState<string>(todayDateKey);
  const [toDateRange, setToDateRange] = useState<string>(todayDateKey);

  const [selectedEmployeeUid, setSelectedEmployeeUid] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<SingleDateStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState<boolean>(true);
  const [employeesError, setEmployeesError] = useState<string | null>(null);

  const [dateRecords, setDateRecords] = useState<AttendanceRecord[]>([]);
  const [dateLoading, setDateLoading] = useState<boolean>(true);
  const [dateError, setDateError] = useState<string | null>(null);

  const [rangeRecords, setRangeRecords] = useState<AttendanceRecord[]>([]);
  const [rangeLoading, setRangeLoading] = useState<boolean>(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const [retryNonce, setRetryNonce] = useState<number>(0);
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);

  useEffect(() => {
    setEmployeesLoading(true);
    setEmployeesError(null);

    const unsubscribe = subscribeToEmployees(
      (list) => {
        setEmployees(list);
        setEmployeesLoading(false);
        setEmployeesError(null);
      },
      (err) => {
        setEmployeesError(err.message || 'Unable to load employee directory.');
        setEmployeesLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [retryNonce]);

  useEffect(() => {
    if (viewMode !== 'single_date' || !selectedDate) {
      return;
    }

    setDateLoading(true);
    setDateError(null);

    const unsubscribe = subscribeToAdminAttendanceByDate(
      selectedDate,
      (records) => {
        setDateRecords(records);
        setDateLoading(false);
        setDateError(null);
      },
      (err) => {
        setDateError(err.message || 'Unable to load attendance records for selected date.');
        setDateLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [viewMode, selectedDate, retryNonce]);

  const loadRange = useCallback(async () => {
    if (viewMode !== 'date_range') {
      return;
    }
    setRangeLoading(true);
    setRangeError(null);

    try {
      const list = await fetchAdminAttendanceByRange(fromDate, toDateRange, 500);
      setRangeRecords(list);
    } catch (err) {
      setRangeError(
        err instanceof Error
          ? err.message
          : 'Unable to load attendance logs for the selected date range.',
      );
    } finally {
      setRangeLoading(false);
    }
  }, [viewMode, fromDate, toDateRange]);

  useEffect(() => {
    if (viewMode === 'date_range') {
      void loadRange();
    }
  }, [viewMode, loadRange, retryNonce]);

  const employeeOptions = useMemo(() => {
    const sorted = [...employees].sort(
      (a, b) => parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId),
    );
    return [
      { value: 'all', label: 'All team members' },
      ...sorted.map((emp) => ({
        value: emp.uid,
        label: `${emp.employeeId} · ${emp.name}${emp.status === 'inactive' ? ' (Inactive)' : ''}`,
      })),
    ];
  }, [employees]);

  const singleDateRows = useMemo<DailyTeamRow[]>(() => {
    const recordsByUid = new Map<string, AttendanceRecord>();
    for (const record of dateRecords) {
      recordsByUid.set(record.uid, record);
    }

    const employeesByUid = new Map<string, UserProfile>();
    for (const emp of employees) {
      employeesByUid.set(emp.uid, emp);
    }

    const combined: DailyTeamRow[] = [];

    for (const emp of employees) {
      const rec = recordsByUid.get(emp.uid) ?? null;
      // Include all active employees (to highlight Not Checked In) plus inactive users only if they checked in on that date.
      if (emp.status === 'active' || rec !== null) {
        combined.push({
          uid: emp.uid,
          employeeId: emp.employeeId,
          employeeName: emp.name,
          designation: emp.designation,
          photoURL: emp.photoURL,
          accountStatus: emp.status,
          checkedIn: rec !== null,
          record: rec,
        });
      }
    }

    // Fallback in case an attendance doc exists for a UID not yet loaded in directory slice
    for (const rec of dateRecords) {
      if (!employeesByUid.has(rec.uid)) {
        combined.push({
          uid: rec.uid,
          employeeId: rec.employeeId,
          employeeName: rec.employeeName,
          designation: '',
          accountStatus: 'active',
          checkedIn: true,
          record: rec,
        });
      }
    }

    combined.sort((a, b) => {
      if (a.checkedIn !== b.checkedIn) {
        return a.checkedIn ? -1 : 1;
      }
      if (a.checkedIn && b.checkedIn && a.record && b.record) {
        const aTime = toDate(a.record.checkedInAt)?.getTime() ?? 0;
        const bTime = toDate(b.record.checkedInAt)?.getTime() ?? 0;
        return aTime - bTime;
      }
      return parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId);
    });

    return combined;
  }, [employees, dateRecords]);

  const singleDateSummary = useMemo(() => {
    const activeTotal = singleDateRows.filter((row) => row.accountStatus === 'active').length;
    const checkedInTotal = singleDateRows.filter((row) => row.checkedIn).length;
    const notCheckedInTotal = singleDateRows.filter(
      (row) => !row.checkedIn && row.accountStatus === 'active',
    ).length;
    const attendanceRate =
      activeTotal > 0 ? Math.round((checkedInTotal / activeTotal) * 100) : 0;

    return {
      activeTotal,
      checkedInTotal,
      notCheckedInTotal,
      attendanceRate,
    };
  }, [singleDateRows]);

  const filteredSingleDateRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return singleDateRows.filter((row) => {
      if (selectedEmployeeUid !== 'all' && row.uid !== selectedEmployeeUid) {
        return false;
      }
      if (statusFilter === 'checked_in' && !row.checkedIn) {
        return false;
      }
      if (statusFilter === 'not_checked_in' && row.checkedIn) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        row.employeeName.toLowerCase().includes(q) ||
        row.employeeId.toLowerCase().includes(q) ||
        row.designation.toLowerCase().includes(q)
      );
    });
  }, [singleDateRows, selectedEmployeeUid, statusFilter, searchQuery]);

  const filteredRangeRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rangeRecords.filter((rec) => {
      if (selectedEmployeeUid !== 'all' && rec.uid !== selectedEmployeeUid) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        rec.employeeName.toLowerCase().includes(q) ||
        rec.employeeId.toLowerCase().includes(q)
      );
    });
  }, [rangeRecords, selectedEmployeeUid, searchQuery]);

  const rangeSummary = useMemo(() => {
    const uniqueEmployees = new Set(filteredRangeRecords.map((item) => item.uid)).size;
    const uniqueDates = new Set(filteredRangeRecords.map((item) => item.dateKey)).size;
    return {
      totalRecords: filteredRangeRecords.length,
      uniqueEmployees,
      uniqueDates,
    };
  }, [filteredRangeRecords]);

  useEffect(() => {
    setCurrentPage(1);
  }, [viewMode, selectedDate, fromDate, toDateRange, selectedEmployeeUid, statusFilter, searchQuery]);

  const activeItemsLength =
    viewMode === 'single_date' ? filteredSingleDateRows.length : filteredRangeRecords.length;
  const totalPages = Math.max(1, Math.ceil(activeItemsLength / PAGE_SIZE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedSingleDateRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredSingleDateRows.slice(start, start + PAGE_SIZE);
  }, [filteredSingleDateRows, currentPage]);

  const paginatedRangeRecords = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRangeRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRangeRecords, currentPage]);

  const isLoading =
    viewMode === 'single_date'
      ? employeesLoading || dateLoading
      : employeesLoading || rangeLoading;
  const activeError =
    viewMode === 'single_date' ? dateError || employeesError : rangeError || employeesError;

  const hasFilters =
    selectedEmployeeUid !== 'all' ||
    searchQuery.trim().length > 0 ||
    (viewMode === 'single_date' && statusFilter !== 'all');

  return (
    <div className="space-y-6">
      {viewMode === 'single_date' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card padding="md">
            <p className="text-xs font-medium text-slate-500">Active Team Members</p>
            {isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                {singleDateSummary.activeTotal}
              </p>
            )}
          </Card>

          <Card padding="md">
            <p className="text-xs font-medium text-slate-500">Checked In ({selectedDate})</p>
            {isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
                {singleDateSummary.checkedInTotal}
              </p>
            )}
          </Card>

          <Card padding="md">
            <p className="text-xs font-medium text-slate-500">Not Checked In</p>
            {isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold text-amber-700 tabular-nums">
                {singleDateSummary.notCheckedInTotal}
              </p>
            )}
          </Card>

          <Card padding="md">
            <p className="text-xs font-medium text-slate-500">Daily Check-In Rate</p>
            {isLoading ? (
              <Skeleton className="mt-2 h-8 w-20" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold text-blue-600 tabular-nums">
                {singleDateSummary.attendanceRate}%
              </p>
            )}
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card padding="md">
            <p className="text-xs font-medium text-slate-500">Check-Ins Found</p>
            {isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                {rangeSummary.totalRecords}
              </p>
            )}
          </Card>

          <Card padding="md">
            <p className="text-xs font-medium text-slate-500">Employees Checked In</p>
            {isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
                {rangeSummary.uniqueEmployees}
              </p>
            )}
          </Card>

          <Card padding="md">
            <p className="text-xs font-medium text-slate-500">IST Dates With Records</p>
            {isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold text-blue-600 tabular-nums">
                {rangeSummary.uniqueDates}
              </p>
            )}
          </Card>
        </div>
      )}

      <Card padding="none">
        <div className="border-b border-slate-200 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardHeader
              title="Team Attendance Monitor"
              description={
                viewMode === 'single_date'
                  ? `Live team check-in coverage for ${selectedDate} (Asia/Kolkata).`
                  : `Stored check-in records from ${fromDate} to ${toDateRange} (Asia/Kolkata).`
              }
            />

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
                role="tablist"
                aria-label="Attendance view mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'single_date'}
                  onClick={() => setViewMode('single_date')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    viewMode === 'single_date'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Daily Overview
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'date_range'}
                  onClick={() => setViewMode('date_range')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    viewMode === 'date_range'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Date Range Logs
                </button>
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setRetryNonce((n) => n + 1)}
                isLoading={isLoading}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Refresh
              </Button>

              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteModalOpen(true)}
                disabled={employeesLoading}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Delete Records
              </Button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {viewMode === 'single_date' ? (
              <div className="lg:col-span-3">
                <label
                  htmlFor="admin-attendance-date"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  IST Date
                </label>
                <input
                  id="admin-attendance-date"
                  type="date"
                  value={selectedDate}
                  max={todayDateKey}
                  onChange={(event) => setSelectedDate(event.target.value || todayDateKey)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            ) : (
              <>
                <div className="lg:col-span-2">
                  <label
                    htmlFor="admin-range-from"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    From Date (IST)
                  </label>
                  <input
                    id="admin-range-from"
                    type="date"
                    value={fromDate}
                    max={toDateRange || todayDateKey}
                    onChange={(event) => setFromDate(event.target.value || todayDateKey)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label
                    htmlFor="admin-range-to"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    To Date (IST)
                  </label>
                  <input
                    id="admin-range-to"
                    type="date"
                    value={toDateRange}
                    min={fromDate || undefined}
                    max={todayDateKey}
                    onChange={(event) => setToDateRange(event.target.value || todayDateKey)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </>
            )}

            <div className={viewMode === 'single_date' ? 'lg:col-span-3' : 'lg:col-span-4'}>
              <Select
                label="Employee"
                labelSize="xs"
                value={selectedEmployeeUid}
                onChange={(event) => setSelectedEmployeeUid(event.target.value)}
                options={employeeOptions}
              />
            </div>

            {viewMode === 'single_date' ? (
              <div className="lg:col-span-2">
                <Select
                  label="Check-In Status"
                  labelSize="xs"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as SingleDateStatusFilter)
                  }
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'checked_in', label: 'Checked In' },
                    { value: 'not_checked_in', label: 'Not Checked In' },
                  ]}
                />
              </div>
            ) : null}

            <div className={viewMode === 'single_date' ? 'lg:col-span-4' : 'lg:col-span-4'}>
              <label
                htmlFor="admin-attendance-search"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Search Employee
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  id="admin-attendance-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Name or DB001..."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>
          </div>

          {hasFilters ? (
            <div className="mt-3 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedEmployeeUid('all');
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
              >
                Clear Filters
              </Button>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : activeError ? (
          <div className="p-6">
            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" strokeWidth={1.75} />
                <div>
                  <p className="text-sm font-semibold text-red-900">
                    Unable to load team attendance
                  </p>
                  <p className="mt-0.5 text-xs text-red-700">{activeError}</p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setRetryNonce((n) => n + 1)}
              >
                Retry
              </Button>
            </div>
          </div>
        ) : viewMode === 'single_date' ? (
          filteredSingleDateRows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                embedded
                icon={<CalendarCheck className="h-5 w-5" strokeWidth={1.75} />}
                title="No matching team records"
                description="No active employees or attendance records match your current filters."
                action={
                  hasFilters ? (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSelectedEmployeeUid('all');
                        setStatusFilter('all');
                        setSearchQuery('');
                      }}
                    >
                      Reset Filters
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
                        Employee ID
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Employee
                      </th>
                      <th scope="col" className="px-5 py-3">
                        IST Date
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Check-In Time
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Attendance Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                    {paginatedSingleDateRows.map((row) => (
                      <tr key={row.uid} className="transition-colors hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <EmployeeIdChip employeeId={row.employeeId} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <EmployeeAvatar name={row.employeeName} photoURL={row.photoURL} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900">
                                {row.employeeName}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {row.designation || 'Team Member'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                          {selectedDate}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                          {row.record ? formatISTTime(row.record.checkedInAt) : '—'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          {row.checkedIn ? (
                            <StatusBadge tone="checked_in" label="Checked In" />
                          ) : (
                            <StatusBadge tone="not_checked_in" label="Not Checked In" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-200 md:hidden">
                {paginatedSingleDateRows.map((row) => (
                  <div key={row.uid} className="space-y-2.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <EmployeeAvatar name={row.employeeName} photoURL={row.photoURL} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {row.employeeName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {row.designation || 'Team Member'}
                          </p>
                        </div>
                      </div>
                      <EmployeeIdChip employeeId={row.employeeId} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-600 tabular-nums">
                        {row.record ? formatISTTime(row.record.checkedInAt) : 'Not checked in'}
                      </span>
                      {row.checkedIn ? (
                        <StatusBadge tone="checked_in" label="Checked In" />
                      ) : (
                        <StatusBadge tone="not_checked_in" label="Not Checked In" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )
        ) : filteredRangeRecords.length === 0 ? (
          <div className="p-6">
            <EmptyState
              embedded
              icon={<CalendarCheck className="h-5 w-5" strokeWidth={1.75} />}
              title="No attendance records in date range"
              description={`No check-ins were recorded between ${fromDate} and ${toDateRange} matching your filters.`}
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
                      Employee Name
                    </th>
                    <th scope="col" className="px-5 py-3">
                      Check-In Time
                    </th>
                    <th scope="col" className="px-5 py-3">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                  {paginatedRangeRecords.map((rec) => (
                    <tr key={rec.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="font-medium text-slate-900">
                          {formatISTDate(`${rec.dateKey}T12:00:00+05:30`)}
                        </div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {rec.dateKey}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <EmployeeIdChip employeeId={rec.employeeId} />
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {rec.employeeName}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                        {formatISTTime(rec.checkedInAt)}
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
              {paginatedRangeRecords.map((rec) => (
                <div key={rec.id} className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rec.employeeName}</p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">{rec.dateKey}</p>
                    </div>
                    <EmployeeIdChip employeeId={rec.employeeId} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {formatISTTime(rec.checkedInAt)}
                    </span>
                    <StatusBadge tone="checked_in" label="Checked In" />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!isLoading && !activeError && activeItemsLength > 0 ? (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 text-xs text-slate-600 sm:flex-row">
            <p className="tabular-nums">
              Showing{' '}
              <span className="font-semibold text-slate-900">
                {(currentPage - 1) * PAGE_SIZE + 1}
              </span>
              –
              <span className="font-semibold text-slate-900">
                {Math.min(currentPage * PAGE_SIZE, activeItemsLength)}
              </span>{' '}
              of <span className="font-semibold text-slate-900">{activeItemsLength}</span>{' '}
              {viewMode === 'single_date' ? 'team members' : 'records'}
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
        ) : null}
      </Card>

      <DeleteAttendanceModal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        employees={employees}
        defaultFromDate={viewMode === 'single_date' ? selectedDate : fromDate}
        defaultToDate={viewMode === 'single_date' ? selectedDate : toDateRange}
        defaultEmployeeUid={selectedEmployeeUid}
        onDeleted={() => setRetryNonce((n) => n + 1)}
      />
    </div>
  );
}
