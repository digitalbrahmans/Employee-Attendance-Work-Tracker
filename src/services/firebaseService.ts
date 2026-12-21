import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  type CollectionReference,
  type DocumentReference,
} from 'firebase/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL, FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { getFirestoreDb, handleFirestoreError, OperationType } from '@/src/firebase';
import type {
  ActivityLog,
  AttendanceRecord,
  TeamPresence,
  UserProfile,
  Website,
  WorkSession,
  WorkSessionLock,
} from '@/src/types';

export function requireFirestoreDb() {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

export const firebaseService = {
  usersCollection(): CollectionReference<UserProfile> {
    return collection(requireFirestoreDb(), FIRESTORE_COLLECTIONS.users) as CollectionReference<UserProfile>;
  },
  userDoc(uid: string): DocumentReference<UserProfile> {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.users, uid) as DocumentReference<UserProfile>;
  },
  teamPresenceCollection(): CollectionReference<TeamPresence> {
    return collection(requireFirestoreDb(), FIRESTORE_COLLECTIONS.teamPresence) as CollectionReference<TeamPresence>;
  },
  teamPresenceDoc(uid: string): DocumentReference<TeamPresence> {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.teamPresence, uid) as DocumentReference<TeamPresence>;
  },
  counterDoc(counterId: string) {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.counters, counterId);
  },
  employeeIdLockDoc(employeeId: string) {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.employeeIds, employeeId);
  },
  websitesCollection(): CollectionReference<Website> {
    return collection(requireFirestoreDb(), FIRESTORE_COLLECTIONS.websites) as CollectionReference<Website>;
  },
  websiteDoc(websiteId: string): DocumentReference<Website> {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.websites, websiteId) as DocumentReference<Website>;
  },
  attendanceCollection(): CollectionReference<AttendanceRecord> {
    return collection(requireFirestoreDb(), FIRESTORE_COLLECTIONS.attendance) as CollectionReference<AttendanceRecord>;
  },
  workSessionsCollection(): CollectionReference<WorkSession> {
    return collection(requireFirestoreDb(), FIRESTORE_COLLECTIONS.workSessions) as CollectionReference<WorkSession>;
  },
  workSessionDoc(sessionId: string): DocumentReference<WorkSession> {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.workSessions, sessionId) as DocumentReference<WorkSession>;
  },
  workSessionLockDoc(lockId: string): DocumentReference<WorkSessionLock> {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.workSessionLocks, lockId) as DocumentReference<WorkSessionLock>;
  },
  activityLogsCollection(): CollectionReference<ActivityLog> {
    return collection(requireFirestoreDb(), FIRESTORE_COLLECTIONS.activityLogs) as CollectionReference<ActivityLog>;
  },
  activityLogDoc(logId: string): DocumentReference<ActivityLog> {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.activityLogs, logId) as DocumentReference<ActivityLog>;
  },
  settingsDoc(settingId: string) {
    return doc(requireFirestoreDb(), FIRESTORE_COLLECTIONS.settings, settingId);
  },

  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const path = `${FIRESTORE_COLLECTIONS.users}/${uid}`;
    try {
      const snap = await getDoc(this.userDoc(uid));
      if (!snap.exists()) {
        return null;
      }
      return snap.data();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  /**
   * Idempotently initializes the initial Admin profile document in Firestore when
   * the verified bootstrapped owner signs in for the first time.
   */
  async ensureBootstrappedAdminProfile(params: {
    uid: string;
    email: string;
    displayName: string | null;
    emailVerified: boolean;
  }): Promise<UserProfile | null> {
    const normalizedEmail = params.email.trim().toLowerCase();
    const existing = await this.getUserProfile(params.uid);
    if (existing) {
      return existing;
    }

    if (!params.emailVerified || normalizedEmail !== BOOTSTRAPPED_ADMIN_EMAIL) {
      return null;
    }

    const db = requireFirestoreDb();
    const path = `${FIRESTORE_COLLECTIONS.users}/${params.uid}`;
    const safeName = (params.displayName?.trim() || 'Digital Brahmans Admin').slice(0, 100);

    try {
      await runTransaction(db, async (transaction) => {
        const userRef = this.userDoc(params.uid);
        const counterRef = this.counterDoc('employeeId');
        const idLockRef = this.employeeIdLockDoc('DB001');

        const [userSnap, counterSnap, idLockSnap] = await Promise.all([
          transaction.get(userRef),
          transaction.get(counterRef),
          transaction.get(idLockRef),
        ]);

        if (userSnap.exists()) {
          return;
        }

        const now = serverTimestamp();
        const existingCounter = counterSnap.exists()
          ? Number((counterSnap.data() as { lastNumber?: number }).lastNumber ?? 0)
          : 0;

        transaction.set(counterRef, {
          lastNumber: Math.max(existingCounter, 1),
          updatedAt: now,
        });

        if (!idLockSnap.exists()) {
          transaction.set(idLockRef, {
            employeeId: 'DB001',
            uid: params.uid,
            active: true,
            assignedAt: now,
            updatedAt: now,
          });
        }

        const resolvedName = safeName.length >= 2 ? safeName : 'Agency Admin';

        transaction.set(userRef, {
          uid: params.uid,
          employeeId: 'DB001',
          name: resolvedName,
          email: normalizedEmail,
          phoneNumber: '',
          role: 'admin',
          designation: 'Agency Admin',
          status: 'active',
          createdAt: now,
          updatedAt: now,
          createdBy: params.uid,
        });

        transaction.set(this.teamPresenceDoc(params.uid), {
          uid: params.uid,
          employeeId: 'DB001',
          name: resolvedName,
          designation: 'Agency Admin',
          status: 'active',
          todayDateKey: '',
          checkedInAt: null,
          updatedAt: now,
        });
      });

      return await this.getUserProfile(params.uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
};
