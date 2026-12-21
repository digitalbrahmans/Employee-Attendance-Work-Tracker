import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useIstClock } from '@/src/hooks/useIstClock';
import {
  AttendanceServiceError,
  checkInToday,
  subscribeToTodayAttendance,
} from '@/src/services/attendanceService';
import { syncOwnTeamPresence } from '@/src/services/teamPresenceService';
import type { AttendanceRecord } from '@/src/types';
import { formatISTTime } from '@/src/utils/timezone';

export interface TodayAttendanceContextValue {
  dateKey: string;
  todayRecord: AttendanceRecord | null;
  loading: boolean;
  checkingIn: boolean;
  error: string | null;
  checkIn: () => Promise<AttendanceRecord | null>;
}

const TodayAttendanceContext = createContext<TodayAttendanceContextValue | null>(null);

export function TodayAttendanceProvider({ children }: { children: ReactNode }) {
  const { authReady, profile } = useAuth();
  const { showToast } = useToast();
  const { dateKey } = useIstClock();

  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [checkingIn, setCheckingIn] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const lastPresenceSyncKeyRef = useRef<string | null>(null);

  const uid = profile?.uid ?? null;
  const isActive = profile?.status === 'active';

  useEffect(() => {
    if (!authReady || !uid || !isActive) {
      setTodayRecord(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToTodayAttendance(
      uid,
      dateKey,
      (record) => {
        setTodayRecord(record);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setLoading(false);
        setError(err.message || 'Unable to check today’s attendance status.');
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, uid, isActive, dateKey]);

  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active') {
      lastPresenceSyncKeyRef.current = null;
      return;
    }
    if (loading || error) {
      return;
    }

    const syncKey = `${profile.uid}_${dateKey}_${todayRecord ? todayRecord.id : 'none'}_${profile.employeeId}_${profile.name}_${profile.designation}`;
    if (lastPresenceSyncKeyRef.current === syncKey) {
      return;
    }
    lastPresenceSyncKeyRef.current = syncKey;

    void syncOwnTeamPresence(profile, dateKey, todayRecord);
  }, [authReady, profile, dateKey, todayRecord, loading, error]);

  const checkIn = useCallback(async (): Promise<AttendanceRecord | null> => {
    if (!profile || profile.status !== 'active') {
      const msg = 'Active employee profile is required to check in.';
      setError(msg);
      showToast({
        variant: 'error',
        title: 'Check-In blocked',
        description: msg,
      });
      return null;
    }

    setCheckingIn(true);
    setError(null);

    try {
      const created = await checkInToday(profile);
      setTodayRecord(created);
      showToast({
        variant: 'success',
        title: 'Checked in for today',
        description: `Recorded at ${formatISTTime(created.checkedInAt)} (${created.dateKey}).`,
      });
      return created;
    } catch (err) {
      const message =
        err instanceof AttendanceServiceError
          ? err.message
          : 'Unable to record check-in right now. Please try again.';
      const isDuplicate =
        err instanceof AttendanceServiceError && err.code === 'ALREADY_CHECKED_IN';

      if (!isDuplicate) {
        setError(message);
      }

      showToast({
        variant: isDuplicate ? 'info' : 'error',
        title: isDuplicate ? 'Already checked in' : 'Check-In failed',
        description: message,
      });
      return null;
    } finally {
      setCheckingIn(false);
    }
  }, [profile, showToast]);

  const value = useMemo<TodayAttendanceContextValue>(
    () => ({
      dateKey,
      todayRecord,
      loading,
      checkingIn,
      error,
      checkIn,
    }),
    [dateKey, todayRecord, loading, checkingIn, error, checkIn],
  );

  return (
    <TodayAttendanceContext.Provider value={value}>{children}</TodayAttendanceContext.Provider>
  );
}

export function useTodayAttendanceContext(): TodayAttendanceContextValue | null {
  return useContext(TodayAttendanceContext);
}
