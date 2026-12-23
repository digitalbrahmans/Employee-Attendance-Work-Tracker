import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { CreateEmployeeModal } from '@/src/components/domain/employees/CreateEmployeeModal';
import { EditEmployeeModal } from '@/src/components/domain/employees/EditEmployeeModal';
import { EmployeeAvatar } from '@/src/components/domain/employees/EmployeeAvatar';
import { ToggleEmployeeStatusModal } from '@/src/components/domain/employees/ToggleEmployeeStatusModal';
import {
  Button,
  ButtonLink,
  Card,
  EmployeeIdChip,
  EmptyState,
  Select,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { getEmployeeProfileRoute } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { parseEmployeeIdNumber, subscribeToEmployees } from '@/src/services/employeeService';
import type { UserProfile } from '@/src/types';
import { formatISTDate, toDate } from '@/src/utils/timezone';

type StatusFilter = 'all' | 'active' | 'inactive';
type SortOption = 'id_asc' | 'id_desc' | 'name_asc' | 'newest' | 'oldest';

const PAGE_SIZE = 10;

export function EmployeesPage() {
  const { profile: currentAdmin } = useAuth();

  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('id_asc');
  const [currentPage, setCurrentPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<UserProfile | null>(null);
  const [togglingEmployee, setTogglingEmployee] = useState<UserProfile | null>(null);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);

    const unsubscribe = subscribeToEmployees(
      (list) => {
        setEmployees(list);
        setLoading(false);
        setLoadError(null);
      },
      (error) => {
        setLoadError(error.message || 'Unable to load employees from Firestore.');
        setLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [retryNonce]);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const emp of employees) {
      if (emp.status === 'active') active += 1;
      else inactive += 1;
    }
    return {
      total: employees.length,
      active,
      inactive,
    };
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = employees.filter((emp) => {
      if (statusFilter !== 'all' && emp.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.employeeId.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'id_asc':
          return parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId);
        case 'id_desc':
          return parseEmployeeIdNumber(b.employeeId) - parseEmployeeIdNumber(a.employeeId);
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'newest': {
          const aMs = toDate(a.createdAt)?.getTime() ?? 0;
          const bMs = toDate(b.createdAt)?.getTime() ?? 0;
          return bMs - aMs;
        }
        case 'oldest': {
          const aMs = toDate(a.createdAt)?.getTime() ?? 0;
          const bMs = toDate(b.createdAt)?.getTime() ?? 0;
          return aMs - bMs;
        }
        default:
          return 0;
      }
    });

    return sorted;
  }, [employees, searchQuery, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, sortBy]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedEmployees = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredEmployees.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredEmployees, currentPage]);

  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description="Manage Digital Brahmans employee profiles, sequential DB-prefixed Employee IDs, and account access."
        actions={
          <Button onClick={() => setCreateOpen(true)} leftIcon={<UserPlus className="h-4 w-4" />}>
            Add Employee
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Total Profiles</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {counts.total}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Active Accounts</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
              {counts.active}
            </p>
          )}
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Inactive Accounts</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-700 tabular-nums">
              {counts.inactive}
            </p>
          )}
        </Card>
      </div>

      <Card padding="md">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:max-w-sm">
            <label htmlFor="employee-search" className="mb-1.5 block text-xs font-medium text-slate-600">
              Search directory
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="employee-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by name, email, or DB001..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-end">
            <div className="w-full sm:w-44">
              <Select
                label="Account status"
                labelSize="xs"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                options={[
                  { value: 'all', label: 'All statuses' },
                  { value: 'active', label: 'Active only' },
                  { value: 'inactive', label: 'Inactive only' },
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
                  { value: 'id_asc', label: 'Employee ID (Ascending)' },
                  { value: 'id_desc', label: 'Employee ID (Descending)' },
                  { value: 'name_asc', label: 'Name (A–Z)' },
                  { value: 'newest', label: 'Joined (Newest first)' },
                  { value: 'oldest', label: 'Joined (Oldest first)' },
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
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-52" />
                  </div>
                </div>
                <Skeleton className="h-8 w-24" />
              </div>
            ))}
          </div>
        </Card>
      ) : loadError ? (
        <Card>
          <EmptyState
            embedded
            icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
            title="Unable to load employees"
            description="Check your connection and Firestore Security Rules, then try again."
            action={
              <Button
                variant="secondary"
                onClick={() => setRetryNonce((prev) => prev + 1)}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Retry
              </Button>
            }
          />
        </Card>
      ) : employees.length === 0 ? (
        <Card>
          <EmptyState
            embedded
            icon={<Users className="h-5 w-5" strokeWidth={1.75} />}
            title="No employee profiles yet"
            description="Create an employee Authentication user in Firebase Console and register their profile here to generate their DB### ID."
            action={
              <Button onClick={() => setCreateOpen(true)} leftIcon={<UserPlus className="h-4 w-4" />}>
                Add Employee
              </Button>
            }
          />
        </Card>
      ) : filteredEmployees.length === 0 ? (
        <Card>
          <EmptyState
            embedded
            icon={<Search className="h-5 w-5" strokeWidth={1.75} />}
            title="No matching employees"
            description="No employee profiles matched your current search or status filter."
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
                    Employee ID
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Employee Name
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Email
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Designation
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Account Status
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Created Date
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm text-slate-700">
                {paginatedEmployees.map((emp) => {
                  const isSelf = currentAdmin?.uid === emp.uid;

                  return (
                    <tr key={emp.uid} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <EmployeeIdChip employeeId={emp.employeeId} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <EmployeeAvatar
                            name={emp.name}
                            photoURL={emp.photoURL}
                            status={emp.status}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Link
                                to={getEmployeeProfileRoute(emp.uid)}
                                className="truncate font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                              >
                                {emp.name}
                              </Link>
                              {emp.role === 'admin' ? (
                                <StatusBadge tone="working" label="Admin" />
                              ) : null}
                            </div>
                            {emp.phoneNumber ? (
                              <p className="truncate text-xs text-slate-500">{emp.phoneNumber}</p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{emp.email}</td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {emp.designation?.trim() ? emp.designation : '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge
                          tone={emp.status === 'active' ? 'active' : 'inactive'}
                          label={emp.status === 'active' ? 'Active' : 'Inactive'}
                        />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatISTDate(emp.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <ButtonLink
                            to={getEmployeeProfileRoute(emp.uid)}
                            variant="ghost"
                            size="sm"
                            aria-label={`View profile for ${emp.name}`}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Profile
                          </ButtonLink>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingEmployee(emp)}
                            aria-label={`Edit ${emp.name}`}
                            leftIcon={<Pencil className="h-3.5 w-3.5" />}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSelf && emp.status === 'active'}
                            aria-label={`${emp.status === 'active' ? 'Deactivate' : 'Activate'} ${emp.name}`}
                            title={
                              isSelf && emp.status === 'active'
                                ? 'Cannot deactivate your own signed-in Admin account'
                                : undefined
                            }
                            onClick={() => setTogglingEmployee(emp)}
                            className={
                              emp.status === 'active'
                                ? 'text-red-600 hover:bg-red-50 hover:text-red-700'
                                : 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
                            }
                            leftIcon={
                              emp.status === 'active' ? (
                                <UserX className="h-3.5 w-3.5" />
                              ) : (
                                <UserCheck className="h-3.5 w-3.5" />
                              )
                            }
                          >
                            {emp.status === 'active' ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {paginatedEmployees.map((emp) => {
              const isSelf = currentAdmin?.uid === emp.uid;

              return (
                <Card key={emp.uid} padding="md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <EmployeeAvatar
                        name={emp.name}
                        photoURL={emp.photoURL}
                        status={emp.status}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            to={getEmployeeProfileRoute(emp.uid)}
                            className="truncate text-sm font-semibold text-slate-900 hover:text-blue-600"
                          >
                            {emp.name}
                          </Link>
                          {emp.role === 'admin' ? <StatusBadge tone="working" label="Admin" /> : null}
                        </div>
                        <p className="truncate text-xs text-slate-500">{emp.email}</p>
                      </div>
                    </div>
                    <EmployeeIdChip employeeId={emp.employeeId} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <p className="text-slate-500">Designation</p>
                      <p className="mt-0.5 font-medium text-slate-800">
                        {emp.designation?.trim() ? emp.designation : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Created Date</p>
                      <p className="mt-0.5 font-mono font-medium text-slate-800 tabular-nums">
                        {formatISTDate(emp.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <StatusBadge
                      tone={emp.status === 'active' ? 'active' : 'inactive'}
                      label={emp.status === 'active' ? 'Active' : 'Inactive'}
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                      <ButtonLink
                        to={getEmployeeProfileRoute(emp.uid)}
                        variant="secondary"
                        size="sm"
                        aria-label={`View profile for ${emp.name}`}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        Profile
                      </ButtonLink>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Edit ${emp.name}`}
                        onClick={() => setEditingEmployee(emp)}
                        leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      >
                        Edit
                      </Button>
                      <Button
                        variant={emp.status === 'active' ? 'danger' : 'primary'}
                        size="sm"
                        disabled={isSelf && emp.status === 'active'}
                        aria-label={`${emp.status === 'active' ? 'Deactivate' : 'Activate'} ${emp.name}`}
                        onClick={() => setTogglingEmployee(emp)}
                      >
                        {emp.status === 'active' ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredEmployees.length)} of{' '}
                {filteredEmployees.length} employees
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

      <CreateEmployeeModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <EditEmployeeModal
        employee={editingEmployee}
        open={editingEmployee !== null}
        onClose={() => setEditingEmployee(null)}
      />

      <ToggleEmployeeStatusModal
        employee={togglingEmployee}
        open={togglingEmployee !== null}
        onClose={() => setTogglingEmployee(null)}
      />
    </div>
  );
}
