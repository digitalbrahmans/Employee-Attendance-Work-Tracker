import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Search,
  Square,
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
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useAdminWorkMonitor } from '@/src/hooks/useAdminWorkMonitor';
import { useLiveWorkTicker } from '@/src/hooks/useLiveWorkTicker';
import { useWebsites } from '@/src/hooks/useWebsites';
import { computeElapsedSeconds } from '@/src/services/workSessionService';
import type { WorkSessionStatus } from '@/src/types';
import { formatDuration, formatISTDate, formatISTTime } from '@/src/utils/timezone';

type MonitorTab = 'active' | 'history';
type HistoryStatusFilter = 'all' | WorkSessionStatus;

const HISTORY_PAGE_SIZE = 10;

export function AdminDashboardPage() {
  const { profile } = useAuth();
  const { activeWebsites, websites, loading: websitesLoading, getWebsiteLabel } = useWebsites({
    includeArchived: true,
  });
  const {
    activeSessions,
    activeLoading,
    activeError,
    recentSessions,
    historyLoading,
    historyError,
    stoppingSessionIds,
    stopSessionAsAdmin,
    refreshHistory,
    retryActive,
  } = useAdminWorkMonitor();

  const [tab, setTab] = useState<MonitorTab>('active');
  const [historySearch, setHistorySearch] = useState('');
  const [historyWebsite, setHistoryWebsite] = useState('all');
  const [historyStatus, setHistoryStatus] = useState<HistoryStatusFilter>('completed');
  const [historyPage, setHistoryPage] = useState(1);

  const shouldTick =
    activeSessions.length > 0 ||
    (tab === 'history' && recentSessions.some((session) => session.status === 'active'));
  const nowMs = useLiveWorkTicker(shouldTick);

  const websiteFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const site of websites) {
      map.set(site.id, site.status === 'archived' ? `${site.name} (Archived)` : site.name);
    }
    for (const session of recentSessions) {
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
  }, [websites, recentSessions, getWebsiteLabel]);

  const filteredHistory = useMemo(() => {
    const needle = historySearch.trim().toLowerCase();
    return recentSessions.filter((session) => {
      if (historyStatus !== 'all' && session.status !== historyStatus) {
        return false;
      }
      if (historyWebsite !== 'all' && session.websiteId !== historyWebsite) {
        return false;
      }
      if (needle) {
        const siteLabel = getWebsiteLabel(session.websiteId, session.websiteName).toLowerCase();
        const empLabel = `${session.employeeName} ${session.employeeId}`.toLowerCase();
        const desc = session.description.toLowerCase();
        if (!siteLabel.includes(needle) && !empLabel.includes(needle) && !desc.includes(needle)) {
          return false;
        }
      }
      return true;
    });
  }, [recentSessions, historyStatus, historyWebsite, historySearch, getWebsiteLabel]);

  useEffect(() => {
    setHistoryPage(1);
  }, [historyStatus, historyWebsite, historySearch]);

  const totalHistoryPages = Math.max(1, Math.ceil(filteredHistory.length / HISTORY_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedHistory = useMemo(() => {
    const start = (safeHistoryPage - 1) * HISTORY_PAGE_SIZE;
    return filteredHistory.slice(start, start + HISTORY_PAGE_SIZE);
  }, [filteredHistory, safeHistoryPage]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Operational KPIs, live active work monitor, and quick access to studio management."
        actions={
          <>
            <Link to={ROUTES.employees}>
              <Button variant="secondary">Manage Employees</Button>
            </Link>
            <Link to={ROUTES.websites}>
              <Button variant="secondary">Manage Websites</Button>
            </Link>
          </>
        }
      />

      <Card padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-semibold text-slate-900">
              {profile?.name ?? 'Admin'}
            </span>
            <EmployeeIdChip employeeId={profile?.employeeId ?? 'DB001'} />
            <StatusBadge tone="working" label="Admin Session Verified" />
          </div>
          <Link to={ROUTES.settings}>
            <Button variant="ghost" size="sm">
              Check Backend Auth Status
            </Button>
          </Link>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Checked In Today</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">0</p>
          <p className="mt-1 text-[11px] text-slate-400">Phase 8 live sync</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Active Work Sessions</p>
          {activeLoading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {activeSessions.length}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Available Employees</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">0</p>
          <p className="mt-1 text-[11px] text-slate-400">Phase 8 live sync</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Active Client Websites</p>
          {websitesLoading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {activeWebsites.length}
            </p>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Work Session Monitor"
          description="Live active website sessions and historical work records across Digital Brahmans."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setTab('active')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === 'active'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Active ({activeSessions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === 'history'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                  History ({recentSessions.length})
                </button>
              </div>
              {tab === 'history' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void refreshHistory()}
                  disabled={historyLoading}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Refresh
                </Button>
              ) : null}
            </div>
          }
        />

        {tab === 'active' ? (
          <div className="mt-5">
            {activeError ? (
              <EmptyState
                icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
                title="Unable to load active work monitor"
                description={activeError}
                action={
                  <Button variant="secondary" onClick={retryActive}>
                    Retry
                  </Button>
                }
              />
            ) : activeLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : activeSessions.length === 0 ? (
              <EmptyState
                icon={<Activity className="h-5 w-5" strokeWidth={1.75} />}
                title="No active work sessions right now"
                description="When employees start website work sessions, live tasks and elapsed timers appear here in real time."
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                  <table className="min-w-full divide-y divide-slate-200 text-left">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3">Employee</th>
                        <th scope="col" className="px-4 py-3">Website</th>
                        <th scope="col" className="px-4 py-3">Task Description</th>
                        <th scope="col" className="px-4 py-3">Started (IST)</th>
                        <th scope="col" className="px-4 py-3">Elapsed</th>
                        <th scope="col" className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                      {activeSessions.map((session) => {
                        const elapsed = computeElapsedSeconds(session.startedAt, nowMs);
                        const stopping = stoppingSessionIds.has(session.id);
                        return (
                          <tr key={session.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900">
                                  {session.employeeName}
                                </span>
                                <EmployeeIdChip employeeId={session.employeeId} />
                              </div>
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
                            <td className="px-4 py-3 font-mono text-sm font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                              {formatDuration(elapsed)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <Button
                                variant="danger"
                                size="sm"
                                isLoading={stopping}
                                disabled={stopping}
                                onClick={() => void stopSessionAsAdmin(session.id)}
                                leftIcon={<Square className="h-3 w-3 fill-current" />}
                              >
                                {stopping ? 'Stopping...' : 'Stop'}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-3 md:hidden">
                  {activeSessions.map((session) => {
                    const elapsed = computeElapsedSeconds(session.startedAt, nowMs);
                    const stopping = stoppingSessionIds.has(session.id);
                    return (
                      <div
                        key={session.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {session.employeeName}
                            </p>
                            <p className="mt-0.5 truncate text-xs font-medium text-blue-700">
                              {getWebsiteLabel(session.websiteId, session.websiteName)}
                            </p>
                          </div>
                          <EmployeeIdChip employeeId={session.employeeId} />
                        </div>

                        <p className="text-xs text-slate-600 break-words">{session.description}</p>

                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                          <div className="font-mono text-xs text-slate-600 tabular-nums">
                            <span>{formatISTTime(session.startedAt)}</span>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span className="font-semibold text-blue-700">
                              {formatDuration(elapsed)}
                            </span>
                          </div>
                          <Button
                            variant="danger"
                            size="sm"
                            isLoading={stopping}
                            disabled={stopping}
                            onClick={() => void stopSessionAsAdmin(session.id)}
                            leftIcon={<Square className="h-3 w-3 fill-current" />}
                          >
                            Stop
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label
                  htmlFor="admin-history-search"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Search
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    strokeWidth={1.75}
                  />
                  <input
                    id="admin-history-search"
                    type="search"
                    value={historySearch}
                    onChange={(event) => setHistorySearch(event.target.value)}
                    placeholder="Employee, DB###, website, or task..."
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>

              <Select
                label="Website"
                value={historyWebsite}
                onChange={(event) => setHistoryWebsite(event.target.value)}
                options={websiteFilterOptions}
              />

              <Select
                label="Status"
                value={historyStatus}
                onChange={(event) => setHistoryStatus(event.target.value as HistoryStatusFilter)}
                options={[
                  { value: 'completed', label: 'Completed' },
                  { value: 'all', label: 'All Sessions' },
                  { value: 'active', label: 'Active Only' },
                ]}
              />
            </div>

            {historyError ? (
              <EmptyState
                icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
                title="Unable to load work session history"
                description={historyError}
                action={
                  <Button variant="secondary" onClick={() => void refreshHistory()}>
                    Retry
                  </Button>
                }
              />
            ) : historyLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : filteredHistory.length === 0 ? (
              <EmptyState
                icon={<Clock className="h-5 w-5" strokeWidth={1.75} />}
                title="No historical sessions found"
                description="Completed and active sessions matching your filters will appear here."
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                  <table className="min-w-full divide-y divide-slate-200 text-left">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3">Date (IST)</th>
                        <th scope="col" className="px-4 py-3">Employee</th>
                        <th scope="col" className="px-4 py-3">Website</th>
                        <th scope="col" className="px-4 py-3">Task Description</th>
                        <th scope="col" className="px-4 py-3">Start → End (IST)</th>
                        <th scope="col" className="px-4 py-3">Duration</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                      {paginatedHistory.map((session) => {
                        const durationSec =
                          session.status === 'active'
                            ? computeElapsedSeconds(session.startedAt, nowMs)
                            : session.durationSeconds;
                        return (
                          <tr key={session.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                              {formatISTDate(session.startedAt)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-slate-900">
                                  {session.employeeName}
                                </span>
                                <EmployeeIdChip employeeId={session.employeeId} />
                              </div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {getWebsiteLabel(session.websiteId, session.websiteName)}
                            </td>
                            <td className="max-w-sm px-4 py-3 text-slate-600 break-words">
                              {session.description}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {formatISTTime(session.startedAt)} →{' '}
                              {session.endedAt ? formatISTTime(session.endedAt) : 'Active'}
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
                  {paginatedHistory.map((session) => {
                    const durationSec =
                      session.status === 'active'
                        ? computeElapsedSeconds(session.startedAt, nowMs)
                        : session.durationSeconds;
                    return (
                      <div
                        key={session.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {session.employeeName} · {session.employeeId}
                            </p>
                            <p className="mt-0.5 truncate text-xs font-medium text-slate-600">
                              {getWebsiteLabel(session.websiteId, session.websiteName)}
                            </p>
                          </div>
                          <StatusBadge
                            tone={session.status === 'active' ? 'working' : 'completed'}
                            label={session.status === 'active' ? 'Active' : 'Completed'}
                          />
                        </div>
                        <p className="text-xs text-slate-600 break-words">{session.description}</p>
                        <div className="flex items-center justify-between border-t border-slate-100 pt-2 font-mono text-xs text-slate-600 tabular-nums">
                          <span>{formatISTDate(session.startedAt)}</span>
                          <span className="font-semibold text-slate-900">
                            {formatDuration(durationSec)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {totalHistoryPages > 1 ? (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600">
                    <span>
                      Page <strong className="text-slate-900">{safeHistoryPage}</strong> of{' '}
                      <strong className="text-slate-900">{totalHistoryPages}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={safeHistoryPage <= 1}
                        onClick={() => setHistoryPage((prev) => Math.max(1, prev - 1))}
                        leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={safeHistoryPage >= totalHistoryPages}
                        onClick={() =>
                          setHistoryPage((prev) => Math.min(totalHistoryPages, prev + 1))
                        }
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
        )}
      </Card>
    </div>
  );
}
