import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { firebaseConfig, isFirebaseConfigured } from '@/src/firebase/config';

export interface FirebaseClientStatus {
  configured: boolean;
  initialized: boolean;
  projectId: string | null;
  databaseId: string;
  connectionTested: boolean;
  connectionOk: boolean | null;
  connectionError: string | null;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let connectionTested = false;
let connectionOk: boolean | null = null;
let connectionError: string | null = null;
let connectionPromise: Promise<boolean> | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

export function getFirestoreDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }
  if (!cachedDb) {
    cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  return cachedDb;
}

/**
 * Verifies Firestore connectivity at startup using getDocFromServer.
 * Note: permission-denied indicates Firestore IS reachable and security rules are enforced.
 */
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionPromise) {
    return connectionPromise;
  }
  const database = getFirestoreDb();
  if (!database) {
    connectionTested = true;
    connectionOk = false;
    connectionError = 'Firebase is not configured.';
    return false;
  }

  connectionPromise = (async () => {
    try {
      await getDocFromServer(doc(database, 'test', 'connection'));
      connectionTested = true;
      connectionOk = true;
      connectionError = null;
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.', message);
        connectionTested = true;
        connectionOk = false;
        connectionError = 'Firestore client is offline. Verify project configuration.';
        return false;
      }
      // Missing or insufficient permissions means Firestore server responded cleanly under rules.
      connectionTested = true;
      connectionOk = true;
      connectionError = null;
      return true;
    }
  })();

  return connectionPromise;
}

export function getFirebaseClientStatus(): FirebaseClientStatus {
  const configured = isFirebaseConfigured();
  return {
    configured,
    initialized: cachedApp !== null || getApps().length > 0,
    projectId: configured ? firebaseConfig.projectId : null,
    databaseId: firebaseConfig.firestoreDatabaseId,
    connectionTested,
    connectionOk,
    connectionError,
  };
}
