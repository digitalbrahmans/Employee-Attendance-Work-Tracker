import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Info, UserPlus } from 'lucide-react';
import { Button, Input, Modal } from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { createEmployeeProfile, EmployeeServiceError } from '@/src/services/employeeService';
import type { UserProfile } from '@/src/types';
import { firebaseConfig } from '@/src/firebase';
import {
  isValidDesignation,
  isValidEmail,
  isValidEmployeeName,
  isValidFirebaseUid,
  isValidPhoneNumber,
} from '@/src/utils/validators';

interface CreateEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (employee: UserProfile) => void;
}

interface FieldErrors {
  uid?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  designation?: string;
}

export function CreateEmployeeModal({ open, onClose, onCreated }: CreateEmployeeModalProps) {
  const { profile: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [uid, setUid] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [designation, setDesignation] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setUid('');
      setName('');
      setEmail('');
      setPhoneNumber('');
      setDesignation('');
      setErrors({});
      setSubmitError(null);
      setSubmitting(false);
    }
  }, [open]);

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};

    if (!isValidFirebaseUid(uid)) {
      nextErrors.uid =
        'Enter the Firebase Auth User UID copied from Firebase Console (letters, numbers, _ or -).';
    }
    if (!isValidEmployeeName(name)) {
      nextErrors.name = 'Full name must be between 2 and 100 characters.';
    }
    if (!isValidEmail(email)) {
      nextErrors.email = 'Enter a valid email address matching the Firebase Auth user.';
    }
    if (!isValidPhoneNumber(phoneNumber)) {
      nextErrors.phoneNumber = 'Enter a valid phone number (6–30 characters) or leave blank.';
    }
    if (!isValidDesignation(designation)) {
      nextErrors.designation = 'Designation must be 80 characters or fewer.';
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
    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const created = await createEmployeeProfile(
        {
          uid,
          name,
          email,
          phoneNumber,
          designation,
        },
        {
          uid: currentAdmin.uid,
          email: currentAdmin.email,
        },
      );

      showToast({
        variant: 'success',
        title: `Employee ${created.employeeId} created`,
        description: `${created.name} is now active in the Digital Brahmans directory.`,
      });
      onCreated?.(created);
      onClose();
    } catch (error) {
      const message =
        error instanceof EmployeeServiceError
          ? error.message
          : 'Unable to create employee profile. Please check your inputs and try again.';
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const consoleUsersUrl = firebaseConfig.projectId
    ? `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/users`
    : 'https://console.firebase.google.com/';

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={submitting}
      title="Add Employee Profile"
      description="Register an employee account with an atomic DB-prefixed Employee ID."
      className="max-w-xl"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-employee-form"
            isLoading={submitting}
            leftIcon={<UserPlus className="h-4 w-4" />}
          >
            {submitting ? 'Creating Profile...' : 'Create Employee'}
          </Button>
        </>
      }
    >
      <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-slate-700 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
            <Info className="h-3.5 w-3.5 text-blue-600" strokeWidth={1.75} />
            <span>Manual Auth Account Step (Firebase Console)</span>
          </div>
          <a
            href={consoleUsersUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
          >
            <span>Open Auth Users</span>
            <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
          </a>
        </div>
        <p className="leading-relaxed text-slate-600">
          First create the user&apos;s Email &amp; Password account in Firebase Console
          Authentication, then paste their <strong>User UID</strong> below. A unique sequential ID
          (<code className="font-mono">DB002</code>, <code className="font-mono">DB003</code>, ...)
          is generated automatically without signing you out.
        </p>
      </div>

      <form
        id="create-employee-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4"
        noValidate
      >
        <Input
          label="Firebase Auth UID *"
          placeholder="e.g. 9xK2mP7qRtV8wY1zAbCdEfGhIjK2"
          value={uid}
          onChange={(event) => {
            setUid(event.target.value);
            if (errors.uid) setErrors((prev) => ({ ...prev, uid: undefined }));
            if (submitError) setSubmitError(null);
          }}
          error={errors.uid}
          helperText="Copied from Firebase Console → Authentication → Users → User UID column."
          className="font-mono text-xs"
          disabled={submitting}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Full Name *"
            placeholder="e.g. Aarav Sharma"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              if (submitError) setSubmitError(null);
            }}
            error={errors.name}
            disabled={submitting}
            required
          />

          <Input
            label="Email Address *"
            type="email"
            placeholder="aarav@digitalbrahmans.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              if (submitError) setSubmitError(null);
            }}
            error={errors.email}
            disabled={submitting}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Designation (Optional)"
            placeholder="e.g. Frontend Developer"
            value={designation}
            onChange={(event) => {
              setDesignation(event.target.value);
              if (errors.designation) setErrors((prev) => ({ ...prev, designation: undefined }));
            }}
            error={errors.designation}
            disabled={submitting}
          />

          <Input
            label="Phone Number (Optional)"
            type="tel"
            placeholder="e.g. +91 98765 43210"
            value={phoneNumber}
            onChange={(event) => {
              setPhoneNumber(event.target.value);
              if (errors.phoneNumber) setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
            }}
            error={errors.phoneNumber}
            disabled={submitting}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          <span>
            Assigned Role: <strong className="text-slate-900">Employee</strong>
          </span>
          <span>
            Initial Status: <strong className="text-emerald-700">Active</strong>
          </span>
          <span>
            Employee ID: <strong className="font-mono text-slate-900">Auto DB###</strong>
          </span>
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
