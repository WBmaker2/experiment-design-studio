import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { CLASSROOMS } from './generated/src/data/studio';
import {
  bearerToken,
  configureAuth,
  StudioAuthError,
  type TeacherIdentity,
} from './generated/server/auth';
import { configureStorage } from './generated/server/store';
import { handleStudioApi } from './generated/server/studioApi';
import { createFirestoreStorage } from './firestoreStore';

// Pilot deployment revision: 2026-12-01 (clean seed, Google auth, App Check).
// Cloud-only security switches. The Vite dev server keeps the legacy code login.
process.env.STUDIO_GOOGLE_AUTH = '1';
process.env.STUDIO_ALLOW_RESET = '0';

initializeApp();

const firestore = getFirestore();
const allowlistRef = firestore.doc('system/teacherAllowlist');

const ALLOWLIST_TTL_MS = 5 * 60 * 1000;
let allowlistCache: { emails: Set<string>; loadedAt: number } | null = null;

async function allowedTeacherEmails(): Promise<Set<string>> {
  if (allowlistCache && Date.now() - allowlistCache.loadedAt < ALLOWLIST_TTL_MS) {
    return allowlistCache.emails;
  }
  const snapshot = await allowlistRef.get();
  const raw = snapshot.exists ? snapshot.get('emails') : [];
  const emails = new Set<string>(
    Array.isArray(raw)
      ? raw
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean)
      : [],
  );
  allowlistCache = { emails, loadedAt: Date.now() };
  return emails;
}

const appCheckCache = new Map<string, number>();
const APP_CHECK_CACHE_LIMIT = 500;

function appCheckCacheKey(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function verifyTeacher(req: Parameters<typeof bearerToken>[0]): Promise<TeacherIdentity> {
  const token = bearerToken(req);
  if (!token) {
    throw new StudioAuthError(401, 'TEACHER_LOGIN_REQUIRED', 'Google로 로그인해 주세요.');
  }
  let decoded;
  try {
    decoded = await getAuth().verifyIdToken(token);
  } catch {
    throw new StudioAuthError(
      401,
      'INVALID_ID_TOKEN',
      '로그인 정보가 만료됐어요. 다시 로그인해 주세요.',
    );
  }
  if (!decoded.email || !decoded.email_verified) {
    throw new StudioAuthError(
      403,
      'EMAIL_NOT_VERIFIED',
      '이메일이 확인된 Google 계정으로 로그인해 주세요.',
    );
  }
  const email = decoded.email.toLowerCase();
  const allowed = await allowedTeacherEmails();
  if (!allowed.has(email)) {
    throw new StudioAuthError(
      403,
      'TEACHER_NOT_ALLOWED',
      `${decoded.email} 계정은 교사 허용 목록에 없어요. 학교 관리자에게 추가를 요청해 주세요.`,
    );
  }
  return {
    uid: decoded.uid,
    email: decoded.email,
    name: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name : decoded.email,
    classroomIds: CLASSROOMS.map((item) => item.id),
  };
}

async function verifyAppCheck(token: string): Promise<void> {
  const key = appCheckCacheKey(token);
  const cachedUntil = appCheckCache.get(key);
  if (cachedUntil && cachedUntil > Date.now()) return;
  const decoded = await getAppCheck().verifyToken(token);
  const expiresAt = decoded.token.exp * 1000;
  if (appCheckCache.size >= APP_CHECK_CACHE_LIMIT) {
    const now = Date.now();
    for (const [entryKey, until] of appCheckCache) {
      if (until <= now) appCheckCache.delete(entryKey);
    }
    if (appCheckCache.size >= APP_CHECK_CACHE_LIMIT) appCheckCache.clear();
  }
  appCheckCache.set(key, Math.min(expiresAt, Date.now() + 30 * 60 * 1000));
}

configureAuth({
  teacherMode: 'google',
  appCheck: true,
  verifyTeacher,
  verifyAppCheck,
});

/**
 * Pilot Firebase adapter.
 *
 * The dev Vite API persists `.data/studio.json`. In production this adapter
 * stores each entity in its own Firestore collection. The Admin SDK bypasses
 * client security rules because the browser never talks to Firestore directly.
 */
configureStorage(createFirestoreStorage(firestore));
console.log('[studio-api] Firestore collection storage enabled');

export const studioApi = onRequest(
  {
    region: 'asia-northeast3',
    timeoutSeconds: 120,
    memory: '512MiB',
    maxInstances: 10,
    secrets: ['OPENCODE_API_KEY', 'STUDIO_TEACHER_CODE'],
  },
  async (req, res) => {
    await handleStudioApi(req, res);
  },
);
