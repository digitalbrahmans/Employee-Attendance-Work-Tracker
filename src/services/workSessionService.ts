import {
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { handleFirestoreError, OperationType } from '@/src/firebase';
import { firebaseService, requireFirestoreDb } from '@/src/services/firebaseService';
import type { ConflictMatch, TimestampLike, UserProfile, WorkSession } from '@/src/types';
import { getISTDateKey, toDate } from '@/src/utils/timezone';
import {
  isValidEmployeeId,
  isValidEmployeeName,
  isValidFirebaseUid,
  isValidWorkDescription,
} from '@/src/utils/validators';

export class WorkSessionServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'WorkSessionServiceError';
    this.code = code;
  }
}

export interface StartWorkSessionInput {
  websiteId: string;
  description: string;
}

export interface ConflictCheckResult {
  hasOwnActiveSession: boolean;
  ownSession: WorkSession | null;
  otherConflicts: ConflictMatch[];
}

export const WORK_DATA_RETENTION_DAYS = 7;
const WORK_DATA_RETENTION_MS = WORK_DATA_RETENTION_DAYS * 24 * 60 * 60 * 1000;

// Tracks small client-vs-Firestore server clock differences observed after serverTimestamp writes.
let estimatedServerOffsetMs = 0;

function calibrateServerOffset(serverTs: TimestampLike | Date | string | null | undefined, localMs: number): void {
  const serverDate = toDate(serverTs);
  if (!serverDate) {
    return;
  }
  const diff = serverDate.getTime() - localMs;
  if (Math.abs(diff) <= 300_000) {
    estimatedServerOffsetMs = diff;
  }
}

function buildRetentionExpiryTimestamp(baseLocalMs: number = Date.now()): Timestamp {
  return Timestamp.fromMillis(baseLocalMs + estimatedServerOffsetMs + WORK_DATA_RETENTION_MS);
}

function isPermissionDeniedError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions');
}

function mapWorkSessionError(error: unknown, fallbackMessage: string): never {
  if (error instanceof WorkSessionServiceError) {
    throw error;
  }
  if (isPermissionDeniedError(error)) {
    throw new WorkSessionServiceError(
      'PERMISSION_DENIED',
      'Work session action was rejected by Firestore Security Rules. Verify your account is active, email-verified, and the website is not archived.',
    );
  }
  throw new WorkSessionServiceError('OPERATION_FAILED', fallbackMessage);
}

function sortSessionsNewestFirst(sessions: WorkSession[]): WorkSession[] {
  return [...sessions].sort((a, b) => {
    const aMs = toDate(a.startedAt)?.getTime() ?? 0;
    const bMs = toDate(b.startedAt)?.getTime() ?? 0;
    return bMs - aMs;
  });
}

export async function checkWebsiteWorkConflicts(
  websiteIdInput: string,
  currentUid: string,
): Promise<ConflictCheckResult> {
  const websiteId = websiteIdInput.trim();
  if (!isValidFirebaseUid(websiteId) || !isValidFirebaseUid(currentUid)) {
    return {
      hasOwnActiveSession: false,
      ownSession: null,
      otherConflicts: [],
    };
  }

  // Single-field query requires no composite index and satisfies firestore.rules (status == 'active').
  const activeQuery = query(
    firebaseService.workSessionsCollection(),
    where('status', '==', 'active'),
    limit(200),
  );

  try {
    const snapshot = await getDocs(activeQuery);
    const matching = snapshot.docs
      .map((docSnap) => docSnap.data())
      .filter((session) => session.websiteId === websiteId);

    const ownSession = matching.find((session) => session.uid === currentUid) ?? null;
    const otherConflicts: ConflictMatch[] = matching
      .filter((session) => session.uid !== currentUid)
      .sort((a, b) => {
        const aMs = toDate(a.startedAt)?.getTime() ?? 0;
        const bMs = toDate(b.startedAt)?.getTime() ?? 0;
        return aMs - bMs;
      })
      .map((session) => ({
        sessionId: session.id,
        uid: session.uid,
        employeeId: session.employeeId,
        employeeName: session.employeeName,
        websiteId: session.websiteId,
        websiteName: session.websiteName,
        description: session.description,
        startedAt: session.startedAt,
      }));

    return {
      hasOwnActiveSession: ownSession !== null,
      ownSession,
      otherConflicts,
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.workSessions);
    } catch (wrapped) {
      mapWorkSessionError(wrapped, 'Unable to check active teammates on the selected website.');
    }
  }
}

export async function startWorkSession(
  input: StartWorkSessionInput,
  actor: UserProfile,
): Promise<WorkSession> {
  if (actor.status !== 'active') {
    throw new WorkSessionServiceError(
      'INACTIVE_ACCOUNT',
      'Your account is inactive and cannot start work sessions.',
    );
  }
  if (!isValidFirebaseUid(actor.uid)) {
    throw new WorkSessionServiceError('INVALID_PROFILE', 'Authenticated user UID is invalid.');
  }
  if (!isValidEmployeeId(actor.employeeId)) {
    throw new WorkSessionServiceError(
      'INVALID_PROFILE',
      'Your profile does not have a valid DB-prefixed Employee ID.',
    );
  }
  if (!isValidEmployeeName(actor.name)) {
    throw new WorkSessionServiceError(
      'INVALID_PROFILE',
      'Your profile name must be between 2 and 100 characters.',
    );
  }

  const websiteId = input.websiteId.trim();
  if (!isValidFirebaseUid(websiteId)) {
    throw new WorkSessionServiceError('INVALID_WEBSITE', 'Select a valid active website.');
  }

  const description = input.description.trim();
  if (!isValidWorkDescription(description)) {
    throw new WorkSessionServiceError(
      'INVALID_DESCRIPTION',
      'Work description must be between 3 and 500 non-whitespace characters.',
    );
  }

  // Guard against any pre-existing active session owned by this user on the same website.
  const mySessionsQuery = query(
    firebaseService.workSessionsCollection(),
    where('uid', '==', actor.uid),
    limit(100),
  );
  try {
    const existingMySnap = await getDocs(mySessionsQuery);
    const duplicateExisting = existingMySnap.docs
      .map((docSnap) => docSnap.data())
      .find((session) => session.status === 'active' && session.websiteId === websiteId);
    if (duplicateExisting) {
      throw new WorkSessionServiceError(
        'DUPLICATE_ACTIVE_SESSION',
        `You already have an active work session on "${duplicateExisting.websiteName}". Stop it before starting another session on the same website.`,
      );
    }
  } catch (error) {
    if (error instanceof WorkSessionServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.workSessions);
    } catch (wrapped) {
      mapWorkSessionError(wrapped, 'Unable to verify existing active sessions.');
    }
  }

  const db = requireFirestoreDb();
  const websiteRef = firebaseService.websiteDoc(websiteId);
  const sessionRef = doc(firebaseService.workSessionsCollection());
  const sessionId = sessionRef.id;
  const lockId = `${actor.uid}_${websiteId}`;
  const lockRef = firebaseService.workSessionLockDoc(lockId);
  const dateKey = getISTDateKey();
  const localWriteMs = Date.now();

  try {
    await runTransaction(db, async (transaction) => {
      const [websiteSnap, lockSnap] = await Promise.all([
        transaction.get(websiteRef),
        transaction.get(lockRef),
      ]);

      if (!websiteSnap.exists()) {
        throw new WorkSessionServiceError(
          'WEBSITE_NOT_FOUND',
          'Selected website was not found. Refresh the website list and try again.',
        );
      }

      const website = websiteSnap.data();
      if (website.status === 'archived') {
        throw new WorkSessionServiceError(
          'WEBSITE_ARCHIVED',
          `Website "${website.name}" is archived and cannot be selected for new work sessions.`,
        );
      }
      if (website.status !== 'active' && website.status !== 'maintenance') {
        throw new WorkSessionServiceError(
          'INVALID_WEBSITE',
          `Website "${website.name}" is not available for work sessions.`,
        );
      }

      if (lockSnap.exists() && lockSnap.data().active) {
        throw new WorkSessionServiceError(
          'DUPLICATE_ACTIVE_SESSION',
          `You already have an active work session on "${website.name}". Stop it before starting another session on the same website.`,
        );
      }

      const now = serverTimestamp();

      transaction.set(sessionRef, {
        id: sessionId,
        uid: actor.uid,
        employeeId: actor.employeeId.trim().toUpperCase(),
        employeeName: actor.name.trim(),
        websiteId,
        websiteName: website.name.trim(),
        description,
        status: 'active',
        dateKey,
        startedAt: now,
        endedAt: null,
        durationSeconds: 0,
        createdAt: now,
        updatedAt: now,
        expiresAt: null,
      });

      if (lockSnap.exists()) {
        transaction.update(lockRef, {
          active: true,
          sessionId,
          updatedAt: now,
          expiresAt: null,
        });
      } else {
        transaction.set(lockRef, {
          id: lockId,
          uid: actor.uid,
          websiteId,
          sessionId,
          active: true,
          updatedAt: now,
          expiresAt: null,
        });
      }
    });

    const createdSnap = await getDoc(sessionRef);
    if (!createdSnap.exists()) {
      throw new WorkSessionServiceError(
        'READ_AFTER_WRITE_FAILED',
        'Work session was created, but confirmation data could not be loaded.',
      );
    }

    const created = createdSnap.data();
    calibrateServerOffset(created.startedAt, localWriteMs);
    return created;
  } catch (error) {
    if (error instanceof WorkSessionServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.workSessions}/${sessionId}`,
      );
    } catch (wrapped) {
      mapWorkSessionError(wrapped, 'Failed to start work session.');
    }
  }
}

export async function stopWorkSession(
  sessionIdInput: string,
  actor: UserProfile,
): Promise<WorkSession> {
  if (actor.status !== 'active') {
    throw new WorkSessionServiceError(
      'INACTIVE_ACCOUNT',
      'Your account is inactive and cannot stop work sessions.',
    );
  }
  const sessionId = sessionIdInput.trim();
  if (!isValidFirebaseUid(sessionId)) {
    throw new WorkSessionServiceError('INVALID_ID', 'Invalid work session identifier.');
  }

  const db = requireFirestoreDb();
  const sessionRef = firebaseService.workSessionDoc(sessionId);

  try {
    await runTransaction(db, async (transaction) => {
      const sessionSnap = await transaction.get(sessionRef);
      if (!sessionSnap.exists()) {
        throw new WorkSessionServiceError('SESSION_NOT_FOUND', 'Work session record was not found.');
      }

      const existing = sessionSnap.data();
      if (actor.role !== 'admin' && existing.uid !== actor.uid) {
        throw new WorkSessionServiceError(
          'FORBIDDEN',
          'You can only stop your own active work sessions.',
        );
      }
      if (existing.status !== 'active') {
        throw new WorkSessionServiceError(
          'SESSION_ALREADY_STOPPED',
          'This work session has already been stopped.',
        );
      }

      const lockRef = firebaseService.workSessionLockDoc(`${existing.uid}_${existing.websiteId}`);
      const lockSnap = await transaction.get(lockRef);

      const localStopMs = Date.now();
      const startedDate = toDate(existing.startedAt);
      const durationSeconds = startedDate
        ? Math.max(
            0,
            Math.floor((localStopMs + estimatedServerOffsetMs - startedDate.getTime()) / 1000),
          )
        : 0;

      const now = serverTimestamp();
      const expiresAt = buildRetentionExpiryTimestamp(localStopMs);

      transaction.update(sessionRef, {
        status: 'completed',
        endedAt: now,
        durationSeconds,
        updatedAt: now,
        expiresAt,
      });

      if (
        lockSnap.exists() &&
        lockSnap.data().active &&
        lockSnap.data().sessionId === sessionId
      ) {
        transaction.update(lockRef, {
          active: false,
          sessionId: '',
          updatedAt: now,
          expiresAt,
        });
      }
    });

    const updatedSnap = await getDoc(sessionRef);
    if (!updatedSnap.exists()) {
      throw new WorkSessionServiceError(
        'READ_AFTER_WRITE_FAILED',
        'Work session was stopped, but updated record could not be loaded.',
      );
    }
    const updated = updatedSnap.data();
    calibrateServerOffset(updated.endedAt, Date.now());
    return updated;
  } catch (error) {
    if (error instanceof WorkSessionServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.workSessions}/${sessionId}`,
      );
    } catch (wrapped) {
      mapWorkSessionError(wrapped, 'Failed to stop work session.');
    }
  }
}

export function subscribeToMyActiveSessions(
  uid: string,
  onData: (sessions: WorkSession[]) => void,
  onError: (error: Error) => void,
): () => void {
  const mySessionsQuery = query(
    firebaseService.workSessionsCollection(),
    where('uid', '==', uid),
    limit(100),
  );

  return onSnapshot(
    mySessionsQuery,
    (snapshot) => {
      const active = snapshot.docs
        .map((docSnap) => docSnap.data())
        .filter((session) => session.status === 'active');
      onData(sortSessionsNewestFirst(active));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.workSessions);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to load your active work sessions.'),
        );
      }
    },
  );
}

export function subscribeToAllActiveWorkSessions(
  onData: (sessions: WorkSession[]) => void,
  onError: (error: Error) => void,
): () => void {
  const activeQuery = query(
    firebaseService.workSessionsCollection(),
    where('status', '==', 'active'),
    limit(200),
  );

  return onSnapshot(
    activeQuery,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => docSnap.data());
      onData(sortSessionsNewestFirst(list));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.workSessions);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to load live active work sessions.'),
        );
      }
    },
  );
}

export async function fetchMyWorkHistory(
  uid: string,
  maxRecords = 250,
): Promise<WorkSession[]> {
  if (!isValidFirebaseUid(uid)) {
    return [];
  }

  const historyQuery = query(
    firebaseService.workSessionsCollection(),
    where('uid', '==', uid),
    limit(maxRecords),
  );

  try {
    const snapshot = await getDocs(historyQuery);
    const list = snapshot.docs.map((docSnap) => docSnap.data());
    return sortSessionsNewestFirst(list);
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.workSessions);
    } catch (wrapped) {
      mapWorkSessionError(wrapped, 'Unable to load your work session history.');
    }
  }
}

export async function fetchAdminWorkSessions(maxRecords = 250): Promise<WorkSession[]> {
  const adminQuery = query(firebaseService.workSessionsCollection(), limit(maxRecords));

  try {
    const snapshot = await getDocs(adminQuery);
    const list = snapshot.docs.map((docSnap) => docSnap.data());
    return sortSessionsNewestFirst(list);
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.workSessions);
    } catch (wrapped) {
      mapWorkSessionError(wrapped, 'Unable to load historical work session records.');
    }
  }
}
