import {
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { handleFirestoreError, OperationType } from '@/src/firebase';
import { parseEmployeeIdNumber } from '@/src/services/employeeService';
import { firebaseService, requireFirestoreDb } from '@/src/services/firebaseService';
import type { AttendanceRecord, TeamPresence, UserProfile } from '@/src/types';
import { toDate } from '@/src/utils/timezone';
import { isValidDateKey, isValidFirebaseUid } from '@/src/utils/validators';

const ADMIN_RECONCILE_BATCH_SIZE = 5;

function sortPresenceList(items: TeamPresence[]): TeamPresence[] {
  return [...items].sort((a, b) => {
    const numDiff = parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId);
    if (numDiff !== 0) {
      return numDiff;
    }
    return a.name.localeCompare(b.name);
  });
}

export function subscribeToActiveTeamPresence(
  onData: (members: TeamPresence[]) => void,
  onError: (error: Error) => void,
): () => void {
  const presenceQuery = query(
    firebaseService.teamPresenceCollection(),
    where('status', '==', 'active'),
    limit(200),
  );

  return onSnapshot(
    presenceQuery,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => docSnap.data());
      onData(sortPresenceList(list));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.teamPresence);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to subscribe to live team presence from Firestore.'),
        );
      }
    },
  );
}

/**
 * Ensures the signed-in active user has an up-to-date teamPresence document,
 * smoothly backfilling pre-Phase-8 accounts on login/dashboard load.
 */
export async function syncOwnTeamPresence(
  profile: UserProfile,
  todayDateKey: string,
  todayRecord: AttendanceRecord | null,
): Promise<void> {
  if (
    profile.status !== 'active' ||
    !isValidFirebaseUid(profile.uid) ||
    !isValidDateKey(todayDateKey)
  ) {
    return;
  }

  const presenceRef = firebaseService.teamPresenceDoc(profile.uid);
  const hasTodayCheckIn =
    todayRecord !== null &&
    todayRecord.dateKey === todayDateKey &&
    toDate(todayRecord.checkedInAt) !== null;

  try {
    const snap = await getDoc(presenceRef);
    const normalizedEmployeeId = profile.employeeId.trim().toUpperCase();
    const trimmedName = profile.name.trim();
    const trimmedDesignation = (profile.designation ?? '').trim();

    const trimmedPhotoUrl = (profile.photoURL ?? '').trim();

    if (!snap.exists()) {
      await setDoc(presenceRef, {
        uid: profile.uid,
        employeeId: normalizedEmployeeId,
        name: trimmedName,
        designation: trimmedDesignation,
        photoURL: trimmedPhotoUrl,
        status: 'active',
        todayDateKey: hasTodayCheckIn ? todayRecord.dateKey : '',
        checkedInAt: hasTodayCheckIn ? todayRecord.checkedInAt : null,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existing = snap.data();

    if (hasTodayCheckIn) {
      const needsCheckInSync =
        existing.todayDateKey !== todayRecord.dateKey || existing.checkedInAt === null;

      if (profile.role === 'admin') {
        const needsIdentitySync =
          existing.employeeId !== normalizedEmployeeId ||
          existing.name !== trimmedName ||
          existing.designation !== trimmedDesignation ||
          (existing.photoURL ?? '') !== trimmedPhotoUrl ||
          existing.status !== profile.status;

        if (needsCheckInSync || needsIdentitySync) {
          await updateDoc(presenceRef, {
            employeeId: normalizedEmployeeId,
            name: trimmedName,
            designation: trimmedDesignation,
            photoURL: trimmedPhotoUrl,
            status: profile.status,
            todayDateKey: todayRecord.dateKey,
            checkedInAt: todayRecord.checkedInAt,
            updatedAt: serverTimestamp(),
          });
        }
      } else if (needsCheckInSync) {
        await updateDoc(presenceRef, {
          todayDateKey: todayRecord.dateKey,
          checkedInAt: todayRecord.checkedInAt,
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    if (profile.role === 'admin') {
      const needsAdminIdentitySync =
        existing.employeeId !== normalizedEmployeeId ||
        existing.name !== trimmedName ||
        existing.designation !== trimmedDesignation ||
        (existing.photoURL ?? '') !== trimmedPhotoUrl ||
        existing.status !== profile.status ||
        existing.todayDateKey === todayDateKey;

      if (needsAdminIdentitySync) {
        await updateDoc(presenceRef, {
          employeeId: normalizedEmployeeId,
          name: trimmedName,
          designation: trimmedDesignation,
          photoURL: trimmedPhotoUrl,
          status: profile.status,
          ...(existing.todayDateKey === todayDateKey
            ? { todayDateKey: '', checkedInAt: null }
            : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Best-effort sync; primary UI listeners surface permission or connectivity errors if needed.
  }
}

/**
 * Admin-only backfill & reconciliation helper: ensures any pre-Phase-8 users
 * or today's check-in records are reflected in teamPresence/{uid} immediately.
 */
export async function reconcileTeamPresenceForAdmin(todayDateKey: string): Promise<boolean> {
  if (!isValidDateKey(todayDateKey)) {
    return false;
  }

  const db = requireFirestoreDb();
  const [usersSnap, presenceSnap, attendanceSnap] = await Promise.all([
    getDocs(query(firebaseService.usersCollection(), limit(200))),
    getDocs(query(firebaseService.teamPresenceCollection(), limit(200))),
    getDocs(
      query(
        firebaseService.attendanceCollection(),
        where('dateKey', '==', todayDateKey),
        limit(200),
      ),
    ),
  ]);

  const presenceByUid = new Map<string, TeamPresence>();
  for (const docSnap of presenceSnap.docs) {
    presenceByUid.set(docSnap.id, docSnap.data());
  }

  const todayAttendanceByUid = new Map<string, AttendanceRecord>();
  for (const docSnap of attendanceSnap.docs) {
    const rec = docSnap.data();
    todayAttendanceByUid.set(rec.uid, rec);
  }

  type PendingWrite = {
    mode: 'set' | 'update';
    uid: string;
    data: Record<string, unknown>;
  };

  const pendingWrites: PendingWrite[] = [];

  for (const docSnap of usersSnap.docs) {
    const user = docSnap.data();
    const existing = presenceByUid.get(user.uid) ?? null;
    const todayAttendance = todayAttendanceByUid.get(user.uid) ?? null;
    const normalizedEmployeeId = user.employeeId.trim().toUpperCase();
    const trimmedName = user.name.trim();
    const trimmedDesignation = (user.designation ?? '').trim();
    const trimmedPhotoUrl = (user.photoURL ?? '').trim();

    if (!existing) {
      pendingWrites.push({
        mode: 'set',
        uid: user.uid,
        data: {
          uid: user.uid,
          employeeId: normalizedEmployeeId,
          name: trimmedName,
          designation: trimmedDesignation,
          photoURL: trimmedPhotoUrl,
          status: user.status,
          todayDateKey: todayAttendance ? todayAttendance.dateKey : '',
          checkedInAt: todayAttendance ? todayAttendance.checkedInAt : null,
          updatedAt: serverTimestamp(),
        },
      });
      continue;
    }

    const identityChanged =
      existing.employeeId !== normalizedEmployeeId ||
      existing.name !== trimmedName ||
      existing.designation !== trimmedDesignation ||
      (existing.photoURL ?? '') !== trimmedPhotoUrl ||
      existing.status !== user.status;

    const needsCheckInSet =
      todayAttendance !== null &&
      (existing.todayDateKey !== todayAttendance.dateKey || existing.checkedInAt === null);

    const needsStaleCheckInClear =
      todayAttendance === null && existing.todayDateKey === todayDateKey;

    if (!identityChanged && !needsCheckInSet && !needsStaleCheckInClear) {
      continue;
    }

    const updateData: Record<string, unknown> = {
      employeeId: normalizedEmployeeId,
      name: trimmedName,
      designation: trimmedDesignation,
      photoURL: trimmedPhotoUrl,
      status: user.status,
      updatedAt: serverTimestamp(),
    };

    if (todayAttendance) {
      updateData.todayDateKey = todayAttendance.dateKey;
      updateData.checkedInAt = todayAttendance.checkedInAt;
    } else if (needsStaleCheckInClear) {
      updateData.todayDateKey = '';
      updateData.checkedInAt = null;
    }

    pendingWrites.push({
      mode: 'update',
      uid: user.uid,
      data: updateData,
    });
  }

  if (pendingWrites.length === 0) {
    return false;
  }

  // Keep batches <= 5 writes so Firestore Rules getAfter/existsAfter count stays well under 20/request.
  for (let i = 0; i < pendingWrites.length; i += ADMIN_RECONCILE_BATCH_SIZE) {
    const chunk = pendingWrites.slice(i, i + ADMIN_RECONCILE_BATCH_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const ref = doc(db, FIRESTORE_COLLECTIONS.teamPresence, item.uid);
      if (item.mode === 'set') {
        batch.set(ref, item.data);
      } else {
        batch.update(ref, item.data);
      }
    }
    await batch.commit();
  }

  return true;
}
