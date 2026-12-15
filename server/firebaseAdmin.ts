import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

let cachedAdminApp: App | null = null;

export function getFirebaseProjectId(): string | null {
  const projectId = (
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    ''
  ).trim();
  if (!projectId || projectId === 'remixed-project-id' || projectId.startsWith('your-')) {
    return null;
  }
  return projectId;
}

export function getFirebaseDatabaseId(): string {
  const dbId = (process.env.VITE_FIREBASE_DATABASE_ID || '(default)').trim();
  return dbId || '(default)';
}

/**
 * Initializes Firebase Admin with projectId only for stateless ID token verification.
 * Privileged Auth/Firestore Admin SDK calls remain disabled unless runtime IAM permissions are verified.
 */
export function getFirebaseAdminApp(): App | null {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    return null;
  }
  if (!cachedAdminApp) {
    cachedAdminApp = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  }
  return cachedAdminApp;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const app = getFirebaseAdminApp();
  if (!app) {
    throw new Error('Firebase project is not configured on the server.');
  }
  return getAuth(app).verifyIdToken(idToken);
}
