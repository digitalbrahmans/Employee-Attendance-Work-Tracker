import { useState } from 'react';
import { AlertTriangle, CheckCircle2, UserCheck, UserX } from 'lucide-react';
import { Button, EmployeeIdChip, Modal } from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { EmployeeServiceError, updateEmployeeAccountStatus } from '@/src/services/employeeService';
import type { UserProfile } from '@/src/types';

interface ToggleEmployeeStatusModalProps {
  employee: UserProfile | null;
  open: boolean;
  onClose: () => void;
  onUpdated?: (employee: UserProfile) => void;
}

export function ToggleEmployeeStatusModal({
  employee,
  open,
  onClose,
  onUpdated,
}: ToggleEmployeeStatusModalProps) {
  const { profile: currentAdmin } = useAuth();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!employee) {
    return null;
  }

  const willDeactivate = employee.status === 'active';
  const nextStatus = willDeactivate ? 'inactive' : 'active';

  const handleConfirm = async () => {
    if (!currentAdmin) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const updated = await updateEmployeeAccountStatus(employee.uid, nextStatus, {
        uid: currentAdmin.uid,
        email: currentAdmin.email,
      });
      showToast({
        variant: willDeactivate ? 'info' : 'success',
        title: willDeactivate
          ? `${updated.employeeId} deactivated`
          : `${updated.employeeId} reactivated`,
        description: willDeactivate
          ? `${updated.name} is now blocked from signing in and creating new records. Historical data is preserved.`
          : `${updated.name}'s authorized workspace access has been restored.`,
      });
      onUpdated?.(updated);
      onClose();
    } catch (error) {
      const message =
        error instanceof EmployeeServiceError
          ? error.message
          : 'Unable to update employee account status.';
      setErrorMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={submitting}
      title={willDeactivate ? 'Deactivate Employee Account' : 'Reactivate Employee Account'}
      description="Confirm account status change."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={willDeactivate ? 'danger' : 'primary'}
            isLoading={submitting}
            onClick={() => void handleConfirm()}
            leftIcon={
              willDeactivate ? (
                <UserX className="h-4 w-4" />
              ) : (
                <UserCheck className="h-4 w-4" />
              )
            }
          >
            {submitting
              ? willDeactivate
                ? 'Deactivating...'
                : 'Reactivating...'
              : willDeactivate
                ? 'Deactivate Account'
                : 'Reactivate Account'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{employee.name}</p>
            <p className="truncate text-xs text-slate-500">{employee.email}</p>
          </div>
          <EmployeeIdChip employeeId={employee.employeeId} />
        </div>

        {willDeactivate ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-700" strokeWidth={1.75} />
              <span>Access Impact</span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-amber-800">
              <li>Blocks future sign-ins and redirects active app sessions out of protected routes.</li>
              <li>
                Firestore Security Rules immediately block new attendance check-ins and work
                sessions.
              </li>
              <li>All historical attendance and work session records remain preserved.</li>
            </ul>
          </div>
        ) : (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" strokeWidth={1.75} />
              <span>Restore Workspace Access</span>
            </div>
            <p className="text-emerald-800">
              Reactivating restores {employee.name}&apos;s ability to sign in, check in daily, and
              manage website work sessions.
            </p>
          </div>
        )}

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {errorMessage}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
