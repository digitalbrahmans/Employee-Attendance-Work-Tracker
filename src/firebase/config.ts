import appletFirebaseConfig from '@/firebase-applet-config.json';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId: string;
}

const rawEnv = import.meta.env;

function pickEnvOnly(envVal: string | undefined): string {
  const trimmedEnv = (envVal || '').trim();
  if (
    trimmedEnv &&
    !trimmedEnv.startsWith('your-') &&
    trimmedEnv !== 'remixed-project-id' &&
    trimmedEnv !== 'remixed-firestore-database-id'
  ) {
    return trimmedEnv;
  }
  return '';
}

function pickConfigValue(envVal: string | undefined, appletVal: string | undefined): string {
  return pickEnvOnly(envVal) || (appletVal || '').trim();
}

const hasExplicitEnvProject = Boolean(pickEnvOnly(rawEnv.VITE_FIREBASE_PROJECT_ID));
const explicitEnvDbId = pickEnvOnly(rawEnv.VITE_FIREBASE_DATABASE_ID);

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: pickConfigValue(rawEnv.VITE_FIREBASE_API_KEY, appletFirebaseConfig.apiKey),
  authDomain: pickConfigValue(rawEnv.VITE_FIREBASE_AUTH_DOMAIN, appletFirebaseConfig.authDomain),
  projectId: pickConfigValue(rawEnv.VITE_FIREBASE_PROJECT_ID, appletFirebaseConfig.projectId),
  storageBucket: pickConfigValue(
    rawEnv.VITE_FIREBASE_STORAGE_BUCKET,
    appletFirebaseConfig.storageBucket,
  ),
  messagingSenderId: pickConfigValue(
    rawEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appletFirebaseConfig.messagingSenderId,
  ),
  appId: pickConfigValue(rawEnv.VITE_FIREBASE_APP_ID, appletFirebaseConfig.appId),
  firestoreDatabaseId:
    (hasExplicitEnvProject && explicitEnvDbId) ||
    (explicitEnvDbId && explicitEnvDbId !== '(default)' ? explicitEnvDbId : '') ||
    (appletFirebaseConfig.firestoreDatabaseId || '').trim() ||
    explicitEnvDbId ||
    '(default)',
};

const PLACEHOLDER_PREFIX = 'your-';
const REMIX_PLACEHOLDER_PROJECT = 'remixed-project-id';

const REQUIRED_CLIENT_ENV_MAP: Array<{ key: string; value: string }> = [
  { key: 'VITE_FIREBASE_API_KEY', value: firebaseConfig.apiKey },
  { key: 'VITE_FIREBASE_AUTH_DOMAIN', value: firebaseConfig.authDomain },
  { key: 'VITE_FIREBASE_PROJECT_ID', value: firebaseConfig.projectId },
  { key: 'VITE_FIREBASE_APP_ID', value: firebaseConfig.appId },
];

export function getMissingFirebaseEnvVars(): string[] {
  return REQUIRED_CLIENT_ENV_MAP.filter(
    ({ value }) =>
      !value ||
      value.startsWith(PLACEHOLDER_PREFIX) ||
      value === REMIX_PLACEHOLDER_PROJECT,
  ).map(({ key }) => key);
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvVars().length === 0;
}
