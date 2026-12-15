import {
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { COMPANY_TIMEZONE, FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { handleFirestoreError, OperationType } from '@/src/firebase';
import { firebaseService, requireFirestoreDb } from '@/src/services/firebaseService';
import type { AttendanceRecord, UserProfile } from '@/src/types';
import { formatISTTime, getISTDateKey, toDate } from '@/src/utils/timezone';
import {
  isValidDateKey,
  isValidEmployeeId,
  isValidEmployeeName,
  isValidFirebaseUid,
} from '@/src/utils/validators';

export class AttendanceServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'AttendanceServiceError';
    this.code = code;
  }
}

function isPermissionDeniedError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions');
}

function mapAttendanceError(error: unknown, fallbackMessage: string): never {
  if (error instanceof AttendanceServiceError) {
    throw error;
  }
  if (isPermissionDeniedError(error)) {
    throw new AttendanceServiceError(
      'PERMISSION_DENIED',
      'Attendance action was rejected by Firestore Security Rules. Verify your account is active and email-verified.',
    );
  }
  throw new AttendanceServiceError('OPERATION_FAILED', fallbackMessage);
}

export async function getUserAttendanceForDate(
  uid: string,
  dateKey: string,
): Promise<AttendanceRecord | null> {
  if (!isValidFirebaseUid(uid) || !isValidDateKey(dateKey)) {
    return null;
  }

  const attendanceQuery = query(
    firebaseService.attendanceCollection(),
    where('uid', '==', uid),
    where('dateKey', '==', dateKey),
    limit(1),
  );

  try {
    const snapshot = await getDocs(attendanceQuery);
    if (snapshot.empty) {
      return null;
    }
    return snapshot.docs[0].data();
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.attendance);
    } catch (wrapped) {
      mapAttendanceError(wrapped, 'Unable to verify today’s attendance record.');
    }
  }
}

/**
 * Records a single daily check-in for the authenticated active user in Asia/Kolkata (IST).
 * Matches published firestore.rules:
 * - Document ID: {uid}_{YYYY-MM-DD}
 * - Exact whitelisted fields: id, uid, employeeId, employeeName, dateKey, checkedInAt, timezone
 * - checkedInAt uses serverTimestamp() (== request.time)
 */
export async function checkInToday(actor: UserProfile): Promise<AttendanceRecord> {
  if (actor.status !== 'active') {
    throw new AttendanceServiceError(
      'INACTIVE_ACCOUNT',
      'Your account is inactive and cannot record attendance. Contact your Digital Brahmans Admin.',
    );
  }
  if (!isValidFirebaseUid(actor.uid)) {
    throw new AttendanceServiceError('INVALID_PROFILE', 'Authenticated user UID is invalid.');
  }
  if (!isValidEmployeeId(actor.employeeId)) {
    throw new AttendanceServiceError(
      'INVALID_PROFILE',
      'Your profile does not have a valid DB-prefixed Employee ID.',
    );
  }
  if (!isValidEmployeeName(actor.name)) {
    throw new AttendanceServiceError(
      'INVALID_PROFILE',
      'Your profile name must be between 2 and 100 characters.',
    );
  }

  const dateKey = getISTDateKey();
  const attendanceId = `${actor.uid}_${dateKey}`;
  const db = requireFirestoreDb();
  const attendanceRef = doc(db, FIRESTORE_COLLECTIONS.attendance, attendanceId);

  const existingRecord = await getUserAttendanceForDate(actor.uid, dateKey);
  if (existingRecord) {
    throw new AttendanceServiceError(
      'ALREADY_CHECKED_IN',
      `You have already checked in today at ${formatISTTime(existingRecord.checkedInAt)}.`,
    );
  }

  const payload = {
    id: attendanceId,
    uid: actor.uid,
    employeeId: actor.employeeId.trim().toUpperCase(),
    employeeName: actor.name.trim(),
    dateKey,
    checkedInAt: serverTimestamp(),
    timezone: COMPANY_TIMEZONE,
  };

  try {
    if (actor.role === 'admin') {
      // Admin can safely run a transaction with get() to avoid overwriting via allow update on race.
      await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(attendanceRef);
        if (snap.exists()) {
          const existing = snap.data() as AttendanceRecord;
          throw new AttendanceServiceError(
            'ALREADY_CHECKED_IN',
            `You have already checked in today at ${formatISTTime(existing.checkedInAt)}.`,
          );
        }
        transaction.set(attendanceRef, payload);
      });
    } else {
      // Non-admin employees cannot get() a non-existent attendance doc under existing().uid rules,
      // so we invoke setDoc (create) directly after the query check above.
      await setDoc(attendanceRef, payload);
    }
  } catch (error) {
    if (error instanceof AttendanceServiceError) {
      throw error;
    }

    if (isPermissionDeniedError(error)) {
      // If a concurrent tab/click created the document milliseconds earlier, setDoc is evaluated as
      // an update and denied for non-admins. Re-check via query so we surface a clear duplicate message.
      try {
        const racedExisting = await getUserAttendanceForDate(actor.uid, dateKey);
        if (racedExisting) {
          throw new AttendanceServiceError(
            'ALREADY_CHECKED_IN',
            `You have already checked in today at ${formatISTTime(racedExisting.checkedInAt)}.`,
          );
        }
      } catch (recheckError) {
        if (recheckError instanceof AttendanceServiceError && recheckError.code === 'ALREADY_CHECKED_IN') {
          throw recheckError;
        }
      }
    }

    try {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.attendance}/${attendanceId}`,
      );
    } catch (wrapped) {
      mapAttendanceError(wrapped, 'Unable to record check-in right now. Please try again.');
    }
  }

  const saved = await getUserAttendanceForDate(actor.uid, dateKey);
  if (!saved) {
    throw new AttendanceServiceError(
      'READ_AFTER_WRITE_FAILED',
      'Check-in was saved, but the confirmation record could not be loaded.',
    );
  }
  return saved;
}

export function subscribeToTodayAttendance(
  uid: string,
  dateKey: string,
  onData: (record: AttendanceRecord | null) => void,
  onError: (error: Error) => void,
): () => void {
  const todayQuery = query(
    firebaseService.attendanceCollection(),
    where('uid', '==', uid),
    where('dateKey', '==', dateKey),
    limit(1),
  );

  return onSnapshot(
    todayQuery,
    (snapshot) => {
      onData(snapshot.empty ? null : snapshot.docs[0].data());
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.attendance);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to subscribe to today’s attendance status.'),
        );
      }
    },
  );
}

export async function fetchMyAttendanceHistory(
  uid: string,
  maxRecords = 365,
): Promise<AttendanceRecord[]> {
  if (!isValidFirebaseUid(uid)) {
    return [];
  }

  const historyQuery = query(
    firebaseService.attendanceCollection(),
    where('uid', '==', uid),
    limit(maxRecords),
  );

  try {
    const snapshot = await getDocs(historyQuery);
    return snapshot.docs
      .map((docSnap) => docSnap.data())
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.attendance);
    } catch (wrapped) {
      mapAttendanceError(wrapped, 'Unable to load your attendance history from Firestore.');
    }
  }
}

export function subscribeToAdminAttendanceByDate(
  dateKey: string,
  onData: (records: AttendanceRecord[]) => void,
  onError: (error: Error) => void,
): () => void {
  const dateQuery = query(
    firebaseService.attendanceCollection(),
    where('dateKey', '==', dateKey),
    limit(200),
  );

  return onSnapshot(
    dateQuery,
    (snapshot) => {
      const records = snapshot.docs
        .map((docSnap) => docSnap.data())
        .sort((a, b) => {
          const aMs = toDate(a.checkedInAt)?.getTime() ?? 0;
          const bMs = toDate(b.checkedInAt)?.getTime() ?? 0;
          return aMs - bMs;
        });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.attendance);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to load team attendance records for the selected date.'),
        );
      }
    },
  );
}

export async function fetchAdminAttendanceByRange(
  fromDateKey: string,
  toDateKey: string,
  maxRecords = 500,
): Promise<AttendanceRecord[]> {
  if (!isValidDateKey(fromDateKey) || !isValidDateKey(toDateKey)) {
    throw new AttendanceServiceError(
      'INVALID_DATE_RANGE',
      'Select valid start and end dates in YYYY-MM-DD format.',
    );
  }
  if (fromDateKey > toDateKey) {
    throw new AttendanceServiceError(
      'INVALID_DATE_RANGE',
      'Start date cannot be later than end date.',
    );
  }

  const rangeQuery = query(
    firebaseService.attendanceCollection(),
    where('dateKey', '>=', fromDateKey),
    where('dateKey', '<=', toDateKey),
    orderBy('dateKey', 'desc'),
    limit(maxRecords),
  );

  try {
    const snapshot = await getDocs(rangeQuery);
    return snapshot.docs
      .map((docSnap) => docSnap.data())
      .sort((a, b) => {
        const dateCmp = b.dateKey.localeCompare(a.dateKey);
        if (dateCmp !== 0) {
          return dateCmp;
        }
        const aMs = toDate(a.checkedInAt)?.getTime() ?? 0;
        const bMs = toDate(b.checkedInAt)?.getTime() ?? 0;
        return bMs - aMs;
      });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.attendance);
    } catch (wrapped) {
      mapAttendanceError(wrapped, 'Unable to load attendance logs for the selected date range.');
    }
  }
}
