import { useState } from 'react';
import { AlertTriangle, Archive } from 'lucide-react';
import { Button, Modal, StatusBadge } from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import {
  archiveWebsite,
  WEBSITE_STATUS_LABELS,
  WebsiteServiceError,
} from '@/src/services/websiteService';
import type { Website } from '@/src/types';

interface ArchiveWebsiteModalProps {
  website: Website | null;
  open: boolean;
  onClose: () => void;
  onArchived?: (website: Website) => void;
}

export function ArchiveWebsiteModal({
  website,
  open,
  onClose,
  onArchived,
}: ArchiveWebsiteModalProps) {
  const { firebaseUser, profile: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!website) {
    return null;
  }

  const handleConfirm = async () => {
    if (!currentAdmin) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const updated = await archiveWebsite(website.id, {
        uid: firebaseUser?.uid ?? currentAdmin.uid,
        email: firebaseUser?.email ?? currentAdmin.email,
      });

      showToast({
        variant: 'info',
        title: `Archived "${updated.name}"`,
        description:
          'Excluded from new work sessions while preserving all historical records.',
      });

      onArchived?.(updated);
      onClose();
    } catch (error) {
      const message =
        error instanceof WebsiteServiceError
          ? error.message
          : 'Unable to archive website right now.';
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
      title="Archive Client Website"
      description="Confirm archiving this website without deleting historical records."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            isLoading={submitting}
            onClick={() => void handleConfirm()}
            leftIcon={<Archive className="h-4 w-4" />}
          >
            {submitting ? 'Archiving...' : 'Archive Website'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{website.name}</p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {website.clientName?.trim() ? website.clientName : 'Internal / No client specified'}
              {website.url?.trim() ? ` · ${website.url}` : ''}
            </p>
          </div>
          <StatusBadge
            tone={website.status}
            label={WEBSITE_STATUS_LABELS[website.status]}
          />
        </div>

        <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-700" strokeWidth={1.75} />
            <span>Archive Behavior &amp; Historical Resilience</span>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-amber-800">
            <li>Removes this website from new employee work session selectors immediately.</li>
            <li>Preserves the website document in Firestore (records are never deleted).</li>
            <li>
              Existing work sessions continue displaying{' '}
              <strong>{website.name}</strong> cleanly.
            </li>
            <li>You can restore this website anytime by editing its status back to Active.</li>
          </ul>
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
