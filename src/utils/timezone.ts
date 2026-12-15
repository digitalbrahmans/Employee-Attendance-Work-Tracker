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

/**
 * Formats integer seconds into HH:MM:SS.
 */
export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');
}
