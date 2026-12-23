import {
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { getFirebaseAuth, handleFirestoreError, OperationType } from '@/src/firebase';
import { firebaseService, requireFirestoreDb } from '@/src/services/firebaseService';
import type { AccountStatus, AttendanceRecord, UserProfile, WorkSession } from '@/src/types';
import { toDate } from '@/src/utils/timezone';
import {
  isValidDesignation,
  isValidEmail,
  isValidEmployeeId,
  isValidEmployeeName,
  isValidFirebaseUid,
  isValidPhoneNumber,
  isValidPhotoUrl,
} from '@/src/utils/validators';

export class EmployeeServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'EmployeeServiceError';
    this.code = code;
  }
}

export interface CreateEmployeeProfileInput {
  uid: string;
  name: string;
  email: string;
  phoneNumber?: string;
  designation?: string;
}

export interface UpdateEmployeeProfileInput {
  uid: string;
  employeeId: string;
  name: string;
  email: string;
  phoneNumber?: string;
  designation?: string;
}

export interface ActorIdentity {
  uid: string;
  email: string;
}

export interface UpdateOwnProfileInput {
  name: string;
}

export interface UpdateOwnProfilePhotoInput {
  photoURL: string;
}

export interface EmployeeActivitySnapshot {
  attendanceRecords: AttendanceRecord[];
  activeSessions: WorkSession[];
}

export function formatEmployeeIdNumber(num: number): string {
  const safeNum = Math.max(1, Math.floor(num));
  return `DB${String(safeNum).padStart(3, '0')}`;
}

export function parseEmployeeIdNumber(employeeId: string): number {
  const match = /^DB(\d+)$/.exec(employeeId.trim().toUpperCase());
  if (!match) {
    return 0;
  }
  return Number.parseInt(match[1], 10);
}

function buildAuditLogId(prefix: string, targetUid: string): string {
  const safeUid = targetUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'user';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${safeUid}_${Date.now()}_${rand}`.slice(0, 128);
}

function mapActionError(error: unknown, fallbackMessage: string): never {
  if (error instanceof EmployeeServiceError) {
    throw error;
  }
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    throw new EmployeeServiceError(
      'PERMISSION_DENIED',
      'Your Admin permissions could not be verified by Firestore Security Rules.',
    );
  }
  throw new EmployeeServiceError('OPERATION_FAILED', fallbackMessage);
}

export function subscribeToEmployees(
  onData: (employees: UserProfile[]) => void,
  onError: (error: Error) => void,
): () => void {
  const employeesQuery = query(
    firebaseService.usersCollection(),
    orderBy('employeeId', 'asc'),
    limit(200),
  );

  return onSnapshot(
    employeesQuery,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => docSnap.data());
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.users);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to load employee directory from Firestore.'),
        );
      }
    },
  );
}

export function subscribeToEmployeeProfile(
  uid: string,
  onData: (employee: UserProfile | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    firebaseService.userDoc(uid),
    (snapshot) => {
      onData(snapshot.exists() ? snapshot.data() : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `${FIRESTORE_COLLECTIONS.users}/${uid}`);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to load employee profile from Firestore.'),
        );
      }
    },
  );
}

export async function createEmployeeProfile(
  input: CreateEmployeeProfileInput,
  actor: ActorIdentity,
): Promise<UserProfile> {
  const uid = input.uid.trim();
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phoneNumber = (input.phoneNumber ?? '').trim();
  const designation = (input.designation ?? '').trim();

  if (!isValidFirebaseUid(uid)) {
    throw new EmployeeServiceError(
      'INVALID_UID',
      'Enter the valid Firebase Auth UID copied from Firebase Console Authentication.',
    );
  }
  if (!isValidEmployeeName(name)) {
    throw new EmployeeServiceError(
      'INVALID_NAME',
      'Full name must be between 2 and 100 characters.',
    );
  }
  if (!isValidEmail(email)) {
    throw new EmployeeServiceError('INVALID_EMAIL', 'Enter a valid email address.');
  }
  if (!isValidPhoneNumber(phoneNumber)) {
    throw new EmployeeServiceError(
      'INVALID_PHONE',
      'Phone number must be 6–30 characters using valid phone formatting.',
    );
  }
  if (!isValidDesignation(designation)) {
    throw new EmployeeServiceError(
      'INVALID_DESIGNATION',
      'Designation must be 80 characters or fewer.',
    );
  }

  const db = requireFirestoreDb();

  let existingUsers: UserProfile[] = [];
  try {
    const snapshot = await getDocs(query(firebaseService.usersCollection(), limit(500)));
    existingUsers = snapshot.docs.map((docSnap) => docSnap.data());
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.users);
    } catch (wrapped) {
      mapActionError(wrapped, 'Unable to verify existing employee directory before creation.');
    }
  }

  if (existingUsers.some((user) => user.uid === uid)) {
    throw new EmployeeServiceError(
      'ALREADY_EXISTS',
      'An employee profile already exists for this Firebase Auth UID.',
    );
  }
  if (existingUsers.some((user) => user.email.trim().toLowerCase() === email)) {
    throw new EmployeeServiceError(
      'EMAIL_CONFLICT',
      `An employee profile with email "${email}" already exists.`,
    );
  }

  const existingEmployeeIds = new Set(
    existingUsers.map((user) => user.employeeId.trim().toUpperCase()),
  );
  const maxExistingNumber = existingUsers.reduce((maxNum, user) => {
    const parsed = parseEmployeeIdNumber(user.employeeId);
    return parsed > maxNum ? parsed : maxNum;
  }, 0);

  let assignedEmployeeId = '';

  try {
    await runTransaction(db, async (transaction) => {
      const counterRef = firebaseService.counterDoc('employeeId');
      const userRef = firebaseService.userDoc(uid);

      const [counterSnap, targetUserSnap] = await Promise.all([
        transaction.get(counterRef),
        transaction.get(userRef),
      ]);

      if (targetUserSnap.exists()) {
        throw new EmployeeServiceError(
          'ALREADY_EXISTS',
          'An employee profile already exists for this Firebase Auth UID.',
        );
      }

      const persistedLastNumber = counterSnap.exists()
        ? Number((counterSnap.data() as { lastNumber?: number }).lastNumber ?? 0)
        : 0;

      let candidateNum = Math.max(persistedLastNumber, maxExistingNumber) + 1;
      let candidateId = '';

      for (let attempt = 0; attempt < 200; attempt += 1) {
        const nextCandidate = formatEmployeeIdNumber(candidateNum);
        const lockRef = firebaseService.employeeIdLockDoc(nextCandidate);
        const lockSnap = await transaction.get(lockRef);

        if (!lockSnap.exists() && !existingEmployeeIds.has(nextCandidate)) {
          candidateId = nextCandidate;
          break;
        }
        candidateNum += 1;
      }

      if (!candidateId) {
        throw new EmployeeServiceError(
          'ID_ALLOCATION_FAILED',
          'Unable to allocate a unique DB-prefixed Employee ID. Please try again.',
        );
      }

      assignedEmployeeId = candidateId;
      const now = serverTimestamp();
      const logId = buildAuditLogId('emp_create', uid);

      transaction.set(counterRef, {
        lastNumber: candidateNum,
        updatedAt: now,
      });

      transaction.set(firebaseService.employeeIdLockDoc(candidateId), {
        employeeId: candidateId,
        uid,
        active: true,
        assignedAt: now,
        updatedAt: now,
      });

      transaction.set(userRef, {
        uid,
        employeeId: candidateId,
        name,
        email,
        phoneNumber,
        designation,
        role: 'employee',
        status: 'active',
        createdAt: now,
        updatedAt: now,
        createdBy: actor.uid,
      });

      transaction.set(firebaseService.teamPresenceDoc(uid), {
        uid,
        employeeId: candidateId,
        name,
        designation,
        status: 'active',
        todayDateKey: '',
        checkedInAt: null,
        updatedAt: now,
      });

      transaction.set(firebaseService.activityLogDoc(logId), {
        id: logId,
        actorUid: actor.uid,
        actorEmail: actor.email,
        action: 'employee_created',
        targetType: 'user',
        targetId: uid,
        details: `Created employee profile ${candidateId} (${name}, ${email}).`,
        createdAt: now,
      });
    });

    const created = await firebaseService.getUserProfile(uid);
    if (!created) {
      throw new EmployeeServiceError(
        'READ_AFTER_WRITE_FAILED',
        `Employee ${assignedEmployeeId} was saved, but the refreshed profile could not be read.`,
      );
    }
    return created;
  } catch (error) {
    if (error instanceof EmployeeServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(error, OperationType.CREATE, `${FIRESTORE_COLLECTIONS.users}/${uid}`);
    } catch (wrapped) {
      mapActionError(wrapped, 'Failed to create employee profile in Firestore.');
    }
  }
}

export async function updateEmployeeProfile(
  input: UpdateEmployeeProfileInput,
  actor: ActorIdentity,
): Promise<UserProfile> {
  const uid = input.uid.trim();
  const nextEmployeeId = input.employeeId.trim().toUpperCase();
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phoneNumber = (input.phoneNumber ?? '').trim();
  const designation = (input.designation ?? '').trim();

  if (!isValidFirebaseUid(uid)) {
    throw new EmployeeServiceError('INVALID_UID', 'Invalid employee UID.');
  }
  if (!isValidEmployeeId(nextEmployeeId)) {
    throw new EmployeeServiceError(
      'INVALID_EMPLOYEE_ID',
      'Employee ID must start with DB followed by at least 3 digits (e.g. DB001).',
    );
  }
  if (!isValidEmployeeName(name)) {
    throw new EmployeeServiceError(
      'INVALID_NAME',
      'Full name must be between 2 and 100 characters.',
    );
  }
  if (!isValidEmail(email)) {
    throw new EmployeeServiceError('INVALID_EMAIL', 'Enter a valid email address.');
  }
  if (!isValidPhoneNumber(phoneNumber)) {
    throw new EmployeeServiceError(
      'INVALID_PHONE',
      'Phone number must be 6–30 characters using valid phone formatting.',
    );
  }
  if (!isValidDesignation(designation)) {
    throw new EmployeeServiceError(
      'INVALID_DESIGNATION',
      'Designation must be 80 characters or fewer.',
    );
  }

  const db = requireFirestoreDb();

  let existingUsers: UserProfile[] = [];
  try {
    const snapshot = await getDocs(query(firebaseService.usersCollection(), limit(500)));
    existingUsers = snapshot.docs.map((docSnap) => docSnap.data());
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.users);
    } catch (wrapped) {
      mapActionError(wrapped, 'Unable to validate uniqueness before saving employee changes.');
    }
  }

  const duplicateEmailUser = existingUsers.find(
    (user) => user.uid !== uid && user.email.trim().toLowerCase() === email,
  );
  if (duplicateEmailUser) {
    throw new EmployeeServiceError(
      'EMAIL_CONFLICT',
      `Email "${email}" is already assigned to ${duplicateEmailUser.employeeId}.`,
    );
  }

  const duplicateIdUser = existingUsers.find(
    (user) => user.uid !== uid && user.employeeId.trim().toUpperCase() === nextEmployeeId,
  );
  if (duplicateIdUser) {
    throw new EmployeeServiceError(
      'EMPLOYEE_ID_CONFLICT',
      `Employee ID ${nextEmployeeId} is already assigned to ${duplicateIdUser.name}.`,
    );
  }

  try {
    await runTransaction(db, async (transaction) => {
      const userRef = firebaseService.userDoc(uid);
      const counterRef = firebaseService.counterDoc('employeeId');
      const newIdLockRef = firebaseService.employeeIdLockDoc(nextEmployeeId);

      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists()) {
        throw new EmployeeServiceError('NOT_FOUND', 'Employee profile was not found.');
      }
      const current = userSnap.data();
      const idChanged = current.employeeId.trim().toUpperCase() !== nextEmployeeId;

      const teamPresenceRef = firebaseService.teamPresenceDoc(uid);

      const [counterSnap, newIdLockSnap, oldIdLockSnap, teamPresenceSnap] = await Promise.all([
        transaction.get(counterRef),
        transaction.get(newIdLockRef),
        idChanged
          ? transaction.get(firebaseService.employeeIdLockDoc(current.employeeId.trim().toUpperCase()))
          : Promise.resolve(null),
        transaction.get(teamPresenceRef),
      ]);

      if (idChanged && newIdLockSnap.exists()) {
        const lockData = newIdLockSnap.data() as { uid?: string; active?: boolean };
        if (lockData.uid !== uid || lockData.active === false) {
          throw new EmployeeServiceError(
            'EMPLOYEE_ID_RESERVED',
            `Employee ID ${nextEmployeeId} has already been used and cannot be reassigned.`,
          );
        }
      }

      const now = serverTimestamp();

      if (idChanged) {
        const oldId = current.employeeId.trim().toUpperCase();
        const oldLockRef = firebaseService.employeeIdLockDoc(oldId);

        if (oldIdLockSnap && oldIdLockSnap.exists()) {
          transaction.update(oldLockRef, {
            active: false,
            updatedAt: now,
          });
        } else {
          transaction.set(oldLockRef, {
            employeeId: oldId,
            uid,
            active: false,
            assignedAt: now,
            updatedAt: now,
          });
        }

        if (!newIdLockSnap.exists()) {
          transaction.set(newIdLockRef, {
            employeeId: nextEmployeeId,
            uid,
            active: true,
            assignedAt: now,
            updatedAt: now,
          });
        } else {
          transaction.update(newIdLockRef, {
            active: true,
            updatedAt: now,
          });
        }

        const currentCounter = counterSnap.exists()
          ? Number((counterSnap.data() as { lastNumber?: number }).lastNumber ?? 0)
          : 0;
        const nextNumber = Math.max(currentCounter, parseEmployeeIdNumber(nextEmployeeId));

        transaction.set(counterRef, {
          lastNumber: nextNumber,
          updatedAt: now,
        });
      }

      transaction.update(userRef, {
        employeeId: nextEmployeeId,
        name,
        email,
        phoneNumber,
        designation,
        updatedAt: now,
      });

      if (teamPresenceSnap.exists()) {
        transaction.update(teamPresenceRef, {
          employeeId: nextEmployeeId,
          name,
          designation,
          updatedAt: now,
        });
      } else {
        transaction.set(teamPresenceRef, {
          uid,
          employeeId: nextEmployeeId,
          name,
          designation,
          photoURL: (current.photoURL ?? '').trim(),
          status: current.status,
          todayDateKey: '',
          checkedInAt: null,
          updatedAt: now,
        });
      }

      const logId = buildAuditLogId('emp_update', uid);
      const detailParts = [`Updated profile ${nextEmployeeId} (${name}).`];
      if (idChanged) {
        detailParts.push(`Employee ID changed from ${current.employeeId} to ${nextEmployeeId}.`);
      }
      if (current.email.trim().toLowerCase() !== email) {
        detailParts.push(`Profile email updated to ${email}.`);
      }

      transaction.set(firebaseService.activityLogDoc(logId), {
        id: logId,
        actorUid: actor.uid,
        actorEmail: actor.email,
        action: idChanged ? 'employee_id_updated' : 'employee_updated',
        targetType: 'user',
        targetId: uid,
        details: detailParts.join(' ').slice(0, 500),
        createdAt: now,
      });
    });

    const updated = await firebaseService.getUserProfile(uid);
    if (!updated) {
      throw new EmployeeServiceError('NOT_FOUND', 'Updated employee profile could not be loaded.');
    }
    return updated;
  } catch (error) {
    if (error instanceof EmployeeServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(error, OperationType.UPDATE, `${FIRESTORE_COLLECTIONS.users}/${uid}`);
    } catch (wrapped) {
      mapActionError(wrapped, 'Failed to update employee profile.');
    }
  }
}

export async function updateEmployeeAccountStatus(
  targetUid: string,
  nextStatus: AccountStatus,
  actor: ActorIdentity,
): Promise<UserProfile> {
  if (targetUid === actor.uid && nextStatus === 'inactive') {
    throw new EmployeeServiceError(
      'SELF_DEACTIVATION_BLOCKED',
      'You cannot deactivate the Admin account you are currently signed in with.',
    );
  }

  const db = requireFirestoreDb();

  try {
    await runTransaction(db, async (transaction) => {
      const userRef = firebaseService.userDoc(targetUid);
      const teamPresenceRef = firebaseService.teamPresenceDoc(targetUid);
      const [userSnap, teamPresenceSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(teamPresenceRef),
      ]);

      if (!userSnap.exists()) {
        throw new EmployeeServiceError('NOT_FOUND', 'Employee profile was not found.');
      }

      const existing = userSnap.data();
      if (existing.status === nextStatus) {
        return;
      }

      const now = serverTimestamp();
      transaction.update(userRef, {
        status: nextStatus,
        phoneNumber: existing.phoneNumber ?? '',
        updatedAt: now,
      });

      if (teamPresenceSnap.exists()) {
        transaction.update(teamPresenceRef, {
          status: nextStatus,
          updatedAt: now,
        });
      } else {
        transaction.set(teamPresenceRef, {
          uid: targetUid,
          employeeId: existing.employeeId.trim().toUpperCase(),
          name: existing.name.trim(),
          designation: (existing.designation ?? '').trim(),
          photoURL: (existing.photoURL ?? '').trim(),
          status: nextStatus,
          todayDateKey: '',
          checkedInAt: null,
          updatedAt: now,
        });
      }

      const logId = buildAuditLogId(
        nextStatus === 'inactive' ? 'emp_deactivate' : 'emp_activate',
        targetUid,
      );

      transaction.set(firebaseService.activityLogDoc(logId), {
        id: logId,
        actorUid: actor.uid,
        actorEmail: actor.email,
        action: nextStatus === 'inactive' ? 'employee_deactivated' : 'employee_activated',
        targetType: 'user',
        targetId: targetUid,
        details:
          nextStatus === 'inactive'
            ? `Deactivated ${existing.employeeId} (${existing.name}). Historical records preserved.`
            : `Reactivated ${existing.employeeId} (${existing.name}).`,
        createdAt: now,
      });
    });

    const updated = await firebaseService.getUserProfile(targetUid);
    if (!updated) {
      throw new EmployeeServiceError('NOT_FOUND', 'Employee profile could not be reloaded.');
    }
    return updated;
  } catch (error) {
    if (error instanceof EmployeeServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.users}/${targetUid}`,
      );
    } catch (wrapped) {
      mapActionError(wrapped, 'Failed to update employee account status.');
    }
  }
}

export async function updateOwnProfile(
  uid: string,
  input: UpdateOwnProfileInput,
): Promise<UserProfile> {
  const safeUid = uid.trim();
  const trimmedName = input.name.trim();

  if (!isValidFirebaseUid(safeUid)) {
    throw new EmployeeServiceError('INVALID_UID', 'Invalid user account identifier.');
  }

  const currentAuthUid = getFirebaseAuth()?.currentUser?.uid;
  if (!currentAuthUid || currentAuthUid !== safeUid) {
    throw new EmployeeServiceError(
      'AUTH_MISMATCH',
      'You can only update your own signed-in profile.',
    );
  }

  if (!isValidEmployeeName(trimmedName)) {
    throw new EmployeeServiceError(
      'INVALID_NAME',
      'Full name must be between 2 and 100 characters.',
    );
  }

  const db = requireFirestoreDb();
  let updatedSnapshot: UserProfile | null = null;

  try {
    await runTransaction(db, async (transaction) => {
      const userRef = firebaseService.userDoc(safeUid);
      const teamPresenceRef = firebaseService.teamPresenceDoc(safeUid);

      const [userSnap, teamPresenceSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(teamPresenceRef),
      ]);

      if (!userSnap.exists()) {
        throw new EmployeeServiceError('NOT_FOUND', 'Your employee profile could not be found.');
      }

      const current = userSnap.data();
      if (current.status !== 'active') {
        throw new EmployeeServiceError(
          'ACCOUNT_INACTIVE',
          'Inactive accounts cannot update profile details.',
        );
      }

      if (current.name.trim() === trimmedName) {
        updatedSnapshot = current;
        return;
      }

      const now = serverTimestamp();

      // Strictly update only name and updatedAt on users/{uid}; protected fields remain untouched.
      transaction.update(userRef, {
        name: trimmedName,
        updatedAt: now,
      });

      // Keep non-PII live Team Activity projection synced atomically without rewriting historical records.
      if (teamPresenceSnap.exists()) {
        transaction.update(teamPresenceRef, {
          name: trimmedName,
          updatedAt: now,
        });
      } else {
        transaction.set(teamPresenceRef, {
          uid: safeUid,
          employeeId: current.employeeId.trim().toUpperCase(),
          name: trimmedName,
          designation: (current.designation ?? '').trim(),
          photoURL: (current.photoURL ?? '').trim(),
          status: 'active',
          todayDateKey: '',
          checkedInAt: null,
          updatedAt: now,
        });
      }
    });

    if (updatedSnapshot) {
      return updatedSnapshot;
    }

    const updated = await firebaseService.getUserProfile(safeUid);
    if (!updated) {
      throw new EmployeeServiceError(
        'NOT_FOUND',
        'Updated profile was saved, but could not be reloaded.',
      );
    }
    return updated;
  } catch (error) {
    if (error instanceof EmployeeServiceError) {
      throw error;
    }
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      throw new EmployeeServiceError(
        'PERMISSION_DENIED',
        'Profile update was rejected by Firestore Security Rules. Verify your account is active and latest rules are published.',
      );
    }
    try {
      handleFirestoreError(error, OperationType.UPDATE, `${FIRESTORE_COLLECTIONS.users}/${safeUid}`);
    } catch (wrapped) {
      throw new EmployeeServiceError(
        'OPERATION_FAILED',
        wrapped instanceof Error ? wrapped.message : 'Unable to save profile changes right now.',
      );
    }
  }
}

export async function updateOwnProfilePhoto(
  uid: string,
  input: UpdateOwnProfilePhotoInput,
): Promise<UserProfile> {
  const safeUid = uid.trim();
  const trimmedPhotoUrl = input.photoURL.trim();

  if (!isValidFirebaseUid(safeUid)) {
    throw new EmployeeServiceError('INVALID_UID', 'Invalid user account identifier.');
  }

  const currentAuthUid = getFirebaseAuth()?.currentUser?.uid;
  if (!currentAuthUid || currentAuthUid !== safeUid) {
    throw new EmployeeServiceError(
      'AUTH_MISMATCH',
      'You can only update your own signed-in profile photo.',
    );
  }

  if (!isValidPhotoUrl(trimmedPhotoUrl)) {
    throw new EmployeeServiceError(
      'INVALID_PHOTO_URL',
      'Enter a valid publicly accessible HTTPS image URL (maximum 500 characters).',
    );
  }

  const db = requireFirestoreDb();
  let unchangedSnapshot: UserProfile | null = null;

  try {
    await runTransaction(db, async (transaction) => {
      const userRef = firebaseService.userDoc(safeUid);
      const teamPresenceRef = firebaseService.teamPresenceDoc(safeUid);

      const [userSnap, teamPresenceSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(teamPresenceRef),
      ]);

      if (!userSnap.exists()) {
        throw new EmployeeServiceError('NOT_FOUND', 'Your employee profile could not be found.');
      }

      const current = userSnap.data();
      if (current.status !== 'active') {
        throw new EmployeeServiceError(
          'ACCOUNT_INACTIVE',
          'Inactive accounts cannot update profile photo settings.',
        );
      }

      if ((current.photoURL ?? '').trim() === trimmedPhotoUrl) {
        unchangedSnapshot = current;
        return;
      }

      const now = serverTimestamp();

      // Strictly update only photoURL and updatedAt on users/{uid}; name and protected fields remain untouched.
      transaction.update(userRef, {
        photoURL: trimmedPhotoUrl,
        updatedAt: now,
      });

      // Keep non-PII Team Activity projection synced atomically.
      if (teamPresenceSnap.exists()) {
        transaction.update(teamPresenceRef, {
          photoURL: trimmedPhotoUrl,
          updatedAt: now,
        });
      } else {
        transaction.set(teamPresenceRef, {
          uid: safeUid,
          employeeId: current.employeeId.trim().toUpperCase(),
          name: current.name.trim(),
          designation: (current.designation ?? '').trim(),
          photoURL: trimmedPhotoUrl,
          status: 'active',
          todayDateKey: '',
          checkedInAt: null,
          updatedAt: now,
        });
      }
    });

    if (unchangedSnapshot) {
      return unchangedSnapshot;
    }

    const updated = await firebaseService.getUserProfile(safeUid);
    if (!updated) {
      throw new EmployeeServiceError(
        'NOT_FOUND',
        'Updated profile photo was saved, but the profile could not be reloaded.',
      );
    }
    return updated;
  } catch (error) {
    if (error instanceof EmployeeServiceError) {
      throw error;
    }
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      throw new EmployeeServiceError(
        'PERMISSION_DENIED',
        'Profile photo update was rejected by Firestore Security Rules. Verify your account is active and latest rules are published.',
      );
    }
    try {
      handleFirestoreError(error, OperationType.UPDATE, `${FIRESTORE_COLLECTIONS.users}/${safeUid}`);
    } catch (wrapped) {
      throw new EmployeeServiceError(
        'OPERATION_FAILED',
        wrapped instanceof Error
          ? wrapped.message
          : 'Unable to save profile photo changes right now.',
      );
    }
  }
}

export async function fetchEmployeeActivitySnapshot(
  uid: string,
): Promise<EmployeeActivitySnapshot> {
  const attendanceQuery = query(
    firebaseService.attendanceCollection(),
    where('uid', '==', uid),
    limit(31),
  );
  const sessionsQuery = query(
    firebaseService.workSessionsCollection(),
    where('uid', '==', uid),
    limit(50),
  );

  try {
    const [attendanceSnap, sessionsSnap] = await Promise.all([
      getDocs(attendanceQuery),
      getDocs(sessionsQuery),
    ]);

    const attendanceRecords = attendanceSnap.docs
      .map((docSnap) => docSnap.data())
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

    const activeSessions = sessionsSnap.docs
      .map((docSnap) => docSnap.data())
      .filter((session) => session.status === 'active')
      .sort((a, b) => {
        const aTime = toDate(a.startedAt)?.getTime() ?? 0;
        const bTime = toDate(b.startedAt)?.getTime() ?? 0;
        return bTime - aTime;
      });

    return {
      attendanceRecords,
      activeSessions,
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.attendance);
    } catch (wrapped) {
      mapActionError(wrapped, 'Unable to load attendance and work session summary.');
    }
  }
}
