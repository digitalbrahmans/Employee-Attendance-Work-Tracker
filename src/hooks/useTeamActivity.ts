import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useIstClock } from '@/src/hooks/useIstClock';
import { useWebsites } from '@/src/hooks/useWebsites';
import { parseEmployeeIdNumber } from '@/src/services/employeeService';
import {
  reconcileTeamPresenceForAdmin,
  subscribeToActiveTeamPresence,
} from '@/src/services/teamPresenceService';
import { resolveWebsiteDisplayName } from '@/src/services/websiteService';
import { subscribeToAllActiveWorkSessions } from '@/src/services/workSessionService';
import type {
  AvailabilityStatus,
  TeamPresence,
  TimestampLike,
  WorkSession,
} from '@/src/types';

export interface ActiveTeamSessionItem {
  id: string;
  websiteId: string;
  websiteName: string;
  description: string;
}

export interface TeamActivityMember {
  uid: string;
  employeeId: string;
  name: string;
  designation: string;
  photoURL?: string;
  checkedInToday: boolean;
  checkedInAt: TimestampLike | Date | string | null;
  availability: AvailabilityStatus;
  activeSessions: ActiveTeamSessionItem[];
}

export interface TeamActivityStats {
  totalTeam: number;
  checkedIn: number;
  working: number;
  available: number;
  notCheckedIn: number;
}

export interface UseTeamActivityOptions {
  externalActiveSessions?: WorkSession[];
  externalActiveLoading?: boolean;
  externalActiveError?: string | null;
  skipWebsites?: boolean;
}

export interface UseTeamActivityResult {
  dateKey: string;
  members: TeamActivityMember[];
  stats: TeamActivityStats;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

const AVAILABILITY_SORT_ORDER: Record<AvailabilityStatus, number> = {
  working: 0,
  available: 1,
  not_checked_in: 2,
};

export function useTeamActivity(options: UseTeamActivityOptions = {}): UseTeamActivityResult {
  const { authReady, firebaseUser, profile } = useAuth();
  const { dateKey } = useIstClock();

  const useExternalSessions = options.externalActiveSessions !== undefined;
  const skipWebsites = options.skipWebsites ?? false;

  const { websitesById } = useWebsites({
    includeArchived: !skipWebsites,
  });

  const [presenceList, setPresenceList] = useState<TeamPresence[]>([]);
  const [presenceLoading, setPresenceLoading] = useState<boolean>(true);
  const [presenceError, setPresenceError] = useState<string | null>(null);

  const [internalActiveSessions, setInternalActiveSessions] = useState<WorkSession[]>([]);
  const [internalSessionsLoading, setInternalSessionsLoading] = useState<boolean>(
    !useExternalSessions,
  );
  const [internalSessionsError, setInternalSessionsError] = useState<string | null>(null);

  const [retryNonce, setRetryNonce] = useState<number>(0);
  const reconciledKeyRef = useRef<string | null>(null);

  const canSubscribe = Boolean(authReady && firebaseUser?.uid && profile?.status === 'active');
  const isAdmin = Boolean(canSubscribe && profile?.role === 'admin');

  const retry = useCallback(() => {
    reconciledKeyRef.current = null;
    setRetryNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!authReady) {
      setPresenceLoading(true);
      return;
    }

    if (!canSubscribe) {
      setPresenceList([]);
      setPresenceLoading(false);
      setPresenceError(null);
      return;
    }

    setPresenceLoading(true);
    setPresenceError(null);

    const unsubscribe = subscribeToActiveTeamPresence(
      (list) => {
        setPresenceList(list);
        setPresenceLoading(false);
        setPresenceError(null);
      },
      (err) => {
        setPresenceError(err.message || 'Unable to load live team presence.');
        setPresenceLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, canSubscribe, retryNonce]);

  useEffect(() => {
    if (useExternalSessions) {
      return;
    }

    if (!authReady) {
      setInternalSessionsLoading(true);
      return;
    }

    if (!canSubscribe) {
      setInternalActiveSessions([]);
      setInternalSessionsLoading(false);
      setInternalSessionsError(null);
      return;
    }

    setInternalSessionsLoading(true);
    setInternalSessionsError(null);

    const unsubscribe = subscribeToAllActiveWorkSessions(
      (sessions) => {
        setInternalActiveSessions(sessions);
        setInternalSessionsLoading(false);
        setInternalSessionsError(null);
      },
      (err) => {
        setInternalSessionsError(err.message || 'Unable to load live active work sessions.');
        setInternalSessionsLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, canSubscribe, useExternalSessions, retryNonce]);

  useEffect(() => {
    if (!isAdmin || !profile?.uid) {
      reconciledKeyRef.current = null;
      return;
    }

    const reconcileKey = `${profile.uid}_${dateKey}_${retryNonce}`;
    if (reconciledKeyRef.current === reconcileKey) {
      return;
    }
    reconciledKeyRef.current = reconcileKey;

    void reconcileTeamPresenceForAdmin(dateKey).catch(() => {
      // Non-fatal; live snapshots remain authoritative for active listeners.
    });
  }, [isAdmin, profile?.uid, dateKey, retryNonce]);

  const activeSessions = useExternalSessions
    ? (options.externalActiveSessions ?? [])
    : internalActiveSessions;

  const sessionsLoading = useExternalSessions
    ? Boolean(options.externalActiveLoading)
    : internalSessionsLoading;

  const sessionsError = useExternalSessions
    ? (options.externalActiveError ?? null)
    : internalSessionsError;

  const members = useMemo<TeamActivityMember[]>(() => {
    const sessionsByUid = new Map<string, ActiveTeamSessionItem[]>();

    for (const session of activeSessions) {
      const resolvedName = skipWebsites
        ? session.websiteName
        : resolveWebsiteDisplayName({
            websiteId: session.websiteId,
            websiteName: session.websiteName,
            websitesById,
          });

      const list = sessionsByUid.get(session.uid) ?? [];
      list.push({
        id: session.id,
        websiteId: session.websiteId,
        websiteName: resolvedName,
        description: session.description,
      });
      sessionsByUid.set(session.uid, list);
    }

    const mapped = presenceList.map<TeamActivityMember>((presence) => {
      const memberSessions = sessionsByUid.get(presence.uid) ?? [];
      const checkedInToday =
        presence.todayDateKey === dateKey && presence.checkedInAt !== null;

      let availability: AvailabilityStatus = 'not_checked_in';
      if (memberSessions.length > 0) {
        availability = 'working';
      } else if (checkedInToday) {
        availability = 'available';
      }

      return {
        uid: presence.uid,
        employeeId: presence.employeeId,
        name: presence.name,
        designation: presence.designation,
        photoURL: presence.photoURL,
        checkedInToday,
        checkedInAt: checkedInToday ? presence.checkedInAt : null,
        availability,
        activeSessions: memberSessions,
      };
    });

    mapped.sort((a, b) => {
      const statusDiff =
        AVAILABILITY_SORT_ORDER[a.availability] - AVAILABILITY_SORT_ORDER[b.availability];
      if (statusDiff !== 0) {
        return statusDiff;
      }
      const idDiff = parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId);
      if (idDiff !== 0) {
        return idDiff;
      }
      return a.name.localeCompare(b.name);
    });

    return mapped;
  }, [presenceList, activeSessions, dateKey, skipWebsites, websitesById]);

  const stats = useMemo<TeamActivityStats>(() => {
    let checkedIn = 0;
    let working = 0;
    let available = 0;
    let notCheckedIn = 0;

    for (const member of members) {
      if (member.checkedInToday) {
        checkedIn += 1;
      }
      if (member.availability === 'working') {
        working += 1;
      } else if (member.availability === 'available') {
        available += 1;
      } else {
        notCheckedIn += 1;
      }
    }

    return {
      totalTeam: members.length,
      checkedIn,
      working,
      available,
      notCheckedIn,
    };
  }, [members]);

  return {
    dateKey,
    members,
    stats,
    loading: presenceLoading || sessionsLoading,
    error: presenceError || sessionsError,
    retry,
  };
}
