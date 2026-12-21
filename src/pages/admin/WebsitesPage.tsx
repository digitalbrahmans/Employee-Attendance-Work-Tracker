import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { ArchiveWebsiteModal } from '@/src/components/domain/websites/ArchiveWebsiteModal';
import { WebsiteFormModal } from '@/src/components/domain/websites/WebsiteFormModal';
import {
  Button,
  Card,
  EmptyState,
  Select,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { useWebsites } from '@/src/hooks/useWebsites';
import { WEBSITE_STATUS_LABELS } from '@/src/services/websiteService';
import type { Website, WebsiteStatus } from '@/src/types';
import { formatISTDateTime, toDate } from '@/src/utils/timezone';

type StatusFilter = 'all' | WebsiteStatus;
type SortOption = 'name_asc' | 'name_desc' | 'updated_desc' | 'updated_asc';

const PAGE_SIZE = 10;

export function WebsitesPage() {
  const {
    websites,
    activeWebsites,
    maintenanceWebsites,
    archivedWebsites,
    loading,
    error,
    retry,
  } = useWebsites({ includeArchived: true });

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('name_asc');
  const [currentPage, setCurrentPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingWebsite, setEditingWebsite] = useState<Website | null>(null);
  const [archivingWebsite, setArchivingWebsite] = useState<Website | null>(null);

  const filteredWebsites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = websites.filter((site) => {
      if (statusFilter !== 'all' && site.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        site.name.toLowerCase().includes(q) ||
        site.clientName.toLowerCase().includes(q) ||
        site.url.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        case 'name_desc':
          return b.name.localeCompare(a.name, undefined, { sensitivity: 'base' });
        case 'updated_desc': {
          const aMs = toDate(a.updatedAt)?.getTime() ?? 0;
          const bMs = toDate(b.updatedAt)?.getTime() ?? 0;
          return bMs - aMs;
        }
        case 'updated_asc': {
          const aMs = toDate(a.updatedAt)?.getTime() ?? 0;
          const bMs = toDate(b.updatedAt)?.getTime() ?? 0;
          return aMs - bMs;
        }
        default:
          return 0;
      }
    });

    return sorted;
  }, [websites, searchQuery, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredWebsites.length / PAGE_SIZE));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, sortBy]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedWebsites = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredWebsites.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredWebsites, currentPage]);

  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Websites / Projects"
        description="Manage client websites available for employee work session tracking and conflict warnings."
        actions={
          <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
            Add Website
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Total Websites</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {websites.length}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Active</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
              {activeWebsites.length}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Maintenance</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-amber-700 tabular-nums">
              {maintenanceWebsites.length}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Archived</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-600 tabular-nums">
              {archivedWebsites.length}
            </p>
          )}
        </Card>
      </div>

      <Card padding="md">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:max-w-sm">
            <label htmlFor="website-search" className="mb-1.5 block text-xs font-medium text-slate-600">
              Search websites
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="website-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by website name, client, or URL..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-end">
            <div className="w-full sm:w-44">
              <Select
                label="Website status"
                labelSize="xs"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                options={[
                  { value: 'all', label: 'All statuses' },
                  { value: 'active', label: 'Active' },
                  { value: 'maintenance', label: 'Maintenance' },
                  { value: 'archived', label: 'Archived' },
                ]}
              />
            </div>

            <div className="w-full sm:w-48">
              <Select
                label="Sort order"
                labelSize="xs"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SortOption)}
                options={[
                  { value: 'name_asc', label: 'Name (A–Z)' },
                  { value: 'name_desc', label: 'Name (Z–A)' },
                  { value: 'updated_desc', label: 'Recently Updated' },
                  { value: 'updated_asc', label: 'Oldest Updated' },
                ]}
              />
            </div>

            {hasActiveFilters ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
              >
                Reset
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {loading ? (
        <Card padding="md">
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-4 py-2">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64" />
                </div>
                <Skeleton className="h-8 w-28" />
              </div>
            ))}
          </div>
        </Card>
      ) : error ? (
        <Card>
          <EmptyState
            embedded
            icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
            title="Unable to load client websites"
            description="Check your connection and Firestore Security Rules, then try again."
            action={
              <Button
                variant="secondary"
                onClick={retry}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Retry
              </Button>
            }
          />
        </Card>
      ) : websites.length === 0 ? (
        <Card>
          <EmptyState
            embedded
            icon={<Globe className="h-5 w-5" strokeWidth={1.75} />}
            title="No client websites registered"
            description="Add your first client website so team members can select it when tracking work sessions."
            action={
              <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Add Website
              </Button>
            }
          />
        </Card>
      ) : filteredWebsites.length === 0 ? (
        <Card>
          <EmptyState
            embedded
            icon={<Search className="h-5 w-5" strokeWidth={1.75} />}
            title="No matching websites"
            description="No client websites matched your current search query or status filter."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
              >
                Reset Filters
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3.5">
                    Website Name
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    URL
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Client
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Last Updated (IST)
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm text-slate-700">
                {paginatedWebsites.map((site) => (
                  <tr key={site.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {site.name}
                    </td>
                    <td className="px-4 py-3.5 max-w-xs">
                      {site.url?.trim() ? (
                        <a
                          href={site.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 font-mono text-xs text-blue-600 hover:text-blue-700 hover:underline"
                        >
                          <span className="truncate">{site.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {site.clientName?.trim() ? site.clientName : '—'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge
                        tone={site.status}
                        label={WEBSITE_STATUS_LABELS[site.status]}
                      />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatISTDateTime(site.updatedAt)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingWebsite(site)}
                          aria-label={`Edit ${site.name}`}
                          leftIcon={<Pencil className="h-3.5 w-3.5" />}
                        >
                          Edit
                        </Button>
                        {site.status !== 'archived' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setArchivingWebsite(site)}
                            aria-label={`Archive ${site.name}`}
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            leftIcon={<Archive className="h-3.5 w-3.5" />}
                          >
                            Archive
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {paginatedWebsites.map((site) => (
              <Card key={site.id} padding="md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{site.name}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {site.clientName?.trim() ? site.clientName : 'No client specified'}
                    </p>
                  </div>
                  <StatusBadge
                    tone={site.status}
                    label={WEBSITE_STATUS_LABELS[site.status]}
                  />
                </div>

                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <p className="text-slate-500">URL</p>
                    {site.url?.trim() ? (
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 font-mono text-blue-600 hover:underline"
                      >
                        <span className="truncate">{site.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                      </a>
                    ) : (
                      <p className="mt-0.5 text-slate-400">—</p>
                    )}
                  </div>
                  <div>
                    <p className="text-slate-500">Last Updated (IST)</p>
                    <p className="mt-0.5 font-mono font-medium text-slate-800 tabular-nums">
                      {formatISTDateTime(site.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Edit ${site.name}`}
                    onClick={() => setEditingWebsite(site)}
                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  >
                    Edit
                  </Button>
                  {site.status !== 'archived' ? (
                    <Button
                      variant="danger"
                      size="sm"
                      aria-label={`Archive ${site.name}`}
                      onClick={() => setArchivingWebsite(site)}
                      leftIcon={<Archive className="h-3.5 w-3.5" />}
                    >
                      Archive
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredWebsites.length)} of{' '}
                {filteredWebsites.length} websites
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Previous
                </Button>
                <span className="font-mono font-medium text-slate-800 tabular-nums">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <WebsiteFormModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
      />

      <WebsiteFormModal
        open={editingWebsite !== null}
        mode="edit"
        website={editingWebsite}
        onClose={() => setEditingWebsite(null)}
      />

      <ArchiveWebsiteModal
        website={archivingWebsite}
        open={archivingWebsite !== null}
        onClose={() => setArchivingWebsite(null)}
      />
    </div>
  );
}
