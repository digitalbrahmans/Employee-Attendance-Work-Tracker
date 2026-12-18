import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import {
  fetchAdminWorkSessions,
  stopWorkSession,
  subscribeToAllActiveWorkSessions,
  WorkSessionServiceError,
} from '@/src/services/workSessionService';
import type { WorkSession } from '@/src/types';

export interface UseAdminWorkMonitorResult {
  activeSessions: WorkSession[];
  activeLoading: boolean;
  activeError: string | null;
  recentSessions: WorkSession[];
  historyLoading: boolean;
  historyError: string | null;
  stoppingSessionIds: ReadonlySet<string>;
  stopSessionAsAdmin: (sessionId: string) => Promise<WorkSession | null>;
  refreshHistory: () => Promise<void>;
  retryActive: () => void;
}

export function useAdminWorkMonitor(): UseAdminWorkMonitorResult {
  const { authReady, firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [activeSessions, setActiveSessions] = useState<WorkSession[]>([]);
  const [activeLoading, setActiveLoading] = useState<boolean>(true);
  const [activeError, setActiveError] = useState<string | null>(null);

  const [recentSessions, setRecentSessions] = useState<WorkSession[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [stoppingIds, setStoppingIds] = useState<Set<string>>(() => new Set());
  const [retryNonce, setRetryNonce] = useState<number>(0);

  const isActiveAdmin = Boolean(
    authReady && firebaseUser?.uid && profile?.status === 'active' && profile.role === 'admin',
  );

  const retryActive = useCallback(() => {
    setRetryNonce((prev) => prev + 1);
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!isActiveAdmin) {
      setRecentSessions([]);
      setHistoryLoading(false);
      setHistoryError(null);
      return;
    }

    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const list = await fetchAdminWorkSessions(250);
      setRecentSessions(list);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : 'Unable to load historical work sessions.',
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [isActiveAdmin]);

  useEffect(() => {
    if (!authReady) {
      setActiveLoading(true);
      return;
    }

    if (!isActiveAdmin) {
      setActiveSessions([]);
      setActiveLoading(false);
      setActiveError(null);
      return;
    }

    setActiveLoading(true);
    setActiveError(null);

    const unsubscribe = subscribeToAllActiveWorkSessions(
      (sessions) => {
        setActiveSessions(sessions);
        setActiveLoading(false);
        setActiveError(null);
      },
      (err) => {
        setActiveError(err.message || 'Unable to load active work sessions.');
        setActiveLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, isActiveAdmin, retryNonce]);

  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory, activeSessions.length]);

  const stopSessionAsAdmin = useCallback(
    async (sessionId: string): Promise<WorkSession | null> => {
      if (!profile || profile.role !== 'admin' || profile.status !== 'active') {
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
          title: `Stopped session on "${stopped.websiteName}"`,
          description: `${stopped.employeeName} (${stopped.employeeId}) session marked completed.`,
        });
        await refreshHistory();
        return stopped;
      } catch (err) {
        const message =
          err instanceof WorkSessionServiceError
            ? err.message
            : 'Unable to stop the selected active session.';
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
    [profile, refreshHistory, showToast],
  );

  return {
    activeSessions,
    activeLoading,
    activeError,
    recentSessions,
    historyLoading,
    historyError,
    stoppingSessionIds: stoppingIds,
    stopSessionAsAdmin,
    refreshHistory,
    retryActive,
  };
}
