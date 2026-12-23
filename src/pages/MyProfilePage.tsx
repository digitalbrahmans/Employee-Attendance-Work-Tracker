import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Camera,
  Lock,
  Mail,
  Pencil,
  Save,
  Shield,
  User,
  X,
} from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { EmployeeAvatar } from '@/src/components/domain/employees/EmployeeAvatar';
import {
  Button,
  Card,
  CardHeader,
  EmployeeIdChip,
  Input,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { VALIDATION_LIMITS } from '@/src/constants/app';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { EmployeeServiceError, updateOwnProfile } from '@/src/services/employeeService';
import { isValidEmployeeName } from '@/src/utils/validators';

export function MyProfilePage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (profile && !isEditing) {
      setName(profile.name);
      setNameError(undefined);
      setSubmitError(null);
    }
  }, [profile, isEditing]);

  useEffect(() => {
    if (!isEditing) {
      return;
    }
    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isEditing]);

  if (!profile) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-56" />
        <Card padding="lg">
          <div className="flex items-center gap-4">
            <Skeleton className="h-20 w-20 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const trimmedInputName = name.trim();
  const hasChanges = trimmedInputName !== profile.name.trim();

  const handleStartEdit = () => {
    setName(profile.name);
    setNameError(undefined);
    setSubmitError(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (saving) {
      return;
    }
    setName(profile.name);
    setNameError(undefined);
    setSubmitError(null);
    setIsEditing(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) {
      return;
    }

    setSubmitError(null);

    if (!isValidEmployeeName(name)) {
      setNameError(
        `Full name must be between ${VALIDATION_LIMITS.employeeNameMin} and ${VALIDATION_LIMITS.employeeNameMax} characters.`,
      );
      nameInputRef.current?.focus();
      return;
    }

    if (!hasChanges) {
      setIsEditing(false);
      return;
    }

    setSaving(true);
    try {
      const updated = await updateOwnProfile(profile.uid, { name: trimmedInputName });
      setName(updated.name);
      setIsEditing(false);
      showToast({
        variant: 'success',
        title: 'Profile updated',
        description: `Your display name is now "${updated.name}".`,
      });
    } catch (error) {
      const message =
        error instanceof EmployeeServiceError
          ? error.message
          : 'Unable to update your profile right now.';
      setSubmitError(message);
      showToast({
        variant: 'error',
        title: 'Update failed',
        description: message,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View your verified workspace account details and update your personal display name."
        actions={
          !isEditing ? (
            <Button
              variant="primary"
              onClick={handleStartEdit}
              leftIcon={<Pencil className="h-4 w-4" />}
            >
              Edit Profile
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={handleCancelEdit}
              disabled={saving}
              leftIcon={<X className="h-4 w-4" />}
            >
              Cancel Editing
            </Button>
          )
        }
      />

      <Card padding="lg">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <EmployeeAvatar
              name={isEditing && trimmedInputName.length >= 2 ? trimmedInputName : profile.name}
              photoURL={profile.photoURL}
              status={profile.status}
              size="xl"
              shape="circle"
            />
            <div className="min-w-0 space-y-1.5">
              <h2 className="truncate text-lg font-semibold text-slate-900">{profile.name}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <EmployeeIdChip employeeId={profile.employeeId} className="px-2.5 py-1 text-xs" />
                <StatusBadge
                  tone={profile.role === 'admin' ? 'working' : 'available'}
                  label={profile.role === 'admin' ? 'Admin' : 'Employee'}
                />
                <StatusBadge
                  tone={profile.status === 'active' ? 'active' : 'inactive'}
                  label={profile.status === 'active' ? 'Active' : 'Inactive'}
                />
              </div>
              <p className="text-sm text-slate-600">
                {profile.designation?.trim() ? profile.designation : 'Team Member'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 sm:max-w-xs">
            <div className="flex items-center gap-2 font-medium text-slate-800">
              <Camera className="h-3.5 w-3.5 shrink-0 text-slate-500" strokeWidth={1.75} />
              <span>Default Avatar Active</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Profile photo upload requires Firebase Storage activation, which is currently disabled on this free-tier setup. Initials avatar fallback is shown automatically.
            </p>
          </div>
        </div>

        {isEditing ? (
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="mt-6 border-t border-slate-200 pt-6"
            noValidate
          >
            <div className="max-w-lg space-y-4">
              <Input
                ref={nameInputRef}
                label="Full Name *"
                value={name}
                maxLength={VALIDATION_LIMITS.employeeNameMax}
                onChange={(event) => {
                  setName(event.target.value);
                  if (nameError) setNameError(undefined);
                  if (submitError) setSubmitError(null);
                }}
                error={nameError}
                helperText="Visible across Team Activity, your dashboard, and navigation header (2–100 characters). Historical attendance and work logs retain their check-in snapshots."
                disabled={saving}
                required
              />

              {submitError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {submitError}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={saving}
                  disabled={!hasChanges || saving}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  {saving ? 'Saving Changes...' : 'Save Changes'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCancelEdit}
                  disabled={saving}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        ) : null}
      </Card>

      <Card>
        <CardHeader
          title="Account & Identity Details"
          description="Read-only workspace fields managed by your Digital Brahmans Admin."
          action={
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
              <Lock className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} aria-hidden="true" />
              <span>Admin Controlled</span>
            </span>
          }
        />

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-start gap-3">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Full Name</p>
              <p className="mt-0.5 break-words text-sm font-medium text-slate-900">
                {profile.name}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Employee ID</p>
              <div className="mt-1">
                <EmployeeIdChip employeeId={profile.employeeId} />
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Email Address</p>
              <p className="mt-0.5 break-all text-sm font-medium text-slate-900">
                {profile.email}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Designation</p>
              <p className="mt-0.5 break-words text-sm font-medium text-slate-900">
                {profile.designation?.trim() ? profile.designation : 'Not specified'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Role</p>
              <div className="mt-1">
                <StatusBadge
                  tone={profile.role === 'admin' ? 'working' : 'available'}
                  label={profile.role === 'admin' ? 'Admin' : 'Employee'}
                />
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Account Status</p>
              <div className="mt-1">
                <StatusBadge
                  tone={profile.status === 'active' ? 'active' : 'inactive'}
                  label={profile.status === 'active' ? 'Active' : 'Inactive'}
                />
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
