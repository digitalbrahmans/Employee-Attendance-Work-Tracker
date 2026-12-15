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

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: (rawEnv.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: (rawEnv.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
  projectId: (rawEnv.VITE_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: (rawEnv.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
  messagingSenderId: (rawEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  appId: (rawEnv.VITE_FIREBASE_APP_ID || '').trim(),
  firestoreDatabaseId: (rawEnv.VITE_FIREBASE_DATABASE_ID || '(default)').trim() || '(default)',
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
