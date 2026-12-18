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

function readEnvValue(envVal: string | undefined): string {
  const trimmed = (envVal || '').trim();
  if (
    !trimmed ||
    trimmed.startsWith('your-') ||
    trimmed === 'remixed-project-id' ||
    trimmed === 'remixed-firestore-database-id'
  ) {
    return '';
  }
  return trimmed;
}

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: readEnvValue(rawEnv.VITE_FIREBASE_API_KEY),
  authDomain: readEnvValue(rawEnv.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: readEnvValue(rawEnv.VITE_FIREBASE_PROJECT_ID),
  storageBucket: readEnvValue(rawEnv.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: readEnvValue(rawEnv.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: readEnvValue(rawEnv.VITE_FIREBASE_APP_ID),
  firestoreDatabaseId: readEnvValue(rawEnv.VITE_FIREBASE_DATABASE_ID) || '(default)',
};

const REQUIRED_CLIENT_ENV_MAP: Array<{ key: string; value: string }> = [
  { key: 'VITE_FIREBASE_API_KEY', value: firebaseConfig.apiKey },
  { key: 'VITE_FIREBASE_AUTH_DOMAIN', value: firebaseConfig.authDomain },
  { key: 'VITE_FIREBASE_PROJECT_ID', value: firebaseConfig.projectId },
  { key: 'VITE_FIREBASE_APP_ID', value: firebaseConfig.appId },
];

export function getMissingFirebaseEnvVars(): string[] {
  return REQUIRED_CLIENT_ENV_MAP.filter(({ value }) => !value).map(({ key }) => key);
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvVars().length === 0;
}
