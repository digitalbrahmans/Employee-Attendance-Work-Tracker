import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Select,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useIstClock } from '@/src/hooks/useIstClock';
import { useLiveWorkTicker } from '@/src/hooks/useLiveWorkTicker';
import { useWebsites } from '@/src/hooks/useWebsites';
import {
  computeElapsedSeconds,
  fetchMyWorkHistory,
} from '@/src/services/workSessionService';
import type { WorkSession, WorkSessionStatus } from '@/src/types';
import { formatDuration, formatISTDate, formatISTTime } from '@/src/utils/timezone';

type StatusFilter = 'all' | WorkSessionStatus;

const PAGE_SIZE = 15;

export function MyWorkHistoryPage() {
  const { profile } = useAuth();
  const { dateKey: todayDateKey } = useIstClock();
  const { websites, getWebsiteLabel } = useWebsites({ includeArchived: true });

  const [sessions, setSessions] = useState<WorkSession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [websiteFilter, setWebsiteFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('completed');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const uid = profile?.uid ?? null;

  const loadHistory = useCallback(async () => {
    if (!uid) {
      setSessions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const list = await fetchMyWorkHistory(uid, 250);
      setSessions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your work session history.');
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const hasActiveInList = useMemo(
    () => sessions.some((session) => session.status === 'active'),
    [sessions],
  );
  const nowMs = useLiveWorkTicker(hasActiveInList);

  const websiteOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const site of websites) {
      map.set(
        site.id,
        site.status === 'archived' ? `${site.name} (Archived)` : site.name,
      );
    }
    for (const session of sessions) {
      if (!map.has(session.websiteId)) {
        map.set(session.websiteId, getWebsiteLabel(session.websiteId, session.websiteName));
      }
    }

    const sorted = Array.from(map.entries()).sort((a, b) =>
      a[1].localeCompare(b[1], undefined, { sensitivity: 'base' }),
    );
    return [
      { value: 'all', label: 'All websites' },
      ...sorted.map(([value, label]) => ({ value, label })),
    ];
  }, [websites, sessions, getWebsiteLabel]);

  const filteredSessions = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return sessions.filter((session) => {
      if (statusFilter !== 'all' && session.status !== statusFilter) {
        return false;
      }
      if (websiteFilter !== 'all' && session.websiteId !== websiteFilter) {
        return false;
      }
      if (fromDate && session.dateKey < fromDate) {
        return false;
      }
      if (toDate && session.dateKey > toDate) {
        return false;
      }
      if (needle) {
        const siteLabel = getWebsiteLabel(session.websiteId, session.websiteName).toLowerCase();
        const desc = session.description.toLowerCase();
        if (!siteLabel.includes(needle) && !desc.includes(needle)) {
          return false;
        }
      }
      return true;
    });
  }, [sessions, statusFilter, websiteFilter, fromDate, toDate, searchQuery, getWebsiteLabel]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, websiteFilter, fromDate, toDate, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSessions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredSessions.slice(start, start + PAGE_SIZE);
  }, [filteredSessions, safePage]);

  const summaryStats = useMemo(() => {
    let totalSeconds = 0;
    const distinctWebsites = new Set<string>();
    for (const session of filteredSessions) {
      distinctWebsites.add(session.websiteId);
      totalSeconds +=
        session.status === 'active'
          ? computeElapsedSeconds(session.startedAt, nowMs)
          : Math.max(0, session.durationSeconds);
    }
    return {
      totalSeconds,
      websiteCount: distinctWebsites.size,
    };
  }, [filteredSessions, nowMs]);

  const resetFilters = () => {
    setFromDate('');
    setToDate('');
    setWebsiteFilter('all');
    setStatusFilter('completed');
    setSearchQuery('');
  };

  const hasCustomFilter =
    Boolean(fromDate || toDate || searchQuery.trim()) ||
    websiteFilter !== 'all' ||
    statusFilter !== 'completed';

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Work History"
        description="Personal website work sessions with IST timestamps and tracked durations."
        actions={
          <>
            <Link to={ROUTES.employeeDashboard}>
              <Button variant="primary" leftIcon={<Play className="h-4 w-4" />}>
                Active Sessions
              </Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => void loadHistory()}
              disabled={loading}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Sessions Shown</p>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-16" />
          ) : (
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {filteredSessions.length}
            </p>
          )}
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Total Tracked Duration</p>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-28" />
          ) : (
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatDuration(summaryStats.totalSeconds)}
            </p>
          )}
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Websites Worked On</p>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-16" />
          ) : (
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summaryStats.websiteCount}
            </p>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Session Log"
          description="Archived websites remain readable through preserved session labels."
        />

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label htmlFor="history-search" className="mb-1 block text-xs font-medium text-slate-600">
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="history-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Website or task..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>

          <Select
            label="Website"
            value={websiteFilter}
            onChange={(event) => setWebsiteFilter(event.target.value)}
            options={websiteOptions}
          />

          <Select
            label="Status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            options={[
              { value: 'completed', label: 'Completed' },
              { value: 'all', label: 'All Sessions' },
              { value: 'active', label: 'Active Only' },
            ]}
          />

          <div>
            <label htmlFor="history-from" className="mb-1 block text-xs font-medium text-slate-600">
              From (IST)
            </label>
            <input
              id="history-from"
              type="date"
              max={toDate || todayDateKey}
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label htmlFor="history-to" className="mb-1 block text-xs font-medium text-slate-600">
              To (IST)
            </label>
            <input
              id="history-to"
              type="date"
              min={fromDate || undefined}
              max={todayDateKey}
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        {hasCustomFilter ? (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        ) : null}

        <div className="mt-5">
          {error ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
              title="Unable to load work history"
              description={error}
              action={
                <Button variant="secondary" onClick={() => void loadHistory()}>
                  Retry
                </Button>
              }
            />
          ) : loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredSessions.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" strokeWidth={1.75} />}
              title={
                sessions.length === 0
                  ? 'No work sessions recorded yet'
                  : 'No sessions match your filters'
              }
              description={
                sessions.length === 0
                  ? 'Start a website work session from your Employee Dashboard to begin tracking time.'
                  : 'Adjust your IST date range, website, status, or search filter.'
              }
              action={
                sessions.length === 0 ? (
                  <Link to={ROUTES.employeeDashboard}>
                    <Button variant="primary" leftIcon={<Play className="h-4 w-4" />}>
                      Go to Dashboard
                    </Button>
                  </Link>
                ) : (
                  <Button variant="secondary" onClick={resetFilters}>
                    Reset Filters
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                <table className="min-w-full divide-y divide-slate-200 text-left">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3">Date (IST)</th>
                      <th scope="col" className="px-4 py-3">Website</th>
                      <th scope="col" className="px-4 py-3">Task Description</th>
                      <th scope="col" className="px-4 py-3">Start (IST)</th>
                      <th scope="col" className="px-4 py-3">End (IST)</th>
                      <th scope="col" className="px-4 py-3">Duration</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                    {paginatedSessions.map((session) => {
                      const durationSec =
                        session.status === 'active'
                          ? computeElapsedSeconds(session.startedAt, nowMs)
                          : session.durationSeconds;
                      return (
                        <tr key={session.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                            {formatISTDate(session.startedAt)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {getWebsiteLabel(session.websiteId, session.websiteName)}
                          </td>
                          <td className="max-w-md px-4 py-3 text-slate-600 break-words">
                            {session.description}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatISTTime(session.startedAt)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {session.endedAt ? formatISTTime(session.endedAt) : 'In Progress'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatDuration(durationSec)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusBadge
                              tone={session.status === 'active' ? 'working' : 'completed'}
                              label={session.status === 'active' ? 'Active' : 'Completed'}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 md:hidden">
                {paginatedSessions.map((session) => {
                  const durationSec =
                    session.status === 'active'
                      ? computeElapsedSeconds(session.startedAt, nowMs)
                      : session.durationSeconds;
                  return (
                    <div
                      key={session.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {getWebsiteLabel(session.websiteId, session.websiteName)}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                            {formatISTDate(session.startedAt)}
                          </p>
                        </div>
                        <StatusBadge
                          tone={session.status === 'active' ? 'working' : 'completed'}
                          label={session.status === 'active' ? 'Active' : 'Completed'}
                        />
                      </div>

                      <p className="text-xs text-slate-600 break-words">{session.description}</p>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 font-mono text-xs text-slate-600 tabular-nums">
                        <span>
                          {formatISTTime(session.startedAt)} →{' '}
                          {session.endedAt ? formatISTTime(session.endedAt) : 'Active'}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatDuration(durationSec)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {totalPages > 1 ? (
                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600">
                  <span>
                    Page <strong className="text-slate-900">{safePage}</strong> of{' '}
                    <strong className="text-slate-900">{totalPages}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        Next
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
