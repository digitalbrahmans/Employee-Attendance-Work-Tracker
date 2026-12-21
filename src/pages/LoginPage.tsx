import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, Lock } from 'lucide-react';
import { Button, Card, Input } from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { AuthLayout } from '@/src/layouts/AuthLayout';
import { isValidEmail } from '@/src/utils/validators';

export function LoginPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { loginWithEmail, isAuthenticating, authError, clearAuthError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [showSetupHelp, setShowSetupHelp] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearAuthError();

    let hasError = false;
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid company email address.');
      hasError = true;
    } else {
      setEmailError(undefined);
    }

    if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      hasError = true;
    } else {
      setPasswordError(undefined);
    }

    if (hasError) {
      return;
    }

    try {
      const profile = await loginWithEmail(email, password, rememberSession);
      showToast({
        variant: 'success',
        title: `Welcome back, ${profile.name}`,
        description: `Signed in as ${profile.employeeId} (${profile.role}).`,
      });
      navigate(
        profile.role === 'admin' ? ROUTES.adminDashboard : ROUTES.employeeDashboard,
        { replace: true },
      );
    } catch {
      // authError state displays the user-friendly failure message inline.
    }
  };

  return (
    <AuthLayout>
      <Card padding="lg">
        <div className="mb-5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Sign in to workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Internal portal for Digital Brahmans team members. Public sign-up is disabled.
          </p>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            placeholder="name@digitalbrahmans.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (emailError) setEmailError(undefined);
              if (authError) clearAuthError();
            }}
            error={emailError}
            disabled={isAuthenticating}
            required
          />

          <div className="w-full">
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (passwordError) setPasswordError(undefined);
                  if (authError) clearAuthError();
                }}
                disabled={isAuthenticating}
                aria-invalid={passwordError ? 'true' : undefined}
                aria-describedby={passwordError ? 'login-password-error' : undefined}
                aria-required="true"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-11 pl-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isAuthenticating}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-500 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
            {passwordError ? (
              <p id="login-password-error" role="alert" className="mt-1 text-xs text-red-600">
                {passwordError}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(event) => setRememberSession(event.target.checked)}
                disabled={isAuthenticating}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              />
              <span>Remember authenticated session</span>
            </label>
          </div>

          {authError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {authError}
            </div>
          ) : null}

          <Button
            type="submit"
            isLoading={isAuthenticating}
            className="w-full"
            leftIcon={<Lock className="h-4 w-4" />}
          >
            {isAuthenticating ? 'Signing In...' : 'Sign In'}
          </Button>
        </form>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <button
            type="button"
            aria-expanded={showSetupHelp}
            aria-controls="admin-bootstrap-help"
            onClick={() => setShowSetupHelp((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md py-1 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Info className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Initial Admin provisioning steps</span>
          </button>

          {showSetupHelp ? (
            <div
              id="admin-bootstrap-help"
              className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1.5"
            >
              <p className="font-medium text-slate-800">
                Trusted Admin Bootstrap (No Public Signup)
              </p>
              <ol className="list-decimal space-y-1 pl-4">
                <li>
                  Enable <strong>Email/Password</strong> sign-in in Firebase Console under
                  Authentication &gt; Sign-in method.
                </li>
                <li>
                  Create the initial verified Admin user in Firebase Console Authentication using
                  the workspace owner email.
                </li>
                <li>
                  Sign in here with those credentials; Firestore idempotently provisions the{' '}
                  <code className="font-mono">DB001</code> admin profile on first verified login.
                </li>
              </ol>
            </div>
          ) : null}
        </div>
      </Card>
    </AuthLayout>
  );
}
