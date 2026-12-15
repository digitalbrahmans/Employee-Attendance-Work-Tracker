import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { onSnapshot } from 'firebase/firestore';
import { getFirebaseAuth, isFirebaseConfigured, testFirestoreConnection } from '@/src/firebase';
import { fetchServerAuthSession } from '@/src/services/apiClient';
import { firebaseService } from '@/src/services/firebaseService';
import type { UserProfile, UserRole } from '@/src/types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  authReady: boolean;
  isAuthenticating: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithEmail: (email: string, password: string, rememberSession: boolean) => Promise<UserProfile>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Invalid email address or password. Please check your credentials and try again.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/user-disabled':
        return 'This account has been disabled in Firebase Authentication. Contact your Admin.';
      case 'auth/too-many-requests':
        return 'Too many failed sign-in attempts. Please wait a few minutes before trying again.';
      case 'auth/operation-not-allowed':
        return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console.';
      case 'auth/network-request-failed':
        return 'Network error while connecting to Firebase Authentication. Check your connection.';
      default:
        break;
    }
  }
  return error instanceof Error ? error.message : 'Unable to sign in right now.';
}

async function resolveAndValidateUserProfile(
  user: User,
  options?: { sendVerificationIfUnverified?: boolean },
): Promise<UserProfile> {
  if (!user.emailVerified) {
    if (options?.sendVerificationIfUnverified) {
      try {
        await sendEmailVerification(user);
        throw new Error(
          `Your email address is not verified yet. A verification link has been sent to ${user.email ?? 'your inbox'}. Click the link and then sign in again.`,
        );
      } catch (err) {
        if (err instanceof Error && err.message.includes('verification link')) {
          throw err;
        }
      }
    }
    throw new Error(
      'Your email address is not verified. Verify your email before accessing Digital Brahmans.',
    );
  }

  const resolvedProfile = await firebaseService.ensureBootstrappedAdminProfile({
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName,
    emailVerified: user.emailVerified,
  });

  if (!resolvedProfile) {
    throw new Error(
      'Your employee profile has not been provisioned yet. Contact your Digital Brahmans Admin.',
    );
  }

  if (resolvedProfile.status !== 'active') {
    throw new Error('Your account has been deactivated. Contact your Digital Brahmans Admin.');
  }

  // Verify token with backend middleware (non-fatal if offline, enforces 401/403 when server is reached).
  const token = await user.getIdToken();
  await fetchServerAuthSession(token);

  return resolvedProfile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const resolvedUidRef = useRef<string | null>(null);
  const manualLoginInProgressRef = useRef<boolean>(false);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  useEffect(() => {
    void testFirestoreConnection();

    if (!isFirebaseConfigured()) {
      setAuthReady(true);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        resolvedUidRef.current = null;
        setFirebaseUser(null);
        setProfile(null);
        setAuthReady(true);
        return;
      }

      if (manualLoginInProgressRef.current) {
        return;
      }

      if (resolvedUidRef.current === user.uid && profile !== null) {
        setFirebaseUser(user);
        setAuthReady(true);
        return;
      }

      try {
        const validProfile = await resolveAndValidateUserProfile(user);
        resolvedUidRef.current = user.uid;
        setFirebaseUser(user);
        setProfile(validProfile);
        setAuthError(null);
      } catch (error) {
        resolvedUidRef.current = null;
        setFirebaseUser(null);
        setProfile(null);
        setAuthError(error instanceof Error ? error.message : 'Unable to validate account session.');
        try {
          await signOut(auth);
        } catch {
          // Ignore sign-out cleanup error.
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !isFirebaseConfigured()) {
      return;
    }

    const auth = getFirebaseAuth();
    const uid = firebaseUser.uid;
    const unsubscribeProfile = onSnapshot(
      firebaseService.userDoc(uid),
      (snapshot) => {
        if (!snapshot.exists()) {
          resolvedUidRef.current = null;
          setFirebaseUser(null);
          setProfile(null);
          setAuthError('Your employee profile is no longer available. Contact your Digital Brahmans Admin.');
          if (auth) {
            void signOut(auth).catch(() => {});
          }
          return;
        }

        const nextProfile = snapshot.data();
        if (nextProfile.status !== 'active') {
          resolvedUidRef.current = null;
          setFirebaseUser(null);
          setProfile(null);
          setAuthError('Your account has been deactivated. Contact your Digital Brahmans Admin.');
          if (auth) {
            void signOut(auth).catch(() => {});
          }
          return;
        }

        setProfile(nextProfile);
      },
      () => {
        // Ignore transient listener disconnects; route guards and Firestore rules remain active.
      },
    );

    return () => {
      unsubscribeProfile();
    };
  }, [authReady, firebaseUser?.uid]);

  const loginWithEmail = useCallback(
    async (email: string, password: string, rememberSession: boolean): Promise<UserProfile> => {
      const auth = getFirebaseAuth();
      if (!auth) {
        const message = 'Firebase Authentication is not configured.';
        setAuthError(message);
        throw new Error(message);
      }

      setIsAuthenticating(true);
      setAuthError(null);
      manualLoginInProgressRef.current = true;

      try {
        await setPersistence(
          auth,
          rememberSession ? browserLocalPersistence : browserSessionPersistence,
        );

        const credential = await signInWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password,
        );

        const validProfile = await resolveAndValidateUserProfile(credential.user, {
          sendVerificationIfUnverified: true,
        });
        resolvedUidRef.current = credential.user.uid;
        setFirebaseUser(credential.user);
        setProfile(validProfile);
        setAuthReady(true);
        return validProfile;
      } catch (error) {
        resolvedUidRef.current = null;
        setFirebaseUser(null);
        setProfile(null);
        if (auth.currentUser) {
          try {
            await signOut(auth);
          } catch {
            // Ignore cleanup failure.
          }
        }
        const message = mapFirebaseAuthError(error);
        setAuthError(message);
        throw new Error(message);
      } finally {
        manualLoginInProgressRef.current = false;
        setIsAuthenticating(false);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    resolvedUidRef.current = null;
    setFirebaseUser(null);
    setProfile(null);
    setAuthError(null);
    if (auth) {
      await signOut(auth);
    }
  }, []);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!firebaseUser) {
      return null;
    }
    return firebaseUser.getIdToken();
  }, [firebaseUser]);

  const role: UserRole | null = profile?.role ?? null;

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      role,
      authReady,
      isAuthenticating,
      authError,
      clearAuthError,
      loginWithEmail,
      logout,
      getIdToken,
    }),
    [
      firebaseUser,
      profile,
      role,
      authReady,
      isAuthenticating,
      authError,
      clearAuthError,
      loginWithEmail,
      logout,
      getIdToken,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
