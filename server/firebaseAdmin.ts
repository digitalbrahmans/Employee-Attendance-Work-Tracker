import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

let cachedAdminApp: App | null = null;

function isUsableValue(val: string | undefined, placeholders: string[]): string | null {
  const trimmed = (val || '').trim();
  if (!trimmed || trimmed.startsWith('your-') || placeholders.includes(trimmed)) {
    return null;
  }
  return trimmed;
}

export function getFirebaseProjectId(): string | null {
  return (
    isUsableValue(process.env.VITE_FIREBASE_PROJECT_ID, ['remixed-project-id']) ||
    isUsableValue(process.env.GOOGLE_CLOUD_PROJECT, ['remixed-project-id']) ||
    null
  );
}

export function getFirebaseDatabaseId(): string {
  return (
    isUsableValue(process.env.VITE_FIREBASE_DATABASE_ID, ['remixed-firestore-database-id']) ||
    '(default)'
  );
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
