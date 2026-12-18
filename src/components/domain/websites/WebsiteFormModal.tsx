import { useEffect, useState, type FormEvent } from 'react';
import { Globe, Save } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import {
  createWebsite,
  updateWebsite,
  WebsiteServiceError,
} from '@/src/services/websiteService';
import type { Website, WebsiteStatus } from '@/src/types';
import {
  isValidClientName,
  isValidHttpUrl,
  isValidWebsiteName,
  isValidWebsiteStatus,
} from '@/src/utils/validators';

interface WebsiteFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  website?: Website | null;
  onClose: () => void;
  onSaved?: (website: Website) => void;
}

interface FieldErrors {
  name?: string;
  url?: string;
  clientName?: string;
  status?: string;
}

export function WebsiteFormModal({
  open,
  mode,
  website,
  onClose,
  onSaved,
}: WebsiteFormModalProps) {
  const { firebaseUser, profile: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [clientName, setClientName] = useState('');
  const [status, setStatus] = useState<WebsiteStatus>('active');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = mode === 'edit';

  useEffect(() => {
    if (!open) {
      setName('');
      setUrl('');
      setClientName('');
      setStatus('active');
      setErrors({});
      setSubmitError(null);
      setSubmitting(false);
      return;
    }

    if (isEdit && website) {
      setName(website.name);
      setUrl(website.url ?? '');
      setClientName(website.clientName ?? '');
      setStatus(website.status);
    } else {
      setName('');
      setUrl('');
      setClientName('');
      setStatus('active');
    }
    setErrors({});
    setSubmitError(null);
    setSubmitting(false);
  }, [open, isEdit, website]);

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};

    if (!isValidWebsiteName(name)) {
      nextErrors.name = 'Website name must be between 2 and 120 characters.';
    }
    if (!isValidHttpUrl(url)) {
      nextErrors.url = 'Enter a valid URL starting with http:// or https://, or leave blank.';
    }
    if (!isValidClientName(clientName)) {
      nextErrors.clientName = 'Client name must be 100 characters or fewer.';
    }
    if (!isValidWebsiteStatus(status)) {
      nextErrors.status = 'Select a valid website status.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!currentAdmin) {
      setSubmitError('Active Admin session is required.');
      return;
    }
    if (isEdit && !website) {
      setSubmitError('Target website record was not found.');
      return;
    }
    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const actor = {
        uid: firebaseUser?.uid ?? currentAdmin.uid,
        email: firebaseUser?.email ?? currentAdmin.email,
      };

      const saved =
        isEdit && website
          ? await updateWebsite(
              {
                id: website.id,
                name,
                url,
                clientName,
                status,
              },
              actor,
            )
          : await createWebsite(
              {
                name,
                url,
                clientName,
                status,
              },
              actor,
            );

      showToast({
        variant: 'success',
        title: isEdit ? `Updated "${saved.name}"` : `Added "${saved.name}"`,
        description:
          saved.status === 'archived'
            ? 'Website archived. Historical session records remain preserved.'
            : 'Website registry updated in Firestore.',
      });

      onSaved?.(saved);
      onClose();
    } catch (error) {
      const message =
        error instanceof WebsiteServiceError
          ? error.message
          : isEdit
            ? 'Unable to update website record.'
            : 'Unable to create website record.';
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const statusOptions = isEdit
    ? [
        { value: 'active', label: 'Active (Selectable for work sessions)' },
        { value: 'maintenance', label: 'Maintenance (Selectable with warning state)' },
        { value: 'archived', label: 'Archived (Hidden from new sessions)' },
      ]
    : [
        { value: 'active', label: 'Active (Selectable for work sessions)' },
        { value: 'maintenance', label: 'Maintenance (Selectable for maintenance work)' },
      ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={submitting}
      title={isEdit ? 'Edit Client Website' : 'Add Client Website'}
      description={
        isEdit
          ? 'Update website metadata or availability status. Existing work sessions preserve their recorded labels.'
          : 'Register a client website for employee work session tracking and conflict warnings.'
      }
      className="max-w-xl"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="website-form"
            isLoading={submitting}
            leftIcon={isEdit ? <Save className="h-4 w-4" /> : <Globe className="h-4 w-4" />}
          >
            {submitting
              ? isEdit
                ? 'Saving Changes...'
                : 'Adding Website...'
              : isEdit
                ? 'Save Changes'
                : 'Add Website'}
          </Button>
        </>
      }
    >
      <form
        id="website-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4"
        noValidate
      >
        <Input
          label="Website Name *"
          placeholder="e.g. Acme Corp Marketing Site"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            if (submitError) setSubmitError(null);
          }}
          error={errors.name}
          helperText="2–120 characters. Displayed in work session selectors and conflict alerts."
          disabled={submitting}
          required
        />

        <Input
          label="Website URL (Optional)"
          type="url"
          placeholder="https://acmecorp.com"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            if (errors.url) setErrors((prev) => ({ ...prev, url: undefined }));
            if (submitError) setSubmitError(null);
          }}
          error={errors.url}
          helperText="Valid http:// or https:// URL, or leave blank for internal/staging projects."
          className="font-mono text-xs"
          disabled={submitting}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Client Name (Optional)"
            placeholder="e.g. Acme Corporation"
            value={clientName}
            onChange={(event) => {
              setClientName(event.target.value);
              if (errors.clientName) setErrors((prev) => ({ ...prev, clientName: undefined }));
              if (submitError) setSubmitError(null);
            }}
            error={errors.clientName}
            helperText="Up to 100 characters."
            disabled={submitting}
          />

          <Select
            label="Status *"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as WebsiteStatus);
              if (errors.status) setErrors((prev) => ({ ...prev, status: undefined }));
              if (submitError) setSubmitError(null);
            }}
            options={statusOptions}
            error={errors.status}
            disabled={submitting}
          />
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          Only <strong className="text-slate-900">Active</strong> and{' '}
          <strong className="text-slate-900">Maintenance</strong> websites appear in employee work
          session dropdowns.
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
  );
}
