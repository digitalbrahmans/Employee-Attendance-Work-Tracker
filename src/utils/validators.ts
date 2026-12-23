import { EMPLOYEE_ID_REGEX, VALIDATION_LIMITS } from '@/src/constants/app';
import type { WebsiteStatus } from '@/src/types';

const FIREBASE_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidFirebaseUid(value: string): boolean {
  return FIREBASE_UID_REGEX.test(value.trim());
}

export function isValidDateKey(value: string): boolean {
  const trimmed = value.trim();
  if (!DATE_KEY_REGEX.test(trimmed)) {
    return false;
  }
  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function isValidEmployeeId(value: string): boolean {
  return EMPLOYEE_ID_REGEX.test(value.trim());
}

export function isValidEmployeeName(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= VALIDATION_LIMITS.employeeNameMin &&
    trimmed.length <= VALIDATION_LIMITS.employeeNameMax
  );
}

export function isValidDesignation(value: string): boolean {
  return value.trim().length <= VALIDATION_LIMITS.designationMax;
}

export function isValidPhoneNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  return trimmed.length <= VALIDATION_LIMITS.phoneMax && /^[+\d\s().-]{6,30}$/.test(trimmed);
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 5 && trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  if (trimmed.length > VALIDATION_LIMITS.websiteUrlMax || /\s/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

const PUBLIC_HTTPS_URL_REGEX =
  /^https:\/\/([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+([a-zA-Z]{2,63}|[xX][nN]--[a-zA-Z0-9]{2,59})(:[1-9][0-9]{0,4})?([/?#][^\s]*)?$/;

export function isValidPhotoUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  if (trimmed.length > VALIDATION_LIMITS.photoUrlMax || /\s/.test(trimmed)) {
    return false;
  }
  if (!PUBLIC_HTTPS_URL_REGEX.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidWebsiteName(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= VALIDATION_LIMITS.websiteNameMin &&
    trimmed.length <= VALIDATION_LIMITS.websiteNameMax
  );
}

export function isValidClientName(value: string): boolean {
  return value.trim().length <= VALIDATION_LIMITS.clientNameMax;
}

export function isValidWebsiteStatus(value: string): value is WebsiteStatus {
  return value === 'active' || value === 'maintenance' || value === 'archived';
}

export function isValidWorkDescription(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= VALIDATION_LIMITS.workDescriptionMin &&
    trimmed.length <= VALIDATION_LIMITS.workDescriptionMax
  );
}
