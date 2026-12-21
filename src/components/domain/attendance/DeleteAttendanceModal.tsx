import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarX2,
  Eye,
  Trash2,
} from 'lucide-react';
import {
  Button,
  EmployeeIdChip,
  EmptyState,
  Modal,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useIstClock } from '@/src/hooks/useIstClock';
import {
  AttendanceServiceError,
  deleteAttendanceRecords,
  MAX_ATTENDANCE_DELETE_PREVIEW,
  previewAttendanceForDeletion,
  type AttendanceDeletionPreview,
} from '@/src/services/attendanceService';
import { parseEmployeeIdNumber } from '@/src/services/employeeService';
import type { UserProfile } from '@/src/types';
import { formatISTDate, formatISTTime } from '@/src/utils/timezone';

type ScopeMode = 'all' | 'selected';
type ModalStep = 'filter_preview' | 'confirm';

export interface DeleteAttendanceModalProps {
  open: boolean;
  onClose: () => void;
  employees: UserProfile[];
  defaultFromDate: string;
  defaultToDate: string;
  defaultEmployeeUid: string;
  onDeleted: (deletedCount: number) => void;
}

export function DeleteAttendanceModal({
  open,
  onClose,
  employees,
  defaultFromDate,
  defaultToDate,
  defaultEmployeeUid,
  onDeleted,
}: DeleteAttendanceModalProps) {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const { dateKey: todayDateKey } = useIstClock();

  const [step, setStep] = useState<ModalStep>('filter_preview');
  const [fromDate, setFromDate] = useState(defaultFromDate || todayDateKey);
  const [toDate, setToDate] = useState(defaultToDate || todayDateKey);
  const [scopeMode, setScopeMode] = useState<ScopeMode>('all');
  const [selectedUids, setSelectedUids] = useState<Set<string>>(() => new Set());

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [preview, setPreview] = useState<AttendanceDeletionPreview | null>(null);

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const sortedEmployees = useMemo(
    () =>
      [...employees].sort(
        (a, b) => parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId),
      ),
    [employees],
  );

  const employeeIdByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const emp of sortedEmployees) {
      map.set(emp.uid, emp.employeeId);
    }
    return map;
  }, [sortedEmployees]);

  useEffect(() => {
    if (!open) {
      return;
    }
    setStep('filter_preview');
    setFromDate(defaultFromDate || todayDateKey);
    setToDate(defaultToDate || todayDateKey);
    if (defaultEmployeeUid && defaultEmployeeUid !== 'all') {
      setScopeMode('selected');
      setSelectedUids(new Set([defaultEmployeeUid]));
    } else {
      setScopeMode('all');
      setSelectedUids(new Set());
    }
    setPreview(null);
    setPreviewError(null);
    setPreviewLoading(false);
    setDeleting(false);
    setDeleteError(null);
  }, [open, defaultFromDate, defaultToDate, defaultEmployeeUid, todayDateKey]);

  const invalidatePreview = () => {
    if (preview) {
      setPreview(null);
    }
    if (previewError) {
      setPreviewError(null);
    }
    if (deleteError) {
      setDeleteError(null);
    }
  };

  const toggleUid = (uid: string) => {
    invalidatePreview();
    setSelectedUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) {
        next.delete(uid);
      } else {
        next.add(uid);
      }
      return next;
    });
  };

  const handlePreview = async () => {
    setPreviewError(null);
    setDeleteError(null);

    if (!fromDate || !toDate) {
      setPreviewError('Select both From Date and To Date (IST).');
      return;
    }
    if (fromDate > toDate) {
      setPreviewError('From Date cannot be later than To Date.');
      return;
    }
    if (scopeMode === 'selected' && selectedUids.size === 0) {
      setPreviewError('Select at least one employee or switch to All Employees.');
      return;
    }

    setPreviewLoading(true);
    try {
      const result = await previewAttendanceForDeletion({
        fromDateKey: fromDate,
        toDateKey: toDate,
        employeeUids: scopeMode === 'all' ? 'all' : Array.from(selectedUids),
      });
      setPreview(result);
    } catch (error) {
      setPreview(null);
      setPreviewError(
        error instanceof AttendanceServiceError
          ? error.message
          : 'Unable to preview attendance records for deletion.',
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const selectedEmployeeSummary = useMemo(() => {
    if (!preview || preview.employeeScope === 'all') {
      return [];
    }
    return preview.selectedEmployeeUids.map((uid) => employeeIdByUid.get(uid) ?? uid);
  }, [preview, employeeIdByUid]);

  const handleConfirmDelete = async () => {
    if (!preview || preview.records.length === 0) {
      return;
    }
    if (!profile || profile.role !== 'admin' || profile.status !== 'active') {
      setDeleteError('Active Admin authentication is required to delete attendance records.');
      return;
    }

    setDeleting(true);
    setDeleteError(null);

    try {
      const result = await deleteAttendanceRecords(
        {
          fromDateKey: preview.fromDateKey,
          toDateKey: preview.toDateKey,
          employeeScope: preview.employeeScope,
          selectedEmployeeIdsSummary: selectedEmployeeSummary,
          records: preview.records,
        },
        {
          uid: profile.uid,
          email: profile.email,
        },
      );

      showToast({
        variant: 'success',
        title: `Deleted ${result.deletedCount} attendance record${result.deletedCount === 1 ? '' : 's'}`,
        description: `IST range ${preview.fromDateKey} to ${preview.toDateKey} updated and logged.`,
      });
      onDeleted(result.deletedCount);
      onClose();
    } catch (error) {
      setDeleteError(
        error instanceof AttendanceServiceError
          ? error.message
          : 'Failed to delete selected attendance records.',
      );
    } finally {
      setDeleting(false);
    }
  };

  const previewCount = preview?.records.length ?? 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={previewLoading || deleting}
      title={
        step === 'confirm'
          ? 'Confirm Attendance Record Deletion'
          : 'Delete Attendance Records'
      }
      description={
        step === 'confirm'
          ? 'Verify the deletion summary below. Deleted attendance records cannot be recovered.'
          : 'Admin-only cleanup tool. Select an IST date range and employee scope to preview records before deleting.'
      }
      className="max-w-2xl"
      footer={
        step === 'filter_preview' ? (
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={previewLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={!preview || previewCount === 0 || previewLoading}
              onClick={() => {
                setDeleteError(null);
                setStep('confirm');
              }}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              {preview && previewCount > 0
                ? `Proceed to Delete (${previewCount})`
                : 'Proceed to Delete'}
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStep('filter_preview')}
              disabled={deleting}
            >
              Back to Preview
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={deleting}
              disabled={deleting || previewCount === 0}
              onClick={() => void handleConfirmDelete()}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              {deleting
                ? 'Deleting...'
                : `Permanently Delete ${previewCount} Record${previewCount === 1 ? '' : 's'}`}
            </Button>
          </>
        )
      }
    >
      {step === 'filter_preview' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="delete-att-from"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                From Date (IST)
              </label>
              <input
                id="delete-att-from"
                type="date"
                value={fromDate}
                max={toDate || todayDateKey}
                disabled={previewLoading}
                onChange={(event) => {
                  invalidatePreview();
                  setFromDate(event.target.value);
                }}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
            <div>
              <label
                htmlFor="delete-att-to"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                To Date (IST)
              </label>
              <input
                id="delete-att-to"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                max={todayDateKey}
                disabled={previewLoading}
                onChange={(event) => {
                  invalidatePreview();
                  setToDate(event.target.value);
                }}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">Employee Scope</span>
              <div
                className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
                role="tablist"
                aria-label="Employee scope"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={scopeMode === 'all'}
                  disabled={previewLoading}
                  onClick={() => {
                    invalidatePreview();
                    setScopeMode('all');
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    scopeMode === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Employees
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={scopeMode === 'selected'}
                  disabled={previewLoading}
                  onClick={() => {
                    invalidatePreview();
                    setScopeMode('selected');
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    scopeMode === 'selected'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Select Employees ({selectedUids.size})
                </button>
              </div>
            </div>

            {scopeMode === 'selected' ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {selectedUids.size} of {sortedEmployees.length} selected
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="font-medium text-blue-600 hover:text-blue-700"
                      onClick={() => {
                        invalidatePreview();
                        setSelectedUids(new Set(sortedEmployees.map((emp) => emp.uid)));
                      }}
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      className="font-medium text-slate-600 hover:text-slate-900"
                      onClick={() => {
                        invalidatePreview();
                        setSelectedUids(new Set());
                      }}
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {sortedEmployees.map((emp) => {
                    const checked = selectedUids.has(emp.uid);
                    return (
                      <label
                        key={emp.uid}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs hover:bg-slate-50"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUid(emp.uid)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                          />
                          <span className="truncate font-medium text-slate-900">{emp.name}</span>
                          {emp.status === 'inactive' ? (
                            <span className="text-[11px] text-slate-400">(Inactive)</span>
                          ) : null}
                        </span>
                        <EmployeeIdChip employeeId={emp.employeeId} />
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={previewLoading}
              disabled={previewLoading}
              onClick={() => void handlePreview()}
              leftIcon={<Eye className="h-3.5 w-3.5" />}
            >
              {previewLoading ? 'Loading Preview...' : 'Preview Matching Records'}
            </Button>
          </div>

          {previewError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{previewError}</span>
            </div>
          ) : null}

          {previewLoading ? (
            <div className="space-y-2 rounded-lg border border-slate-200 p-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : preview ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-slate-700">
                  Matching Records:{' '}
                  <strong className="font-mono text-sm text-slate-900 tabular-nums">
                    {previewCount}
                  </strong>
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {preview.fromDateKey} → {preview.toDateKey}
                </span>
              </div>

              {preview.truncated ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>
                    More than {MAX_ATTENDANCE_DELETE_PREVIEW} records exist in this date range.
                    Narrow the date range if additional records remain after deletion.
                  </span>
                </div>
              ) : null}

              {previewCount === 0 ? (
                <EmptyState
                  icon={<CalendarX2 className="h-5 w-5" strokeWidth={1.75} />}
                  title="No matching attendance records"
                  description="No check-in records matched the selected IST date range and employee filter."
                />
              ) : (
                <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th scope="col" className="px-3 py-2">
                          IST Date
                        </th>
                        <th scope="col" className="px-3 py-2">
                          ID
                        </th>
                        <th scope="col" className="px-3 py-2">
                          Employee
                        </th>
                        <th scope="col" className="px-3 py-2">
                          Check-In (IST)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                      {preview.records.map((rec) => (
                        <tr key={rec.id}>
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-800 tabular-nums">
                            {rec.dateKey}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            <EmployeeIdChip employeeId={rec.employeeId} />
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {rec.employeeName}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-600 tabular-nums">
                            {formatISTTime(rec.checkedInAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-4 text-center text-xs text-slate-500">
              Click <strong>Preview Matching Records</strong> to inspect the exact records and count
              before deleting.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" strokeWidth={1.75} />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Permanent deletion of {previewCount} attendance record
                {previewCount === 1 ? '' : 's'}
              </p>
              <p>
                Only the previewed <code className="font-mono">attendance</code> documents will be
                deleted. Employee profiles, websites, and work sessions will not be modified.
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50 text-xs">
            <div className="flex items-start justify-between gap-4 px-3.5 py-2.5">
              <dt className="shrink-0 text-slate-500">IST Date Range</dt>
              <dd className="min-w-0 text-right font-mono font-semibold text-slate-900 tabular-nums break-words">
                {preview?.fromDateKey
                  ? `${formatISTDate(`${preview.fromDateKey}T12:00:00+05:30`)} (${preview.fromDateKey}) → ${preview.toDateKey}`
                  : '—'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 px-3.5 py-2.5">
              <dt className="shrink-0 text-slate-500">Employee Scope</dt>
              <dd className="min-w-0 text-right font-medium text-slate-900 break-words">
                {preview?.employeeScope === 'all'
                  ? 'All Employees'
                  : selectedEmployeeSummary.join(', ') || 'Selected Employees'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="shrink-0 text-slate-500">Records To Delete</dt>
              <dd className="font-mono text-sm font-semibold text-red-700 tabular-nums">
                {previewCount}
              </dd>
            </div>
          </dl>

          {deleteError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{deleteError}</span>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
