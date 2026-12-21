import {
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { COMPANY_TIMEZONE, FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { getFirebaseAuth, handleFirestoreError, OperationType } from '@/src/firebase';
import type { ActorIdentity } from '@/src/services/employeeService';
import { firebaseService, requireFirestoreDb } from '@/src/services/firebaseService';
import type { AttendanceRecord, UserProfile } from '@/src/types';
import { formatISTTime, getISTDateKey, toDate } from '@/src/utils/timezone';
import {
  isValidDateKey,
  isValidEmail,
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

  const now = serverTimestamp();
  const normalizedEmployeeId = actor.employeeId.trim().toUpperCase();
  const trimmedName = actor.name.trim();
  const trimmedDesignation = (actor.designation ?? '').trim();

  const payload = {
    id: attendanceId,
    uid: actor.uid,
    employeeId: normalizedEmployeeId,
    employeeName: trimmedName,
    dateKey,
    checkedInAt: now,
    timezone: COMPANY_TIMEZONE,
  };

  const presenceRef = firebaseService.teamPresenceDoc(actor.uid);

  try {
    if (actor.role === 'admin') {
      // Admin can safely run a transaction with get() to avoid overwriting via allow update on race.
      await runTransaction(db, async (transaction) => {
        const [snap, presenceSnap] = await Promise.all([
          transaction.get(attendanceRef),
          transaction.get(presenceRef),
        ]);
        if (snap.exists()) {
          const existing = snap.data() as AttendanceRecord;
          throw new AttendanceServiceError(
            'ALREADY_CHECKED_IN',
            `You have already checked in today at ${formatISTTime(existing.checkedInAt)}.`,
          );
        }
        transaction.set(attendanceRef, payload);

        if (presenceSnap.exists()) {
          transaction.update(presenceRef, {
            todayDateKey: dateKey,
            checkedInAt: now,
            updatedAt: now,
          });
        } else {
          transaction.set(presenceRef, {
            uid: actor.uid,
            employeeId: normalizedEmployeeId,
            name: trimmedName,
            designation: trimmedDesignation,
            status: actor.status,
            todayDateKey: dateKey,
            checkedInAt: now,
            updatedAt: now,
          });
        }
      });
    } else {
      // Non-admin employees cannot get() a non-existent attendance doc under existing().uid rules,
      // so we read teamPresence (allowed by rules) and commit both attendance + teamPresence atomically.
      const presenceSnap = await getDoc(presenceRef);
      const batch = writeBatch(db);
      batch.set(attendanceRef, payload);

      if (presenceSnap.exists()) {
        batch.update(presenceRef, {
          todayDateKey: dateKey,
          checkedInAt: now,
          updatedAt: now,
        });
      } else {
        batch.set(presenceRef, {
          uid: actor.uid,
          employeeId: normalizedEmployeeId,
          name: trimmedName,
          designation: trimmedDesignation,
          status: 'active',
          todayDateKey: dateKey,
          checkedInAt: now,
          updatedAt: now,
        });
      }

      await batch.commit();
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

export const MAX_ATTENDANCE_DELETE_PREVIEW = 1000;
const ATTENDANCE_DELETE_BATCH_SIZE = 400;

export interface PreviewAttendanceDeletionInput {
  fromDateKey: string;
  toDateKey: string;
  employeeUids: string[] | 'all';
}

export interface AttendanceDeletionPreview {
  fromDateKey: string;
  toDateKey: string;
  employeeScope: 'all' | 'selected';
  selectedEmployeeUids: string[];
  records: AttendanceRecord[];
  truncated: boolean;
}

export interface DeleteAttendanceRecordsInput {
  fromDateKey: string;
  toDateKey: string;
  employeeScope: 'all' | 'selected';
  selectedEmployeeIdsSummary: string[];
  records: AttendanceRecord[];
}

export interface DeleteAttendanceRecordsResult {
  deletedCount: number;
  batchCount: number;
  auditLogId: string;
}

async function resolveVerifiedAdminActor(
  actor: ActorIdentity,
): Promise<{ uid: string; email: string }> {
  const uid = actor.uid.trim();
  if (!isValidFirebaseUid(uid)) {
    throw new AttendanceServiceError('UNAUTHORIZED', 'Valid Admin identity is required.');
  }

  const auth = getFirebaseAuth();
  const authUser = auth?.currentUser ?? null;

  if (authUser) {
    if (authUser.uid !== uid) {
      throw new AttendanceServiceError(
        'UNAUTHORIZED',
        'Authenticated Firebase session does not match the active Admin UID.',
      );
    }

    const tokenResult = await authUser.getIdTokenResult();
    const tokenEmail =
      typeof tokenResult.claims.email === 'string' ? tokenResult.claims.email : '';
    const resolvedEmail = tokenEmail || authUser.email || actor.email.trim();

    if (!isValidEmail(resolvedEmail)) {
      throw new AttendanceServiceError('UNAUTHORIZED', 'Valid Admin token email is required.');
    }

    return { uid, email: resolvedEmail };
  }

  const fallbackEmail = actor.email.trim();
  if (!isValidEmail(fallbackEmail)) {
    throw new AttendanceServiceError('UNAUTHORIZED', 'Valid Admin identity is required.');
  }
  return { uid, email: fallbackEmail };
}

function buildAttendanceDeleteLogId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `att_del_${Date.now()}_${rand}`.slice(0, 128);
}

function buildAttendanceAuditTargetId(fromDateKey: string, toDateKey: string): string {
  return `range_${fromDateKey}_${toDateKey}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export async function previewAttendanceForDeletion(
  input: PreviewAttendanceDeletionInput,
): Promise<AttendanceDeletionPreview> {
  const fromDateKey = input.fromDateKey.trim();
  const toDateKey = input.toDateKey.trim();

  if (!isValidDateKey(fromDateKey) || !isValidDateKey(toDateKey)) {
    throw new AttendanceServiceError(
      'INVALID_DATE_RANGE',
      'Select valid From and To dates in YYYY-MM-DD (IST) format.',
    );
  }
  if (fromDateKey > toDateKey) {
    throw new AttendanceServiceError(
      'INVALID_DATE_RANGE',
      'From Date cannot be later than To Date.',
    );
  }

  let employeeScope: 'all' | 'selected' = 'all';
  let selectedUids: string[] = [];
  let selectedUidSet: Set<string> | null = null;

  if (input.employeeUids !== 'all') {
    employeeScope = 'selected';
    selectedUids = Array.from(
      new Set(input.employeeUids.map((uid) => uid.trim()).filter((uid) => isValidFirebaseUid(uid))),
    );
    if (selectedUids.length === 0) {
      throw new AttendanceServiceError(
        'NO_EMPLOYEES_SELECTED',
        'Select at least one employee or choose All Employees.',
      );
    }
    selectedUidSet = new Set(selectedUids);
  }

  const previewQuery = query(
    firebaseService.attendanceCollection(),
    where('dateKey', '>=', fromDateKey),
    where('dateKey', '<=', toDateKey),
    orderBy('dateKey', 'desc'),
    limit(MAX_ATTENDANCE_DELETE_PREVIEW + 1),
  );

  try {
    const snapshot = await getDocs(previewQuery);
    const truncated = snapshot.docs.length > MAX_ATTENDANCE_DELETE_PREVIEW;
    const boundedDocs = snapshot.docs.slice(0, MAX_ATTENDANCE_DELETE_PREVIEW);

    const records = boundedDocs
      .map((docSnap) => docSnap.data())
      .filter((record) => (selectedUidSet ? selectedUidSet.has(record.uid) : true))
      .sort((a, b) => {
        const dateCmp = b.dateKey.localeCompare(a.dateKey);
        if (dateCmp !== 0) {
          return dateCmp;
        }
        return a.employeeId.localeCompare(b.employeeId);
      });

    return {
      fromDateKey,
      toDateKey,
      employeeScope,
      selectedEmployeeUids: selectedUids,
      records,
      truncated,
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.attendance);
    } catch (wrapped) {
      mapAttendanceError(wrapped, 'Unable to preview attendance records for deletion.');
    }
  }
}

export async function deleteAttendanceRecords(
  input: DeleteAttendanceRecordsInput,
  actor: ActorIdentity,
): Promise<DeleteAttendanceRecordsResult> {
  const verifiedActor = await resolveVerifiedAdminActor(actor);

  const uniqueRecordsMap = new Map<string, AttendanceRecord>();
  for (const record of input.records) {
    const docId = record.id.trim();
    if (!isValidFirebaseUid(docId)) {
      throw new AttendanceServiceError(
        'INVALID_RECORD_ID',
        `Invalid attendance document identifier encountered (${docId || 'empty'}).`,
      );
    }
    uniqueRecordsMap.set(docId, record);
  }

  const targetRecords = Array.from(uniqueRecordsMap.values());
  if (targetRecords.length === 0) {
    throw new AttendanceServiceError(
      'NOTHING_TO_DELETE',
      'No attendance records are selected for deletion.',
    );
  }

  const db = requireFirestoreDb();
  const chunks: AttendanceRecord[][] = [];
  for (let i = 0; i < targetRecords.length; i += ATTENDANCE_DELETE_BATCH_SIZE) {
    chunks.push(targetRecords.slice(i, i + ATTENDANCE_DELETE_BATCH_SIZE));
  }

  const auditLogId = buildAttendanceDeleteLogId();
  const targetId = buildAttendanceAuditTargetId(input.fromDateKey, input.toDateKey);
  const scopeLabel =
    input.employeeScope === 'all'
      ? 'All Employees'
      : input.selectedEmployeeIdsSummary.length > 0
        ? `Employees: ${input.selectedEmployeeIdsSummary.join(', ')}`
        : 'Selected Employees';

  const buildAuditPayload = (count: number) => ({
    id: auditLogId,
    actorUid: verifiedActor.uid,
    actorEmail: verifiedActor.email,
    action: 'attendance_deleted',
    targetType: 'attendance',
    targetId,
    details: `Deleted ${count} attendance record(s) for IST range ${input.fromDateKey} to ${input.toDateKey} (${scopeLabel}).`.slice(
      0,
      500,
    ),
    createdAt: serverTimestamp(),
  });

  let deletedCount = 0;
  let committedBatches = 0;

  try {
    if (chunks.length === 1) {
      const batch = writeBatch(db);
      for (const rec of chunks[0]) {
        batch.delete(doc(db, FIRESTORE_COLLECTIONS.attendance, rec.id));
      }
      batch.set(firebaseService.activityLogDoc(auditLogId), buildAuditPayload(chunks[0].length));
      await batch.commit();
      deletedCount = chunks[0].length;
      committedBatches = 1;
    } else {
      for (const chunk of chunks) {
        const batch = writeBatch(db);
        for (const rec of chunk) {
          batch.delete(doc(db, FIRESTORE_COLLECTIONS.attendance, rec.id));
        }
        await batch.commit();
        deletedCount += chunk.length;
        committedBatches += 1;
      }

      await setDoc(firebaseService.activityLogDoc(auditLogId), buildAuditPayload(deletedCount));
    }

    return {
      deletedCount,
      batchCount: committedBatches,
      auditLogId,
    };
  } catch (error) {
    if (deletedCount > 0) {
      try {
        await setDoc(firebaseService.activityLogDoc(auditLogId), buildAuditPayload(deletedCount));
      } catch {
        // Best-effort partial audit write; primary delete error will be surfaced below.
      }
    }

    try {
      handleFirestoreError(error, OperationType.DELETE, FIRESTORE_COLLECTIONS.attendance);
    } catch (wrapped) {
      mapAttendanceError(
        wrapped,
        deletedCount > 0
          ? `Deleted ${deletedCount} attendance record(s), but a subsequent batch failed. Refresh and re-preview remaining records.`
          : 'Failed to delete selected attendance records.',
      );
    }
  }
}
