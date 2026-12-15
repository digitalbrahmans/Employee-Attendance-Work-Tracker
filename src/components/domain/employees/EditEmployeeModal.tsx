import { useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { Button, EmployeeIdChip, Input, Modal, StatusBadge } from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { EmployeeServiceError, updateEmployeeProfile } from '@/src/services/employeeService';
import type { UserProfile } from '@/src/types';
import {
  isValidDesignation,
  isValidEmail,
  isValidEmployeeId,
  isValidEmployeeName,
  isValidPhoneNumber,
} from '@/src/utils/validators';

interface EditEmployeeModalProps {
  employee: UserProfile | null;
  open: boolean;
  onClose: () => void;
  onUpdated?: (employee: UserProfile) => void;
}

interface FieldErrors {
  employeeId?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  designation?: string;
}

export function EditEmployeeModal({ employee, open, onClose, onUpdated }: EditEmployeeModalProps) {
  const { profile: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [employeeId, setEmployeeId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [designation, setDesignation] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && employee) {
      setEmployeeId(employee.employeeId);
      setName(employee.name);
      setEmail(employee.email);
      setPhoneNumber(employee.phoneNumber ?? '');
      setDesignation(employee.designation ?? '');
      setErrors({});
      setSubmitError(null);
      setSubmitting(false);
    }
  }, [open, employee]);

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};

    if (!isValidEmployeeId(employeeId.trim().toUpperCase())) {
      nextErrors.employeeId = 'Employee ID must match DB001 format (DB + at least 3 digits).';
    }
    if (!isValidEmployeeName(name)) {
      nextErrors.name = 'Full name must be between 2 and 100 characters.';
    }
    if (!isValidEmail(email)) {
      nextErrors.email = 'Enter a valid company email address.';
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

    if (!employee || !currentAdmin) {
      return;
    }
    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateEmployeeProfile(
        {
          uid: employee.uid,
          employeeId: employeeId.trim().toUpperCase(),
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
        title: `Updated ${updated.employeeId}`,
        description: `Changes to ${updated.name}'s profile have been saved.`,
      });
      onUpdated?.(updated);
      onClose();
    } catch (error) {
      const message =
        error instanceof EmployeeServiceError
          ? error.message
          : 'Unable to update employee profile right now.';
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!employee) {
    return null;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={submitting}
      title="Edit Employee Profile"
      description="Update profile information or assign a unique DB-prefixed Employee ID."
      className="max-w-xl"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-employee-form"
            isLoading={submitting}
            leftIcon={<Save className="h-4 w-4" />}
          >
            {submitting ? 'Saving Changes...' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <EmployeeIdChip employeeId={employee.employeeId} />
          <StatusBadge
            tone={employee.role === 'admin' ? 'working' : 'available'}
            label={employee.role === 'admin' ? 'Admin' : 'Employee'}
          />
          <StatusBadge
            tone={employee.status === 'active' ? 'active' : 'inactive'}
            label={employee.status === 'active' ? 'Active' : 'Inactive'}
          />
        </div>
        <span className="font-mono text-[11px] text-slate-500">UID: {employee.uid}</span>
      </div>

      <form
        id="edit-employee-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Employee ID *"
            value={employeeId}
            onChange={(event) => {
              setEmployeeId(event.target.value.toUpperCase());
              if (errors.employeeId) setErrors((prev) => ({ ...prev, employeeId: undefined }));
              if (submitError) setSubmitError(null);
            }}
            error={errors.employeeId}
            helperText="Admin-only. Must be unique (e.g. DB002). Retired IDs cannot be reused."
            className="font-mono uppercase"
            disabled={submitting}
            required
          />

          <Input
            label="Full Name *"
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
        </div>

        <Input
          label="Email Address *"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            if (submitError) setSubmitError(null);
          }}
          error={errors.email}
          helperText="Starter Tier note: if you change this email, also update the user's login email in Firebase Console Authentication."
          disabled={submitting}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Designation (Optional)"
            placeholder="e.g. Full-Stack Developer"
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
