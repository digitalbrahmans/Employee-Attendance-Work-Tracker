export {
  firebaseConfig,
  getMissingFirebaseEnvVars,
  isFirebaseConfigured,
  type FirebaseClientConfig,
} from '@/src/firebase/config';
export {
  getFirebaseApp,
  getFirebaseAuth,
  getFirestoreDb,
  testFirestoreConnection,
  getFirebaseClientStatus,
  type FirebaseClientStatus,
} from '@/src/firebase/client';
export {
  OperationType,
  handleFirestoreError,
  type FirestoreErrorInfo,
} from '@/src/firebase/firestoreErrors';
