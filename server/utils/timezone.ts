export const COMPANY_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns the current or provided Date formatted as YYYY-MM-DD in Asia/Kolkata (IST).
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
 * Formats a Date into an Asia/Kolkata time string (e.g. "09:34 AM IST").
 */
export function formatISTTime(date: Date): string {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: COMPANY_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${formatted} IST`;
}

/**
 * Formats elapsed seconds into HH:MM:SS.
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
