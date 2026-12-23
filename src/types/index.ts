export type UserRole = 'admin' | 'employee';
export type AccountStatus = 'active' | 'inactive';
export type WebsiteStatus = 'active' | 'maintenance' | 'archived';
export type WorkSessionStatus = 'active' | 'completed';
export type AvailabilityStatus = 'working' | 'available' | 'not_checked_in';

export interface TimestampLike {
  seconds: number;
  nanoseconds: number;
  toDate?: () => Date;
  toMillis?: () => number;
}

export interface UserProfile {
  uid: string;
  employeeId: string;
  name: string;
  email: string;
  phoneNumber?: string;
  photoURL?: string;
  role: UserRole;
  designation: string;
  status: AccountStatus;
  createdAt?: TimestampLike | Date | string | null;
  updatedAt?: TimestampLike | Date | string | null;
  createdBy?: string;
}

export interface TeamPresence {
  uid: string;
  employeeId: string;
  name: string;
  designation: string;
  photoURL?: string;
  status: AccountStatus;
  todayDateKey: string;
  checkedInAt: TimestampLike | Date | string | null;
  updatedAt?: TimestampLike | Date | string | null;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: TimestampLike | Date | string | null;
}

export interface Website {
  id: string;
  name: string;
  url: string;
  clientName: string;
  status: WebsiteStatus;
  createdAt?: TimestampLike | Date | string | null;
  updatedAt?: TimestampLike | Date | string | null;
  createdBy?: string;
}

export interface AttendanceRecord {
  id: string;
  uid: string;
  employeeId: string;
  employeeName: string;
  dateKey: string;
  checkedInAt: TimestampLike | Date | string;
  timezone: 'Asia/Kolkata';
}

export interface WorkSession {
  id: string;
  uid: string;
  employeeId: string;
  employeeName: string;
  websiteId: string;
  websiteName: string;
  description: string;
  status: WorkSessionStatus;
  dateKey: string;
  startedAt: TimestampLike | Date | string;
  endedAt: TimestampLike | Date | string | null;
  durationSeconds: number;
  createdAt?: TimestampLike | Date | string | null;
  updatedAt?: TimestampLike | Date | string | null;
  expiresAt?: TimestampLike | Date | string | null;
}

export interface WorkSessionLock {
  id: string;
  uid: string;
  websiteId: string;
  sessionId: string;
  active: boolean;
  updatedAt?: TimestampLike | Date | string | null;
  expiresAt?: TimestampLike | Date | string | null;
}

export interface ConflictMatch {
  sessionId: string;
  uid: string;
  employeeId: string;
  employeeName: string;
  websiteId: string;
  websiteName: string;
  description: string;
  startedAt: TimestampLike | Date | string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export interface HealthCheckResponse {
  status: 'ok';
  service: string;
  timezone: string;
  dateKeyIST: string;
  firebaseProjectId?: string | null;
  firebaseDatabaseId?: string;
  timestamp: string;
}
