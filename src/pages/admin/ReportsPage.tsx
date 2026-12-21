import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Search,
} from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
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
import {
  useAdminReports,
  type ReportActiveTab,
  type ReportDatePreset,
} from '@/src/hooks/useAdminReports';
import type {
  ReportAttendanceStatusFilter,
  ReportSessionStatusFilter,
} from '@/src/services/reportService';
import { formatISTDate } from '@/src/utils/timezone';

const PAGE_SIZE = 15;

const PRESET_OPTIONS: { value: Exclude<ReportDatePreset, 'custom'>; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
];

const WEBSITE_STATUS_BADGE: Record<
  'active' | 'maintenance' | 'archived',
  { tone: 'active' | 'maintenance' | 'archived'; label: string }
> = {
  active: { tone: 'active', label: 'Active' },
  maintenance: { tone: 'maintenance', label: 'Maintenance' },
  archived: { tone: 'archived', label: 'Archived' },
};

function formatDateKeyForDisplay(dateKey: string): string {
  return formatISTDate(`${dateKey}T00:00:00+05:30`);
}

export function ReportsPage() {
  const {
    todayDateKey,
    preset,
    fromDateKey,
    toDateKey,
    applyPreset,
    updateFromDate,
    updateToDate,
    activeTab,
    setActiveTab,
    employeeUid,
    setEmployeeUid,
    websiteId,
    setWebsiteId,
    attendanceStatus,
    setAttendanceStatus,
    sessionStatus,
    setSessionStatus,
    searchQuery,
    setSearchQuery,
    resetFilters,
    refresh,
    dataset,
    members,
    websites,
    attendanceRows,
    includesNotCheckedInExpansion,
    sessionRows,
    employeeSummaries,
    websiteSummaries,
    stats,
    loading,
    error,
    exportingAttendance,
    exportingSessions,
    exportAttendanceCsv,
    exportWorkSessionsCsv,
  } = useAdminReports();

  const [attendancePage, setAttendancePage] = useState(1);
  const [sessionsPage, setSessionsPage] = useState(1);

  useEffect(() => {
    setAttendancePage(1);
    setSessionsPage(1);
  }, [fromDateKey, toDateKey, employeeUid, websiteId, attendanceStatus, sessionStatus, searchQuery]);

  const employeeOptions = useMemo(
    () => [
      { value: 'all', label: 'All employees' },
      ...members.map((member) => ({
        value: member.uid,
        label:
          member.status === 'inactive'
            ? `${member.employeeId} · ${member.name} (Inactive)`
            : `${member.employeeId} · ${member.name}`,
      })),
    ],
    [members],
  );

  const websiteOptions = useMemo(
    () => [
      { value: 'all', label: 'All websites' },
      ...websites.map((site) => ({
        value: site.id,
        label: site.status === 'archived' ? `${site.name} (Archived)` : site.name,
      })),
    ],
    [websites],
  );

  const totalAttendancePages = Math.max(1, Math.ceil(attendanceRows.length / PAGE_SIZE));
  const safeAttendancePage = Math.min(attendancePage, totalAttendancePages);
  const paginatedAttendance = useMemo(() => {
    const start = (safeAttendancePage - 1) * PAGE_SIZE;
    return attendanceRows.slice(start, start + PAGE_SIZE);
  }, [attendanceRows, safeAttendancePage]);

  const totalSessionsPages = Math.max(1, Math.ceil(sessionRows.length / PAGE_SIZE));
  const safeSessionsPage = Math.min(sessionsPage, totalSessionsPages);
  const paginatedSessions = useMemo(() => {
    const start = (safeSessionsPage - 1) * PAGE_SIZE;
    return sessionRows.slice(start, start + PAGE_SIZE);
  }, [sessionRows, safeSessionsPage]);

  const hasActiveFilters =
    employeeUid !== 'all' ||
    websiteId !== 'all' ||
    attendanceStatus !== 'all' ||
    sessionStatus !== 'all' ||
    searchQuery.trim().length > 0;

  const isTruncated = Boolean(dataset?.attendanceTruncated || dataset?.sessionsTruncated);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Admin attendance and task-based work reports with IST filtering and safe CSV exports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={refresh}
              disabled={loading}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              onClick={exportAttendanceCsv}
              isLoading={exportingAttendance}
              disabled={loading || Boolean(error) || exportingAttendance || attendanceRows.length === 0}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export Attendance CSV
            </Button>
            <Button
              variant="primary"
              onClick={exportWorkSessionsCsv}
              isLoading={exportingSessions}
              disabled={loading || Boolean(error) || exportingSessions || sessionRows.length === 0}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export Work CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Attendance Check-Ins</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {stats.checkInCount}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Work Tasks Logged</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {stats.totalTasks}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Completed Tasks</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
              {stats.completedTasks}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Websites Worked On</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-blue-700 tabular-nums">
              {stats.websitesWorkedCount}
            </p>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="IST Date Range & Filters"
          description={`All date boundaries use Asia/Kolkata (IST). Today is ${todayDateKey}.`}
          action={
            hasActiveFilters ? (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : undefined
          }
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div
            className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="IST date range presets"
          >
            {PRESET_OPTIONS.map((option) => {
              const active = preset === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(option.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div>
            <label
              htmlFor="report-from-date"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              From Date (IST)
            </label>
            <input
              id="report-from-date"
              type="date"
              value={fromDateKey}
              max={toDateKey || todayDateKey}
              onChange={(event) => updateFromDate(event.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="report-to-date"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              To Date (IST)
            </label>
            <input
              id="report-to-date"
              type="date"
              value={toDateKey}
              min={fromDateKey || undefined}
              max={todayDateKey}
              onChange={(event) => updateToDate(event.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <Select
            label="Employee"
            labelSize="xs"
            value={employeeUid}
            onChange={(event) => setEmployeeUid(event.target.value)}
            options={employeeOptions}
          />

          <Select
            label="Website (Work)"
            labelSize="xs"
            value={websiteId}
            onChange={(event) => setWebsiteId(event.target.value)}
            options={websiteOptions}
          />

          {activeTab === 'attendance' ? (
            <Select
              label="Check-In Status"
              labelSize="xs"
              value={attendanceStatus}
              onChange={(event) =>
                setAttendanceStatus(event.target.value as ReportAttendanceStatusFilter)
              }
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'checked_in', label: 'Checked In' },
                { value: 'not_checked_in', label: 'Not Checked In' },
              ]}
            />
          ) : (
            <Select
              label="Task Status"
              labelSize="xs"
              value={sessionStatus}
              onChange={(event) =>
                setSessionStatus(event.target.value as ReportSessionStatusFilter)
              }
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'completed', label: 'Completed' },
                { value: 'active', label: 'Active' },
              ]}
            />
          )}

          <div>
            <label
              htmlFor="report-search"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="report-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Employee, DB###, website, task..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>
        </div>

        {isTruncated && !loading && !error ? (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Showing up to 500 records per collection for this IST date range. Narrow your From/To
            dates if you need an exact full-period export for larger ranges.
          </div>
        ) : null}
      </Card>

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Report Data &amp; Breakdown</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              CSV downloads export all filtered rows for {fromDateKey} to {toDateKey} (IST).
            </p>
          </div>

          <div
            className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
            role="tablist"
            aria-label="Report dataset view"
          >
            {(
              [
                {
                  value: 'attendance',
                  label: `Attendance (${attendanceRows.length})`,
                  icon: CalendarCheck,
                },
                {
                  value: 'sessions',
                  label: `Work Tasks (${sessionRows.length})`,
                  icon: Briefcase,
                },
                {
                  value: 'summary',
                  label: 'Summary',
                  icon: BarChart3,
                },
              ] as const
            ).map((item) => {
              const active = activeTab === item.value;
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(item.value as ReportActiveTab)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5">
          {error ? (
            <EmptyState
              embedded
              icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
              title="Unable to load report data"
              description={error}
              action={
                <Button variant="secondary" onClick={refresh}>
                  Retry
                </Button>
              }
            />
          ) : loading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : activeTab === 'attendance' ? (
            <div className="space-y-4">
              {!includesNotCheckedInExpansion ? (
                <p className="text-xs text-slate-500">
                  Date ranges over 31 days display recorded check-ins only. Select 31 days or fewer
                  to include Not Checked In daily status rows.
                </p>
              ) : null}

              {attendanceRows.length === 0 ? (
                <EmptyState
                  embedded
                  icon={<CalendarCheck className="h-5 w-5" strokeWidth={1.75} />}
                  title="No attendance records match your filters"
                  description="Try widening the IST date range or clearing the employee/status filters."
                  action={
                    hasActiveFilters ? (
                      <Button variant="secondary" onClick={resetFilters}>
                        Reset Filters
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                    <table className="min-w-full divide-y divide-slate-200 text-left">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th scope="col" className="px-4 py-3">Date (IST)</th>
                          <th scope="col" className="px-4 py-3">Employee</th>
                          <th scope="col" className="px-4 py-3">Check-In Status</th>
                          <th scope="col" className="px-4 py-3">Check-In Time (IST)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                        {paginatedAttendance.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                              {formatDateKeyForDisplay(row.dateKey)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-slate-900">
                                  {row.employeeName}
                                </span>
                                <EmployeeIdChip employeeId={row.employeeId} />
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <StatusBadge
                                tone={row.checkedIn ? 'checked_in' : 'not_checked_in'}
                                label={row.checkedIn ? 'Checked In' : 'Not Checked In'}
                              />
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {row.checkInTimeIST}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-3 md:hidden">
                    {paginatedAttendance.map((row) => (
                      <div
                        key={row.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {row.employeeName}
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                              {formatDateKeyForDisplay(row.dateKey)}
                            </p>
                          </div>
                          <EmployeeIdChip employeeId={row.employeeId} />
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                          <StatusBadge
                            tone={row.checkedIn ? 'checked_in' : 'not_checked_in'}
                            label={row.checkedIn ? 'Checked In' : 'Not Checked In'}
                          />
                          <span className="font-mono text-xs text-slate-600 tabular-nums">
                            {row.checkInTimeIST}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {totalAttendancePages > 1 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600">
                      <span>
                        Page <strong className="text-slate-900">{safeAttendancePage}</strong> of{' '}
                        <strong className="text-slate-900">{totalAttendancePages}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={safeAttendancePage <= 1}
                          onClick={() => setAttendancePage((prev) => Math.max(1, prev - 1))}
                          leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                        >
                          Previous
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={safeAttendancePage >= totalAttendancePages}
                          onClick={() =>
                            setAttendancePage((prev) => Math.min(totalAttendancePages, prev + 1))
                          }
                          rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ) : activeTab === 'sessions' ? (
            sessionRows.length === 0 ? (
              <EmptyState
                embedded
                icon={<Briefcase className="h-5 w-5" strokeWidth={1.75} />}
                title="No work sessions match your filters"
                description="Try widening the IST date range or clearing the employee, website, or status filters."
                action={
                  hasActiveFilters ? (
                    <Button variant="secondary" onClick={resetFilters}>
                      Reset Filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-4">
                <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                  <table className="min-w-full divide-y divide-slate-200 text-left">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3">Date (IST)</th>
                        <th scope="col" className="px-4 py-3">Employee</th>
                        <th scope="col" className="px-4 py-3">Website</th>
                        <th scope="col" className="px-4 py-3">Task Description</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                      {paginatedSessions.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                            {formatDateKeyForDisplay(row.dateKey)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-900">
                                {row.employeeName}
                              </span>
                              <EmployeeIdChip employeeId={row.employeeId} />
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {row.websiteName}
                          </td>
                          <td className="max-w-md px-4 py-3 text-slate-600 break-words">
                            {row.description}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusBadge
                              tone={row.status === 'active' ? 'working' : 'completed'}
                              label={row.status === 'active' ? 'Active' : 'Completed'}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-3 md:hidden">
                  {paginatedSessions.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {row.employeeName} · {row.employeeId}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-medium text-blue-700">
                            {row.websiteName}
                          </p>
                        </div>
                        <StatusBadge
                          tone={row.status === 'active' ? 'working' : 'completed'}
                          label={row.status === 'active' ? 'Active' : 'Completed'}
                        />
                      </div>
                      <p className="text-xs text-slate-600 break-words">{row.description}</p>
                      <p className="border-t border-slate-100 pt-2 font-mono text-xs text-slate-500 tabular-nums">
                        {formatDateKeyForDisplay(row.dateKey)}
                      </p>
                    </div>
                  ))}
                </div>

                {totalSessionsPages > 1 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600">
                    <span>
                      Page <strong className="text-slate-900">{safeSessionsPage}</strong> of{' '}
                      <strong className="text-slate-900">{totalSessionsPages}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={safeSessionsPage <= 1}
                        onClick={() => setSessionsPage((prev) => Math.max(1, prev - 1))}
                        leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={safeSessionsPage >= totalSessionsPages}
                        onClick={() =>
                          setSessionsPage((prev) => Math.min(totalSessionsPages, prev + 1))
                        }
                        rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            )
          ) : (
            <div className="space-y-8">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Summary by Employee</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Attendance check-in days and task counts across the selected IST date range.
                </p>

                {employeeSummaries.length === 0 ? (
                  <div className="mt-3">
                    <EmptyState
                      embedded
                      icon={<BarChart3 className="h-5 w-5" strokeWidth={1.75} />}
                      title="No employee activity found"
                      description="Adjust your IST date range or filters to inspect employee summaries."
                    />
                  </div>
                ) : (
                  <>
                    <div className="mt-3 hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                      <table className="min-w-full divide-y divide-slate-200 text-left">
                        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th scope="col" className="px-4 py-3">Employee</th>
                            <th scope="col" className="px-4 py-3 text-right">Check-In Days</th>
                            <th scope="col" className="px-4 py-3 text-right">Total Tasks</th>
                            <th scope="col" className="px-4 py-3 text-right">Active</th>
                            <th scope="col" className="px-4 py-3 text-right">Completed</th>
                            <th scope="col" className="px-4 py-3 text-right">Websites</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                          {employeeSummaries.map((item) => (
                            <tr key={item.uid} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-slate-900">
                                    {item.employeeName}
                                  </span>
                                  <EmployeeIdChip employeeId={item.employeeId} />
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {item.checkInDays}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                {item.totalTasks}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-blue-700 tabular-nums">
                                {item.activeTasks}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                                {item.completedTasks}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {item.websitesCount}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-3 space-y-2.5 md:hidden">
                      {employeeSummaries.map((item) => (
                        <div
                          key={item.uid}
                          className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {item.employeeName}
                            </span>
                            <EmployeeIdChip employeeId={item.employeeId} />
                          </div>
                          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
                            <div>
                              Check-In Days:{' '}
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {item.checkInDays}
                              </span>
                            </div>
                            <div>
                              Total Tasks:{' '}
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {item.totalTasks}
                              </span>
                            </div>
                            <div>
                              Active:{' '}
                              <span className="font-mono font-semibold text-blue-700 tabular-nums">
                                {item.activeTasks}
                              </span>
                            </div>
                            <div>
                              Completed:{' '}
                              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                                {item.completedTasks}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="border-t border-slate-200 pt-6">
                <h3 className="text-sm font-semibold text-slate-900">Summary by Website</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Client website task counts and contributor totals for the selected period.
                </p>

                {websiteSummaries.length === 0 ? (
                  <div className="mt-3">
                    <EmptyState
                      embedded
                      icon={<Briefcase className="h-5 w-5" strokeWidth={1.75} />}
                      title="No website tasks logged in this range"
                      description="Work tasks logged on active or maintenance websites will summarize here."
                    />
                  </div>
                ) : (
                  <>
                    <div className="mt-3 hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                      <table className="min-w-full divide-y divide-slate-200 text-left">
                        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th scope="col" className="px-4 py-3">Website</th>
                            <th scope="col" className="px-4 py-3">Status</th>
                            <th scope="col" className="px-4 py-3 text-right">Total Tasks</th>
                            <th scope="col" className="px-4 py-3 text-right">Active</th>
                            <th scope="col" className="px-4 py-3 text-right">Completed</th>
                            <th scope="col" className="px-4 py-3 text-right">Team Members</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                          {websiteSummaries.map((site) => {
                            const statusBadge = WEBSITE_STATUS_BADGE[site.websiteStatus];
                            return (
                              <tr key={site.websiteId} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3 font-semibold text-slate-900">
                                  {site.websiteName}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <StatusBadge tone={statusBadge.tone} label={statusBadge.label} />
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                  {site.totalTasks}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-blue-700 tabular-nums">
                                  {site.activeTasks}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                                  {site.completedTasks}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums">
                                  {site.contributorCount}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-3 space-y-2.5 md:hidden">
                      {websiteSummaries.map((site) => {
                        const statusBadge = WEBSITE_STATUS_BADGE[site.websiteStatus];
                        return (
                          <div
                            key={site.websiteId}
                            className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold text-slate-900">
                                {site.websiteName}
                              </span>
                              <StatusBadge tone={statusBadge.tone} label={statusBadge.label} />
                            </div>
                            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
                              <div>
                                Total Tasks:{' '}
                                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                  {site.totalTasks}
                                </span>
                              </div>
                              <div>
                                Contributors:{' '}
                                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                  {site.contributorCount}
                                </span>
                              </div>
                              <div>
                                Active:{' '}
                                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                                  {site.activeTasks}
                                </span>
                              </div>
                              <div>
                                Completed:{' '}
                                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                                  {site.completedTasks}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
