import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import {
  checkWebsiteWorkConflicts,
  startWorkSession,
  stopWorkSession,
  subscribeToMyActiveSessions,
  WorkSessionServiceError,
  type ConflictCheckResult,
  type StartWorkSessionInput,
} from '@/src/services/workSessionService';
import type { WorkSession } from '@/src/types';

export interface UseMyWorkSessionsResult {
  activeSessions: WorkSession[];
  activeWebsiteIds: ReadonlySet<string>;
  loading: boolean;
  error: string | null;
  stoppingSessionIds: ReadonlySet<string>;
  checkConflicts: (websiteId: string) => Promise<ConflictCheckResult>;
  startSession: (input: StartWorkSessionInput) => Promise<WorkSession>;
  stopSession: (sessionId: string) => Promise<WorkSession | null>;
  retry: () => void;
}

export function useMyWorkSessions(): UseMyWorkSessionsResult {
  const { authReady, firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [activeSessions, setActiveSessions] = useState<WorkSession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [stoppingIds, setStoppingIds] = useState<Set<string>>(() => new Set());
  const [retryNonce, setRetryNonce] = useState<number>(0);

  const uid = profile?.uid ?? null;
  const canSubscribe = Boolean(authReady && firebaseUser?.uid && uid && profile?.status === 'active');

  const retry = useCallback(() => {
    setRetryNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!authReady) {
      setLoading(true);
      return;
    }

    if (!canSubscribe || !uid) {
      setActiveSessions([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToMyActiveSessions(
      uid,
      (sessions) => {
        setActiveSessions(sessions);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message || 'Unable to load your active work sessions.');
        setLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, canSubscribe, uid, retryNonce]);

  const activeWebsiteIds = useMemo(() => {
    const ids = new Set<string>();
    for (const session of activeSessions) {
      ids.add(session.websiteId);
    }
    return ids;
  }, [activeSessions]);

  const checkConflicts = useCallback(
    async (websiteId: string): Promise<ConflictCheckResult> => {
      if (!uid) {
        return {
          hasOwnActiveSession: false,
          ownSession: null,
          otherConflicts: [],
        };
      }
      return checkWebsiteWorkConflicts(websiteId, uid);
    },
    [uid],
  );

  const startSession = useCallback(
    async (input: StartWorkSessionInput): Promise<WorkSession> => {
      if (!profile || profile.status !== 'active') {
        throw new WorkSessionServiceError(
          'INACTIVE_ACCOUNT',
          'Active user session is required to start work tracking.',
        );
      }
      const created = await startWorkSession(input, profile);
      showToast({
        variant: 'success',
        title: `Started session on "${created.websiteName}"`,
        description: 'Task session is active and tracked independently of daily attendance.',
      });
      return created;
    },
    [profile, showToast],
  );

  const stopSession = useCallback(
    async (sessionId: string): Promise<WorkSession | null> => {
      if (!profile || profile.status !== 'active') {
        return null;
      }

      setStoppingIds((prev) => {
        const next = new Set(prev);
        next.add(sessionId);
        return next;
      });

      try {
        const stopped = await stopWorkSession(sessionId, profile);
        showToast({
          variant: 'info',
          title: `Stopped "${stopped.websiteName}"`,
          description: 'Session saved to your work history.',
        });
        return stopped;
      } catch (err) {
        const message =
          err instanceof WorkSessionServiceError
            ? err.message
            : 'Unable to stop work session right now.';
        showToast({
          variant: 'error',
          title: 'Could not stop session',
          description: message,
        });
        return null;
      } finally {
        setStoppingIds((prev) => {
          const next = new Set(prev);
          next.delete(sessionId);
          return next;
        });
      }
    },
    [profile, showToast],
  );

  return {
    activeSessions,
    activeWebsiteIds,
    loading,
    error,
    stoppingSessionIds: stoppingIds,
    checkConflicts,
    startSession,
    stopSession,
    retry,
  };
}
