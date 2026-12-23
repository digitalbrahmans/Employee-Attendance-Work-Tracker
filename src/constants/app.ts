export const APP_NAME = 'Digital Brahmans';
export const APP_SUBTITLE = 'Attendance & Work Tracker';
export const COMPANY_TIMEZONE = 'Asia/Kolkata';

export const EMPLOYEE_ID_REGEX = /^DB\d{3,}$/;
export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const VALIDATION_LIMITS = {
  employeeNameMin: 2,
  employeeNameMax: 100,
  designationMax: 80,
  phoneMax: 30,
  websiteNameMin: 2,
  websiteNameMax: 120,
  websiteUrlMax: 500,
  photoUrlMax: 500,
  clientNameMax: 100,
  workDescriptionMin: 3,
  workDescriptionMax: 500,
} as const;

export const FIRESTORE_COLLECTIONS = {
  counters: 'counters',
  employeeIds: 'employeeIds',
  users: 'users',
  teamPresence: 'teamPresence',
  websites: 'websites',
  attendance: 'attendance',
  workSessions: 'workSessions',
  workSessionLocks: 'workSessionLocks',
  activityLogs: 'activityLogs',
  settings: 'settings',
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'website.digitalbrahmans@gmail.com';
