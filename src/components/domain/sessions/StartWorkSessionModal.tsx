import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, AlertTriangle, Play } from 'lucide-react';
import { ConflictWarningModal } from '@/src/components/domain/sessions/ConflictWarningModal';
import { Button, Modal, Select, Textarea } from '@/src/components/ui';
import { VALIDATION_LIMITS } from '@/src/constants/app';
import { useWebsites } from '@/src/hooks/useWebsites';
import {
  WorkSessionServiceError,
  type ConflictCheckResult,
  type StartWorkSessionInput,
} from '@/src/services/workSessionService';
import type { ConflictMatch, WorkSession } from '@/src/types';
import { isValidWorkDescription } from '@/src/utils/validators';

interface StartWorkSessionModalProps {
  open: boolean;
  onClose: () => void;
  activeWebsiteIds: ReadonlySet<string>;
  checkConflicts: (websiteId: string) => Promise<ConflictCheckResult>;
  onStartSession: (input: StartWorkSessionInput) => Promise<WorkSession>;
}

interface FieldErrors {
  websiteId?: string;
  description?: string;
}

export function StartWorkSessionModal({
  open,
  onClose,
  activeWebsiteIds,
  checkConflicts,
  onStartSession,
}: StartWorkSessionModalProps) {
  const {
    selectableWebsites,
    websitesById,
    loading: websitesLoading,
    error: websitesError,
    retry: retryWebsites,
  } = useWebsites({ includeArchived: false });

  const [websiteId, setWebsiteId] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [starting, setStarting] = useState(false);

  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [pendingConflicts, setPendingConflicts] = useState<ConflictMatch[]>([]);

  useEffect(() => {
    if (!open) {
      setWebsiteId('');
      setDescription('');
      setErrors({});
      setSubmitError(null);
      setCheckingConflicts(false);
      setStarting(false);
      setConflictModalOpen(false);
      setPendingConflicts([]);
    }
  }, [open]);

  // Default to the first available website that does not already have an active session.
  useEffect(() => {
    if (!open || websitesLoading || selectableWebsites.length === 0) {
      return;
    }
    if (websiteId && selectableWebsites.some((site) => site.id === websiteId)) {
      return;
    }
    const firstIdle = selectableWebsites.find((site) => !activeWebsiteIds.has(site.id));
    setWebsiteId((firstIdle ?? selectableWebsites[0]).id);
  }, [open, websitesLoading, selectableWebsites, websiteId, activeWebsiteIds]);

  const selectedWebsite = useMemo(
    () => (websiteId ? websitesById.get(websiteId) ?? null : null),
    [websiteId, websitesById],
  );

  const alreadyActiveOnSelected = Boolean(websiteId && activeWebsiteIds.has(websiteId));

  const websiteOptions = useMemo(() => {
    if (selectableWebsites.length === 0) {
      return [{ value: '', label: 'No active websites available' }];
    }
    return selectableWebsites.map((site) => {
      const parts = [site.name];
      if (site.clientName?.trim()) {
        parts.push(`— ${site.clientName}`);
      }
      if (site.status === 'maintenance') {
        parts.push('(Maintenance)');
      }
      if (activeWebsiteIds.has(site.id)) {
        parts.push('· Already Active');
      }
      return {
        value: site.id,
        label: parts.join(' '),
      };
    });
  }, [selectableWebsites, activeWebsiteIds]);

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};

    if (!websiteId || !selectedWebsite) {
      nextErrors.websiteId = 'Select an active or maintenance website.';
    } else if (selectedWebsite.status === 'archived') {
      nextErrors.websiteId = 'Archived websites cannot be selected for new work sessions.';
    }

    if (!isValidWorkDescription(description)) {
      nextErrors.description = `Enter a task description (${VALIDATION_LIMITS.workDescriptionMin}–${VALIDATION_LIMITS.workDescriptionMax} characters).`;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const executeStart = async () => {
    setStarting(true);
    setSubmitError(null);

    try {
      await onStartSession({
        websiteId,
        description,
      });
      setConflictModalOpen(false);
      onClose();
    } catch (error) {
      const message =
        error instanceof WorkSessionServiceError
          ? error.message
          : 'Unable to start work session. Please try again.';
      setSubmitError(message);
    } finally {
      setStarting(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!validate()) {
      return;
    }

    if (alreadyActiveOnSelected) {
      setSubmitError(
        `You already have an active session on "${selectedWebsite?.name ?? 'this website'}". Stop it before starting another session on the same website.`,
      );
      return;
    }

    setCheckingConflicts(true);
    try {
      const result = await checkConflicts(websiteId);
      if (result.hasOwnActiveSession) {
        setSubmitError(
          `You already have an active session on "${selectedWebsite?.name ?? 'this website'}". Stop it before starting another session on the same website.`,
        );
        return;
      }

      if (result.otherConflicts.length > 0) {
        setPendingConflicts(result.otherConflicts);
        setConflictModalOpen(true);
        return;
      }

      await executeStart();
    } catch (error) {
      const message =
        error instanceof WorkSessionServiceError
          ? error.message
          : 'Unable to verify active website sessions right now.';
      setSubmitError(message);
    } finally {
      setCheckingConflicts(false);
    }
  };

  const busy = checkingConflicts || starting;
  const trimmedLength = description.trim().length;

  return (
    <>
      <Modal
        open={open && !conflictModalOpen}
        onClose={onClose}
        preventClose={busy}
        title="Start Work Session"
        description="Select a client website and describe the task you are working on."
        className="max-w-xl"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="start-work-session-form"
              isLoading={busy}
              disabled={websitesLoading || selectableWebsites.length === 0 || alreadyActiveOnSelected}
              leftIcon={<Play className="h-4 w-4" />}
            >
              {checkingConflicts
                ? 'Checking Teammates...'
                : starting
                  ? 'Starting...'
                  : 'Start Session'}
            </Button>
          </>
        }
      >
        <form
          id="start-work-session-form"
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-4"
          noValidate
        >
          {websitesError ? (
            <div className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{websitesError}</span>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={retryWebsites}>
                Retry
              </Button>
            </div>
          ) : null}

          <Select
            label="Client Website *"
            value={websiteId}
            onChange={(event) => {
              setWebsiteId(event.target.value);
              if (errors.websiteId) setErrors((prev) => ({ ...prev, websiteId: undefined }));
              if (submitError) setSubmitError(null);
            }}
            options={websiteOptions}
            error={errors.websiteId}
            disabled={busy || websitesLoading || selectableWebsites.length === 0}
            helperText="Only Active and Maintenance websites are selectable. Archived websites are excluded."
          />

          {selectedWebsite?.status === 'maintenance' ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} />
              <span>
                <strong>{selectedWebsite.name}</strong> is currently marked as{' '}
                <strong>Maintenance</strong>. You can still start maintenance work on it.
              </span>
            </div>
          ) : null}

          {alreadyActiveOnSelected ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} />
              <span>
                You already have an active session running on{' '}
                <strong>{selectedWebsite?.name}</strong>. Select another website for concurrent
                tracking, or stop your existing session first.
              </span>
            </div>
          ) : null}

          <div>
            <Textarea
              label="Work Description *"
              placeholder="e.g. Updating homepage hero responsiveness and fixing mobile header spacing"
              rows={3}
              maxLength={VALIDATION_LIMITS.workDescriptionMax}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
                if (submitError) setSubmitError(null);
              }}
              error={errors.description}
              disabled={busy}
              required
            />
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
              <span>Minimum {VALIDATION_LIMITS.workDescriptionMin} characters</span>
              <span className="font-mono tabular-nums">
                {trimmedLength}/{VALIDATION_LIMITS.workDescriptionMax}
              </span>
            </div>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {submitError}
            </div>
          ) : null}
        </form>
      </Modal>

      <ConflictWarningModal
        open={conflictModalOpen}
        websiteName={selectedWebsite?.name ?? 'Selected Website'}
        conflicts={pendingConflicts}
        submitting={starting}
        errorMessage={submitError}
        onCancel={() => {
          setConflictModalOpen(false);
          setPendingConflicts([]);
          setSubmitError(null);
        }}
        onConfirmContinue={() => void executeStart()}
      />
    </>
  );
}
