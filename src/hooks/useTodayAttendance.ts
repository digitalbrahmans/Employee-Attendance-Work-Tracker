import { useTodayAttendanceContext, type TodayAttendanceContextValue } from '@/src/contexts/AttendanceContext';

export function useTodayAttendance(): TodayAttendanceContextValue {
  const ctx = useTodayAttendanceContext();
  if (!ctx) {
    throw new Error('useTodayAttendance must be used within TodayAttendanceProvider.');
  }
  return ctx;
}
