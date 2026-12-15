import { useEffect, useState } from 'react';
import { formatISTFullDate, formatISTHeaderClock, getISTDateKey } from '@/src/utils/timezone';

export interface IstClockState {
  dateKey: string;
  fullDate: string;
  headerClock: string;
}

function readClockState(): IstClockState {
  const now = new Date();
  return {
    dateKey: getISTDateKey(now),
    fullDate: formatISTFullDate(now),
    headerClock: formatISTHeaderClock(now),
  };
}

export function useIstClock(): IstClockState {
  const [clock, setClock] = useState<IstClockState>(() => readClockState());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setClock(readClockState());
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  return clock;
}
