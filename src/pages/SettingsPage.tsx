import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { Button, Card, CardHeader, StatusBadge } from '@/src/components/ui';
import { COMPANY_TIMEZONE } from '@/src/constants/app';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { getFirebaseClientStatus } from '@/src/firebase';
import {
  fetchAdminBackendStatus,
  fetchServerAuthSession,
  fetchServerHealth,
  type AdminStatusResponse,
  type ServerAuthSessionResponse,
} from '@/src/services/apiClient';
import type { HealthCheckResponse } from '@/src/types';

export function SettingsPage() {
  const { showToast } = useToast();
  const { role, getIdToken } = useAuth();
  const firebaseStatus = getFirebaseClientStatus();

  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [serverSession, setServerSession] = useState<ServerAuthSessionResponse | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [checking, setChecking] = useState<boolean>(false);

  const checkDiagnostics = useCallback(
    async (notify = false) => {
      setChecking(true);
      setHealthError(null);
      try {
        const result = await fetchServerHealth();
        setHealth(result);

        const token = await getIdToken();
        if (token) {
          const sessionResult = await fetchServerAuthSession(token);
          setServerSession(sessionResult);

          if (role === 'admin') {
            try {
              const adminResult = await fetchAdminBackendStatus(token);
              setAdminStatus(adminResult);
            } catch {
              setAdminStatus(null);
            }
          }
        }

        if (notify) {
          showToast({
            variant: 'success',
            title: 'Server & Auth Verified',
            description: `API responded OK for timezone ${result.timezone}.`,
          });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to reach /api/health';
        setHealthError(message);
        if (notify) {
          showToast({
            variant: 'error',
            title: 'Health Check Failed',
            description: message,
          });
        }
      } finally {
        setChecking(false);
      }
    },
    [getIdToken, role, showToast],
  );

  useEffect(() => {
    void checkDiagnostics(false);
  }, [checkDiagnostics]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Workspace environment configuration, Firebase connectivity, and verified auth status."
        actions={
          <Button
            variant="secondary"
            isLoading={checking}
            onClick={() => void checkDiagnostics(true)}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Test API &amp; Auth
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Backend Server & Token Verification"
            description="Live status from /api/health and /api/auth/session."
            action={
              health && serverSession ? (
                <StatusBadge tone="active" label="Verified" />
              ) : healthError ? (
                <StatusBadge tone="inactive" label="Unreachable" />
              ) : (
                <StatusBadge tone="not_checked_in" label="Checking" />
              )
            }
          />
          <dl className="mt-4 divide-y divide-slate-200 text-sm">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-600">Standard Timezone</dt>
              <dd className="min-w-0 break-all text-right font-mono text-xs font-medium text-slate-900">
                {health?.timezone ?? COMPANY_TIMEZONE}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-600">Server IST Date Key</dt>
              <dd className="min-w-0 break-all text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                {health?.dateKeyIST ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-600">Verified Token Email</dt>
              <dd className="min-w-0 break-all text-right font-mono text-xs text-slate-700">
                {serverSession?.user.email ?? '—'}
              </dd>
            </div>
            {adminStatus ? (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-slate-600">Admin API Gate</dt>
                <dd>
                  <StatusBadge tone="active" label="Authorized" />
                </dd>
              </div>
            ) : null}
          </dl>
          {healthError ? (
            <p role="alert" className="mt-3 text-xs text-red-600">
              {healthError}
            </p>
          ) : null}
        </Card>

        <Card>
          <CardHeader
            title="Firebase Project Connection"
            description="Client SDK initialization and Firestore connection status."
            action={
              firebaseStatus.configured ? (
                <StatusBadge tone="active" label="Connected" />
              ) : (
                <StatusBadge tone="maintenance" label="Not Configured" />
              )
            }
          />
          <dl className="mt-4 divide-y divide-slate-200 text-sm">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-600">Project ID</dt>
              <dd className="min-w-0 break-all text-right font-mono text-xs text-slate-700">
                {firebaseStatus.projectId ?? 'Not set'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-600">Firestore Database ID</dt>
              <dd className="min-w-0 break-all text-right font-mono text-xs text-slate-700">
                {firebaseStatus.databaseId}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-600">Firestore Reachable</dt>
              <dd className="text-right font-medium text-slate-900">
                {firebaseStatus.connectionOk === true
                  ? 'Yes'
                  : firebaseStatus.connectionOk === false
                    ? 'Offline'
                    : 'Pending'}
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
