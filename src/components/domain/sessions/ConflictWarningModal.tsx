import { AlertTriangle } from 'lucide-react';
import { Button, EmployeeIdChip, Modal, StatusBadge } from '@/src/components/ui';
import type { ConflictMatch } from '@/src/types';

interface ConflictWarningModalProps {
  open: boolean;
  websiteName: string;
  conflicts: ConflictMatch[];
  submitting: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirmContinue: () => void;
}

export function ConflictWarningModal({
  open,
  websiteName,
  conflicts,
  submitting,
  errorMessage,
  onCancel,
  onConfirmContinue,
}: ConflictWarningModalProps) {
  const teammateCount = conflicts.length;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      preventClose={submitting}
      title={
        teammateCount === 1
          ? `Teammate Already Working on ${websiteName}`
          : `${teammateCount} Teammates Working on ${websiteName}`
      }
      description="Review active teammate task details below before starting a collaborative session."
      className="max-w-xl"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            isLoading={submitting}
            onClick={onConfirmContinue}
          >
            {submitting ? 'Starting Session...' : 'Continue Anyway (Collaborate)'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} />
          <p>
            {teammateCount === 1
              ? 'Another team member currently has an active session on this website. Confirm whether you want to collaborate simultaneously.'
              : 'Multiple team members currently have active sessions on this website. Confirm whether you want to collaborate simultaneously.'}
          </p>
        </div>

        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-0.5">
          {conflicts.map((conflict) => (
            <div
              key={conflict.sessionId}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {conflict.employeeName}
                  </span>
                  <EmployeeIdChip employeeId={conflict.employeeId} />
                </div>
                <StatusBadge tone="working" label="Active" />
              </div>
              <p className="mt-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 break-words">
                “{conflict.description}”
              </p>
            </div>
          ))}
        </div>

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
