import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Clock, Play } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { CheckInCard } from '@/src/components/domain/attendance/CheckInCard';
import { StartWorkSessionModal } from '@/src/components/domain/sessions/StartWorkSessionModal';
import { WorkSessionCard } from '@/src/components/domain/sessions/WorkSessionCard';
import {
  Button,
  Card,
  CardHeader,
  EmployeeIdChip,
  EmptyState,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLiveWorkTicker } from '@/src/hooks/useLiveWorkTicker';
import { useMyWorkSessions } from '@/src/hooks/useMyWorkSessions';
import { useWebsites } from '@/src/hooks/useWebsites';

export function EmployeeDashboardPage() {
  const { profile } = useAuth();
  const { websitesById } = useWebsites({ includeArchived: true });
  const {
    activeSessions,
    activeWebsiteIds,
    loading,
    error,
    stoppingSessionIds,
    checkConflicts,
    startSession,
    stopSession,
    retry,
  } = useMyWorkSessions();

  const [startModalOpen, setStartModalOpen] = useState(false);
  const nowMs = useLiveWorkTicker(activeSessions.length > 0);
  const canTrackWork = Boolean(profile && profile.status === 'active');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Dashboard"
        description="Daily check-in and independent multi-website work tracking in Asia/Kolkata (IST)."
        actions={
          <>
            <Button
              variant="primary"
              disabled={!canTrackWork}
              onClick={() => setStartModalOpen(true)}
              leftIcon={<Play className="h-4 w-4" />}
            >
              Start Work Session
            </Button>
            <Link to={ROUTES.workHistory}>
              <Button variant="secondary">My Work History</Button>
            </Link>
            <Link to={ROUTES.attendance}>
              <Button variant="secondary">My Attendance</Button>
            </Link>
          </>
        }
      />

      <CheckInCard />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Active Work Sessions"
            description="Run concurrent sessions across different client websites and stop each independently."
            action={
              <div className="flex items-center gap-2">
                <StatusBadge
                  tone={activeSessions.length > 0 ? 'working' : 'not_checked_in'}
                  label={`${activeSessions.length} Active`}
                />
                {activeSessions.length > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!canTrackWork}
                    onClick={() => setStartModalOpen(true)}
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                  >
                    New Session
                  </Button>
                ) : null}
              </div>
            }
          />

          <div className="mt-5">
            {error ? (
              <EmptyState
                icon={<AlertCircle className="h-5 w-5 text-red-600" strokeWidth={1.75} />}
                title="Unable to load active work sessions"
                description={error}
                action={
                  <Button variant="secondary" onClick={retry}>
                    Retry
                  </Button>
                }
              />
            ) : loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Skeleton className="h-44 w-full rounded-xl" />
                <Skeleton className="h-44 w-full rounded-xl" />
              </div>
            ) : activeSessions.length === 0 ? (
              <EmptyState
                icon={<Clock className="h-5 w-5" strokeWidth={1.75} />}
                title="No active work sessions"
                description="Select an active or maintenance client website and describe your task to begin live tracking."
                action={
                  <Button
                    variant="primary"
                    disabled={!canTrackWork}
                    onClick={() => setStartModalOpen(true)}
                    leftIcon={<Play className="h-4 w-4" />}
                  >
                    Start Work Session
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {activeSessions.map((session) => (
                  <WorkSessionCard
                    key={session.id}
                    session={session}
                    nowMs={nowMs}
                    websitesById={websitesById}
                    stopping={stoppingSessionIds.has(session.id)}
                    onStop={(sessionId) => void stopSession(sessionId)}
                  />
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Authenticated Profile"
            description="Verified account details from Cloud Firestore."
          />
          <dl className="mt-4 divide-y divide-slate-200 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Employee ID</dt>
              <dd>
                <EmployeeIdChip employeeId={profile?.employeeId ?? '—'} />
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Role</dt>
              <dd className="font-medium capitalize text-slate-900">{profile?.role ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Designation</dt>
              <dd className="font-medium text-slate-900">
                {profile?.designation?.trim() ? profile.designation : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Account Status</dt>
              <dd>
                <StatusBadge
                  tone={profile?.status === 'active' ? 'active' : 'inactive'}
                  label={profile?.status === 'active' ? 'Active' : 'Inactive'}
                />
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <StartWorkSessionModal
        open={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        activeWebsiteIds={activeWebsiteIds}
        checkConflicts={checkConflicts}
        onStartSession={startSession}
      />
    </div>
  );
}
