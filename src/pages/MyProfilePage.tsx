import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Camera,
  Lock,
  Mail,
  Pencil,
  Save,
  Shield,
  Trash2,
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
import {
  EmployeeServiceError,
  updateOwnProfile,
  updateOwnProfilePhoto,
} from '@/src/services/employeeService';
import { isValidEmployeeName, isValidPhotoUrl } from '@/src/utils/validators';

export function MyProfilePage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  // Full Name self-service editing state
  const [isEditingName, setIsEditingName] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [nameSubmitError, setNameSubmitError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Profile Photo URL self-service editing state
  const [isEditingPhoto, setIsEditingPhoto] = useState(false);
  const [photoDraft, setPhotoDraft] = useState('');
  const [photoError, setPhotoError] = useState<string | undefined>(undefined);
  const [photoSubmitError, setPhotoSubmitError] = useState<string | null>(null);
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (profile && !isEditingName) {
      setName(profile.name);
      setNameError(undefined);
      setNameSubmitError(null);
    }
  }, [profile, isEditingName]);

  useEffect(() => {
    if (profile && !isEditingPhoto) {
      setPhotoDraft(profile.photoURL ?? '');
      setPhotoError(undefined);
      setPhotoSubmitError(null);
    }
  }, [profile, isEditingPhoto]);

  useEffect(() => {
    if (!isEditingName) {
      return;
    }
    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isEditingName]);

  useEffect(() => {
    if (!isEditingPhoto) {
      return;
    }
    const timer = window.setTimeout(() => {
      photoInputRef.current?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isEditingPhoto]);

  const handlePreviewStatusChange = useCallback(
    (status: 'idle' | 'loading' | 'loaded' | 'error') => {
      setPreviewStatus(status);
    },
    [],
  );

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
  const hasNameChanges = trimmedInputName !== profile.name.trim();

  const currentPhotoUrl = (profile.photoURL ?? '').trim();
  const trimmedPhotoDraft = photoDraft.trim();
  const hasPhotoChanges = trimmedPhotoDraft !== currentPhotoUrl;
  const isDraftUrlValid = isValidPhotoUrl(trimmedPhotoDraft);
  const isBusy = savingName || savingPhoto || removingPhoto;

  const handleStartEditName = () => {
    if (isBusy) {
      return;
    }
    setIsEditingPhoto(false);
    setName(profile.name);
    setNameError(undefined);
    setNameSubmitError(null);
    setIsEditingName(true);
  };

  const handleCancelEditName = () => {
    if (savingName) {
      return;
    }
    setName(profile.name);
    setNameError(undefined);
    setNameSubmitError(null);
    setIsEditingName(false);
  };

  const handleSubmitName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) {
      return;
    }

    setNameSubmitError(null);

    if (!isValidEmployeeName(name)) {
      setNameError(
        `Full name must be between ${VALIDATION_LIMITS.employeeNameMin} and ${VALIDATION_LIMITS.employeeNameMax} characters.`,
      );
      nameInputRef.current?.focus();
      return;
    }

    if (!hasNameChanges) {
      setIsEditingName(false);
      return;
    }

    setSavingName(true);
    try {
      const updated = await updateOwnProfile(profile.uid, { name: trimmedInputName });
      setName(updated.name);
      setIsEditingName(false);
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
      setNameSubmitError(message);
      showToast({
        variant: 'error',
        title: 'Update failed',
        description: message,
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleStartEditPhoto = () => {
    if (isBusy) {
      return;
    }
    setIsEditingName(false);
    setPhotoDraft(currentPhotoUrl);
    setPhotoError(undefined);
    setPhotoSubmitError(null);
    setIsEditingPhoto(true);
  };

  const handleCancelEditPhoto = () => {
    if (savingPhoto || removingPhoto) {
      return;
    }
    setPhotoDraft(currentPhotoUrl);
    setPhotoError(undefined);
    setPhotoSubmitError(null);
    setIsEditingPhoto(false);
  };

  const handleSubmitPhoto = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) {
      return;
    }

    setPhotoSubmitError(null);

    if (!isDraftUrlValid) {
      setPhotoError(
        `Enter a valid publicly accessible HTTPS image URL (max ${VALIDATION_LIMITS.photoUrlMax} characters).`,
      );
      photoInputRef.current?.focus();
      return;
    }

    if (!hasPhotoChanges) {
      setIsEditingPhoto(false);
      return;
    }

    setSavingPhoto(true);
    try {
      const updated = await updateOwnProfilePhoto(profile.uid, { photoURL: trimmedPhotoDraft });
      setPhotoDraft(updated.photoURL ?? '');
      setIsEditingPhoto(false);
      showToast({
        variant: 'success',
        title: updated.photoURL ? 'Profile photo updated' : 'Profile photo removed',
        description: updated.photoURL
          ? 'Your profile avatar has been updated across the workspace.'
          : 'Your profile has been restored to the default initials avatar.',
      });
    } catch (error) {
      const message =
        error instanceof EmployeeServiceError
          ? error.message
          : 'Unable to save your profile photo right now.';
      setPhotoSubmitError(message);
      showToast({
        variant: 'error',
        title: 'Photo update failed',
        description: message,
      });
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (isBusy || !currentPhotoUrl) {
      return;
    }

    setPhotoSubmitError(null);
    setRemovingPhoto(true);
    try {
      await updateOwnProfilePhoto(profile.uid, { photoURL: '' });
      setPhotoDraft('');
      setPhotoError(undefined);
      setIsEditingPhoto(false);
      showToast({
        variant: 'success',
        title: 'Profile photo removed',
        description: 'Default initials avatar restored.',
      });
    } catch (error) {
      const message =
        error instanceof EmployeeServiceError
          ? error.message
          : 'Unable to remove your profile photo right now.';
      setPhotoSubmitError(message);
      showToast({
        variant: 'error',
        title: 'Remove photo failed',
        description: message,
      });
    } finally {
      setRemovingPhoto(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View your verified workspace account details and manage your display name and profile photo URL."
        actions={
          !isEditingName ? (
            <Button
              variant="primary"
              onClick={handleStartEditName}
              disabled={isBusy}
              leftIcon={<Pencil className="h-4 w-4" />}
            >
              Edit Profile
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={handleCancelEditName}
              disabled={savingName}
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
            <div className="flex flex-col items-start gap-2.5 sm:items-center">
              <EmployeeAvatar
                name={isEditingName && trimmedInputName.length >= 2 ? trimmedInputName : profile.name}
                photoURL={currentPhotoUrl}
                status={profile.status}
                size="xl"
                shape="circle"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={isEditingPhoto ? handleCancelEditPhoto : handleStartEditPhoto}
                  disabled={savingName || savingPhoto || removingPhoto}
                  leftIcon={<Camera className="h-3.5 w-3.5" />}
                >
                  {isEditingPhoto ? 'Close Photo' : 'Edit Photo'}
                </Button>
                {currentPhotoUrl ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleRemovePhoto()}
                    isLoading={removingPhoto}
                    disabled={savingName || savingPhoto || removingPhoto}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  >
                    Remove Photo
                  </Button>
                ) : null}
              </div>
            </div>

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
        </div>

        {isEditingPhoto ? (
          <form
            onSubmit={(event) => void handleSubmitPhoto(event)}
            className="mt-6 border-t border-slate-200 pt-6"
            noValidate
          >
            <div className="max-w-xl space-y-4">
              <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
                <EmployeeAvatar
                  name={profile.name}
                  photoURL={trimmedPhotoDraft}
                  size="xl"
                  shape="circle"
                  onImageStatusChange={handlePreviewStatusChange}
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold text-slate-900">Live Avatar Preview</p>
                  {!trimmedPhotoDraft ? (
                    <p className="text-xs text-slate-600">
                      Default initials avatar will be displayed.
                    </p>
                  ) : !isDraftUrlValid ? (
                    <p className="text-xs text-red-600">
                      Enter a publicly accessible HTTPS URL (http:// and data: URLs are not permitted).
                    </p>
                  ) : previewStatus === 'loading' ? (
                    <p className="text-xs text-slate-600">Loading image preview...</p>
                  ) : previewStatus === 'loaded' ? (
                    <p className="text-xs text-emerald-700">
                      Image loaded cleanly. Click Save Photo to apply.
                    </p>
                  ) : (
                    <p className="text-xs text-amber-700">
                      Image could not be loaded from this URL. Initials fallback is shown automatically.
                    </p>
                  )}
                </div>
              </div>

              <Input
                ref={photoInputRef}
                label="Profile Photo URL"
                type="url"
                placeholder="https://example.com/your-photo.jpg"
                value={photoDraft}
                maxLength={VALIDATION_LIMITS.photoUrlMax}
                onChange={(event) => {
                  setPhotoDraft(event.target.value);
                  if (photoError) setPhotoError(undefined);
                  if (photoSubmitError) setPhotoSubmitError(null);
                }}
                error={photoError}
                helperText="Paste a publicly accessible HTTPS image URL (maximum 500 characters). Leave blank or click Remove Photo to restore initials."
                disabled={savingPhoto || removingPhoto}
              />

              {photoSubmitError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {photoSubmitError}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={savingPhoto}
                  disabled={!hasPhotoChanges || !isDraftUrlValid || savingPhoto || removingPhoto}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  {savingPhoto ? 'Saving Photo...' : 'Save Photo'}
                </Button>
                {currentPhotoUrl ? (
                  <Button
                    type="button"
                    variant="danger"
                    isLoading={removingPhoto}
                    disabled={savingPhoto || removingPhoto}
                    onClick={() => void handleRemovePhoto()}
                    leftIcon={<Trash2 className="h-4 w-4" />}
                  >
                    {removingPhoto ? 'Removing...' : 'Remove Photo'}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCancelEditPhoto}
                  disabled={savingPhoto || removingPhoto}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        ) : null}

        {isEditingName ? (
          <form
            onSubmit={(event) => void handleSubmitName(event)}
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
                  if (nameSubmitError) setNameSubmitError(null);
                }}
                error={nameError}
                helperText="Visible across Team Activity, your dashboard, and navigation header (2–100 characters). Historical attendance and work logs retain their check-in snapshots."
                disabled={savingName}
                required
              />

              {nameSubmitError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {nameSubmitError}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={savingName}
                  disabled={!hasNameChanges || savingName}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  {savingName ? 'Saving Changes...' : 'Save Changes'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCancelEditName}
                  disabled={savingName}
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
