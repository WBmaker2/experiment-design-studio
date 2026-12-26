import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
  type UserCredential,
} from 'firebase/auth';
import {
  ReCaptchaEnterpriseProvider,
  getToken,
  initializeAppCheck,
  type AppCheck,
} from 'firebase/app-check';

/**
 * Firebase Web config and the reCAPTCHA Enterprise site key are public values.
 * They can be overridden per environment with VITE_FIREBASE_* variables.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'AIzaSyBIWKT7q0Fk8Ac_EITrqpKK56eK_fzHNs4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'experiment-design-studio.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'experiment-design-studio',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'experiment-design-studio.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '638775074309',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '1:638775074309:web:26d756d9d3efda8e79c66c',
};

const appCheckSiteKey =
  import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY ?? '6LdFvzsuAAAAAHvHBFJKQhi7BniRaVs32gSKeqiH';

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firebaseAppCheck: AppCheck | null = null;
let appCheckTokenCache: { token: string; expiresAt: number } | null = null;

export function firebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

function app(): FirebaseApp {
  if (firebaseApp) return firebaseApp;
  firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return firebaseApp;
}

export function auth(): Auth {
  if (!firebaseAuth) firebaseAuth = getAuth(app());
  return firebaseAuth;
}

function ensureAppCheck(): AppCheck | null {
  if (firebaseAppCheck) return firebaseAppCheck;
  if (!appCheckSiteKey) return null;
  if (typeof window === 'undefined') return null;
  // Local dev uses the Vite API without App Check. Production domains only.
  if (['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)) return null;
  firebaseAppCheck = initializeAppCheck(app(), {
    provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
  return firebaseAppCheck;
}

export function currentFirebaseUser(): User | null {
  try {
    return auth().currentUser;
  } catch {
    return null;
  }
}

export function waitForFirebaseUser(): Promise<User | null> {
  if (!firebaseConfigured()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const unsubscribe = onAuthStateChanged(auth(), (user) => {
      if (settled) return;
      settled = true;
      unsubscribe();
      resolve(user);
    });
  });
}

export async function firebaseIdToken(forceRefresh = false): Promise<string | null> {
  const user = currentFirebaseUser();
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function firebaseAppCheckToken(): Promise<string | null> {
  const check = ensureAppCheck();
  if (!check) return null;
  if (appCheckTokenCache && appCheckTokenCache.expiresAt - 60_000 > Date.now()) {
    return appCheckTokenCache.token;
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await getToken(check, false);
      appCheckTokenCache = {
        token: result.token,
        expiresAt: Date.now() + 30 * 60 * 1000,
      };
      return result.token;
    } catch {
      // reCAPTCHA may still be loading after a hard refresh. Try again briefly.
      await new Promise((resolve) => window.setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  return null;
}

/** On a shared PC the session lives in this tab only and ends when it closes. */
export async function signInTeacherWithGoogle(sharedPc: boolean): Promise<UserCredential> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  // Not awaited before the popup: browsers block popups that open after a wait.
  const persistence = setPersistence(
    auth(),
    sharedPc ? browserSessionPersistence : browserLocalPersistence,
  );
  persistence.catch(() => undefined);
  const credential = await signInWithPopup(auth(), provider);
  try {
    await persistence;
  } catch (error) {
    // Never leave a shared PC signed in because the setting could not be applied.
    await signOutFirebase();
    throw error;
  }
  return credential;
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(auth());
  } catch {
    // The user may already be signed out.
  }
}

export function firebaseAuthErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code: unknown }).code);
  }
  return '';
}
