import { useMemo, useState } from 'react';
import { Activity, AlertCircle, Globe, Search, Users } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { EmployeeAvatar } from '@/src/components/domain/employees/EmployeeAvatar';
import {
  Button,
  Card,
  CardHeader,
  EmployeeIdChip,
  EmptyState,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { useTeamActivity, type TeamActivityMember } from '@/src/hooks/useTeamActivity';
import type { AvailabilityStatus } from '@/src/types';
import { formatISTTime } from '@/src/utils/timezone';

type AvailabilityFilter = 'all' | 'working' | 'available' | 'checked_in' | 'not_checked_in';

const FILTER_OPTIONS: { value: AvailabilityFilter; label: string }[] = [
  { value: 'all', label: 'All Team' },
  { value: 'working', label: 'Working' },
  { value: 'available', label: 'Available' },
  { value: 'checked_in', label: 'Checked In' },
  { value: 'not_checked_in', label: 'Not Checked In' },
];

const AVAILABILITY_BADGE_MAP: Record<
  AvailabilityStatus,
  { tone: AvailabilityStatus; label: string }
> = {
  working: { tone: 'working', label: 'Working' },
  available: { tone: 'available', label: 'Available' },
  not_checked_in: { tone: 'not_checked_in', label: 'Not Checked In' },
};

function matchesFilter(member: TeamActivityMember, filter: AvailabilityFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'working':
      return member.availability === 'working';
    case 'available':
      return member.availability === 'available';
    case 'checked_in':
      return member.checkedInToday;
    case 'not_checked_in':
      return member.availability === 'not_checked_in';
  }
}

export function TeamActivityPage() {
  const { dateKey, members, stats, loading, error, retry } = useTeamActivity();
  const [filter, setFilter] = useState<AvailabilityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMembers = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();

    return members.filter((member) => {
      if (!matchesFilter(member, filter)) {
        return false;
      }
      if (!needle) {
        return true;
      }

      const identityMatch =
        member.name.toLowerCase().includes(needle) ||
        member.employeeId.toLowerCase().includes(needle) ||
        member.designation.toLowerCase().includes(needle);

      if (identityMatch) {
        return true;
      }

      return member.activeSessions.some(
        (session) =>
          session.websiteName.toLowerCase().includes(needle) ||
          session.description.toLowerCase().includes(needle),
      );
    });
  }, [members, filter, searchQuery]);

  const filterCounts: Record<AvailabilityFilter, number> = {
    all: stats.totalTeam,
    working: stats.working,
    available: stats.available,
    checked_in: stats.checkedIn,
    not_checked_in: stats.notCheckedIn,
  };

  const hasActiveFilters = filter !== 'all' || searchQuery.trim().length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Activity"
        description="Real-time view of checked-in employees, available staff, and active client website tasks."
        actions={
          <div className="text-left sm:text-right">
            <p className="text-xs font-medium text-slate-500">IST Date</p>
            <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {dateKey}
            </p>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Total Team</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-14" />
          ) : (
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {stats.totalTeam}
            </p>
          )}
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Checked In</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-14" />
          ) : (
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {stats.checkedIn}
            </p>
          )}
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Working</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-14" />
          ) : (
            <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
              {stats.working}
            </p>
          )}
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Available</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-14" />
          ) : (
            <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {stats.available}
            </p>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Live Team Board"
          description="Live attendance and active client website tasks across active Digital Brahmans staff."
        />

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
            role="tablist"
            aria-label="Filter team by availability"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(option.value)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{option.label}</span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {filterCounts[option.value]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search team activity"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search member, DB###, website, task..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        <div className="mt-5">
          {error ? (
            <EmptyState
              embedded
              icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
              title="Unable to load live team activity"
              description={error}
              action={
                <Button variant="secondary" onClick={retry}>
                  Retry
                </Button>
              }
            />
          ) : loading ? (
            <div className="space-y-3">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : members.length === 0 ? (
            <EmptyState
              embedded
              icon={<Users className="h-5 w-5" strokeWidth={1.75} />}
              title="No active team members found"
              description="Active team profiles will appear here automatically once team members are active in the workspace."
            />
          ) : filteredMembers.length === 0 ? (
            <EmptyState
              embedded
              icon={<Activity className="h-5 w-5" strokeWidth={1.75} />}
              title="No matching team members"
              description="Adjust your availability filter or search query to see other team members."
              action={
                hasActiveFilters ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setFilter('all');
                      setSearchQuery('');
                    }}
                  >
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
                      <th scope="col" className="px-4 py-3">Employee</th>
                      <th scope="col" className="px-4 py-3">Today Attendance</th>
                      <th scope="col" className="px-4 py-3">Availability</th>
                      <th scope="col" className="px-4 py-3">Current Websites &amp; Tasks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-sm text-slate-700">
                    {filteredMembers.map((member) => {
                      const availabilityBadge = AVAILABILITY_BADGE_MAP[member.availability];
                      return (
                        <tr key={member.uid} className="align-top hover:bg-slate-50/70">
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <EmployeeAvatar
                                name={member.name}
                                photoURL={member.photoURL}
                                status="active"
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {member.name}
                                  </span>
                                  <EmployeeIdChip employeeId={member.employeeId} />
                                </div>
                                {member.designation ? (
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    {member.designation}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {member.checkedInToday ? (
                              <div className="space-y-1">
                                <StatusBadge tone="checked_in" label="Checked In" />
                                <p className="font-mono text-xs text-slate-500 tabular-nums">
                                  {formatISTTime(member.checkedInAt)}
                                </p>
                              </div>
                            ) : (
                              <StatusBadge tone="not_checked_in" label="Not Checked In" />
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <StatusBadge
                              tone={availabilityBadge.tone}
                              label={availabilityBadge.label}
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            {member.activeSessions.length > 0 ? (
                              <div className="space-y-2">
                                {member.activeSessions.map((session) => (
                                  <div
                                    key={session.id}
                                    className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2"
                                  >
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                                      <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                                      <span>{session.websiteName}</span>
                                    </div>
                                    <p className="mt-1 text-xs text-slate-700 break-words">
                                      {session.description}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            ) : member.checkedInToday ? (
                              <p className="text-xs text-slate-500">
                                Available — no active website session
                              </p>
                            ) : (
                              <p className="text-xs text-slate-400">Awaiting daily check-in</p>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 md:hidden">
                {filteredMembers.map((member) => {
                  const availabilityBadge = AVAILABILITY_BADGE_MAP[member.availability];
                  return (
                    <div
                      key={member.uid}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <EmployeeAvatar
                            name={member.name}
                            photoURL={member.photoURL}
                            status="active"
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {member.name}
                            </p>
                            {member.designation ? (
                              <p className="truncate text-xs text-slate-500">
                                {member.designation}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <EmployeeIdChip employeeId={member.employeeId} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          tone={availabilityBadge.tone}
                          label={availabilityBadge.label}
                        />
                        {member.checkedInToday ? (
                          <span className="font-mono text-xs text-slate-600 tabular-nums">
                            Checked in {formatISTTime(member.checkedInAt)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Not checked in today</span>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-2.5">
                        {member.activeSessions.length > 0 ? (
                          <div className="space-y-2">
                            {member.activeSessions.map((session) => (
                              <div
                                key={session.id}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                              >
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                                  <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                                  <span>{session.websiteName}</span>
                                </div>
                                <p className="mt-1 text-xs text-slate-700 break-words">
                                  {session.description}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : member.checkedInToday ? (
                          <p className="text-xs text-slate-500">
                            Available — no active website session
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400">Awaiting daily check-in</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
