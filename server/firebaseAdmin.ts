import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

let cachedAdminApp: App | null = null;

interface AppletFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readAppletFirebaseConfig(): AppletFirebaseConfig {
  const candidates = [
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const configPath of candidates) {
    try {
      if (fs.existsSync(configPath)) {
        const raw = fs.readFileSync(configPath, 'utf8');
        return JSON.parse(raw) as AppletFirebaseConfig;
      }
    } catch {
      // Try next candidate path.
    }
  }
  return {};
}

function isUsableValue(val: string | undefined, placeholders: string[]): string | null {
  const trimmed = (val || '').trim();
  if (!trimmed || trimmed.startsWith('your-') || placeholders.includes(trimmed)) {
    return null;
  }
  return trimmed;
}

export function getFirebaseProjectId(): string | null {
  const appletConfig = readAppletFirebaseConfig();
  return (
    isUsableValue(process.env.VITE_FIREBASE_PROJECT_ID, ['remixed-project-id']) ||
    isUsableValue(process.env.GOOGLE_CLOUD_PROJECT, ['remixed-project-id']) ||
    isUsableValue(appletConfig.projectId, ['remixed-project-id']) ||
    null
  );
}

export function getFirebaseDatabaseId(): string {
  const appletConfig = readAppletFirebaseConfig();
  const explicitProject = isUsableValue(process.env.VITE_FIREBASE_PROJECT_ID, ['remixed-project-id']);
  const envDbId = isUsableValue(process.env.VITE_FIREBASE_DATABASE_ID, [
    'remixed-firestore-database-id',
  ]);
  if (explicitProject && envDbId) {
    return envDbId;
  }
  return (
    (envDbId && envDbId !== '(default)' ? envDbId : null) ||
    isUsableValue(appletConfig.firestoreDatabaseId, ['remixed-firestore-database-id']) ||
    envDbId ||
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
