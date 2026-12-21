import { COMPANY_TIMEZONE } from '@/src/constants/app';
import type { TimestampLike } from '@/src/types';

export function toDate(value: TimestampLike | Date | string | number | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value.toDate === 'function') {
    return value.toDate();
  }
  if (typeof value.seconds === 'number') {
    return new Date(value.seconds * 1000);
  }
  return null;
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata regardless of local browser timezone.
 */
export function getISTDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: COMPANY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Shifts a YYYY-MM-DD IST dateKey by deltaDays using calendar-safe UTC math.
 */
export function shiftISTDateKey(dateKey: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) {
    return getISTDateKey();
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = String(utc.getUTCFullYear()).padStart(4, '0');
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns YYYY-MM-01 for the month containing the given IST dateKey.
 */
export function getISTMonthStartDateKey(dateKey: string = getISTDateKey()): string {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(dateKey.trim());
  if (!match) {
    return `${getISTDateKey().slice(0, 7)}-01`;
  }
  return `${match[1]}-${match[2]}-01`;
}

/**
 * Enumerates inclusive YYYY-MM-DD keys between fromDateKey and toDateKey up to maxDays.
 */
export function enumerateISTDateKeys(
  fromDateKey: string,
  toDateKey: string,
  maxDays = 31,
): string[] {
  if (!fromDateKey || !toDateKey || fromDateKey > toDateKey) {
    return [];
  }
  const result: string[] = [];
  let cursor = fromDateKey;
  while (cursor <= toDateKey && result.length < maxDays) {
    result.push(cursor);
    cursor = shiftISTDateKey(cursor, 1);
  }
  return result;
}

/**
 * Formats a readable IST date header (e.g. "Tuesday, 15 Dec 2026").
 */
export function formatISTFullDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: COMPANY_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats a compact IST header date + time string (e.g. "Tue, 15 Dec · 03:45 PM IST").
 */
export function formatISTHeaderClock(date: Date = new Date()): string {
  const datePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: COMPANY_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('en-US', {
    timeZone: COMPANY_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);

  return `${datePart} · ${timePart} IST`;
}

/**
 * Formats a time in Asia/Kolkata (e.g. "09:34 AM IST").
 */
export function formatISTTime(value: TimestampLike | Date | string | null | undefined): string {
  const date = toDate(value);
  if (!date) {
    return '—';
  }
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: COMPANY_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${time} IST`;
}

/**
 * Formats a calendar date in Asia/Kolkata (e.g. "15 Dec 2026").
 */
export function formatISTDate(value: TimestampLike | Date | string | null | undefined): string {
  const date = toDate(value);
  if (!date) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: COMPANY_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats a date and time in Asia/Kolkata (e.g. "15 Dec 2026 · 09:34 AM IST").
 */
export function formatISTDateTime(value: TimestampLike | Date | string | null | undefined): string {
  const date = toDate(value);
  if (!date) {
    return '—';
  }
  return `${formatISTDate(date)} · ${formatISTTime(date)}`;
}

