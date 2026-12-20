import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { CLASSROOMS } from './generated/src/data/studio';
import { configureAiKeyStore } from './generated/server/aiKeys';
import {
  bearerToken,
  configureAuth,
  StudioAuthError,
  type TeacherAllowlistEntry,
  type TeacherIdentity,
} from './generated/server/auth';
import { configureStorage } from './generated/server/store';
import { handleStudioApi } from './generated/server/studioApi';
import { createFirestoreAiKeyStore } from './firestoreAiKeys';
import { createFirestoreStorage } from './firestoreStore';

// Pilot deployment revision: 2026-12-01 (clean seed, Google auth, App Check).
// Cloud-only security switches. The Vite dev server keeps the legacy code login.
process.env.STUDIO_GOOGLE_AUTH = '1';
process.env.STUDIO_ALLOW_RESET = '0';

initializeApp();

const firestore = getFirestore();
const allowlistRef = firestore.doc('system/teacherAllowlist');
const mastersRef = firestore.doc('system/masterUsers');

const ALLOWLIST_TTL_MS = 5 * 60 * 1000;
let allowlistCache: { emails: Set<string>; loadedAt: number } | null = null;
let masterCache: { emails: Set<string>; loadedAt: number } | null = null;

async function teacherAllowlistEntries(): Promise<TeacherAllowlistEntry[]> {
  const snapshot = await allowlistRef.get();
  if (!snapshot.exists) return [];
  const rawEntries = snapshot.get('entries');
  if (Array.isArray(rawEntries)) {
    return rawEntries
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => ({
        email: typeof item.email === 'string' ? item.email.trim().toLowerCase() : '',
        name: typeof item.name === 'string' ? item.name : undefined,
        note: typeof item.note === 'string' ? item.note : undefined,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined,
        createdBy: typeof item.createdBy === 'string' ? item.createdBy : undefined,
      }))
      .filter((item) => Boolean(item.email));
  }
  const raw = snapshot.get('emails');
  return Array.isArray(raw)
    ? raw
        .filter((item): item is string => typeof item === 'string')
        .map((email) => ({ email: email.trim().toLowerCase() }))
        .filter((item) => Boolean(item.email))
    : [];
}

async function allowedTeacherEmails(): Promise<Set<string>> {
  if (allowlistCache && Date.now() - allowlistCache.loadedAt < ALLOWLIST_TTL_MS) {
    return allowlistCache.emails;
  }
  const entries = await teacherAllowlistEntries();
  const emails = new Set(entries.map((entry) => entry.email.toLowerCase()));
  allowlistCache = { emails, loadedAt: Date.now() };
  return emails;
}

async function masterEmails(): Promise<Set<string>> {
  if (masterCache && Date.now() - masterCache.loadedAt < ALLOWLIST_TTL_MS) {
    return masterCache.emails;
  }
  const snapshot = await mastersRef.get();
  const stored = snapshot.exists ? snapshot.get('emails') : [];
  const envMasters = (process.env.STUDIO_MASTER_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const emails = new Set<string>([
    ...envMasters,
    ...(Array.isArray(stored)
      ? stored
          .filter((item): item is string => typeof item === 'string')
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean)
      : []),
  ]);
  masterCache = { emails, loadedAt: Date.now() };
  return emails;
}

async function verifyMaster(req: Parameters<typeof bearerToken>[0]): Promise<TeacherIdentity> {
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
  const masters = await masterEmails();
  if (!masters.has(email)) {
    throw new StudioAuthError(
      403,
      'ADMIN_ONLY',
      `${decoded.email} 계정은 마스터 관리자가 아니에요.`,
    );
  }
  return {
    uid: decoded.uid,
    email: decoded.email,
    name: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name : decoded.email,
    classroomIds: CLASSROOMS.map((item) => item.id),
    isMaster: true,
  };
}

async function saveTeacherAllowlist(
  entries: TeacherAllowlistEntry[],
  actorEmail: string,
): Promise<void> {
  const now = new Date().toISOString();
  const normalized = entries
    .map((entry) => ({ ...entry, email: entry.email.trim().toLowerCase() }))
    .filter((entry) => Boolean(entry.email))
    .sort((a, b) => a.email.localeCompare(b.email));
  // Firestore rejects undefined values inside the entries array.
  const cleanEntries = JSON.parse(JSON.stringify(normalized)) as TeacherAllowlistEntry[];
  await allowlistRef.set({
    emails: normalized.map((entry) => entry.email),
    entries: cleanEntries,
    updatedAt: now,
    updatedBy: actorEmail,
  });
  allowlistCache = {
    emails: new Set(normalized.map((entry) => entry.email)),
    loadedAt: Date.now(),
  };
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
  const isMaster = (await masterEmails()).has(email);
  if (!isMaster) {
    const allowed = await allowedTeacherEmails();
    if (!allowed.has(email)) {
      throw new StudioAuthError(
        403,
        'TEACHER_NOT_ALLOWED',
        `${decoded.email} 계정은 교사 허용 목록에 없어요. 학교 관리자에게 추가를 요청해 주세요.`,
      );
    }
  }
  return {
    uid: decoded.uid,
    email: decoded.email,
    name: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name : decoded.email,
    classroomIds: CLASSROOMS.map((item) => item.id),
    isMaster,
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
  verifyMaster,
  listMasterEmails: async () => [...(await masterEmails())].sort(),
  listTeacherAllowlist: teacherAllowlistEntries,
  saveTeacherAllowlist,
  onAllowlistChanged: () => {
    allowlistCache = null;
  },
});

/**
 * Pilot Firebase adapter.
 *
 * The dev Vite API persists `.data/studio.json`. In production this adapter
 * stores each entity in its own Firestore collection. The Admin SDK bypasses
 * client security rules because the browser never talks to Firestore directly.
 */
configureStorage(createFirestoreStorage(firestore));
configureAiKeyStore(createFirestoreAiKeyStore(firestore));
console.log('[studio-api] Firestore collection storage enabled');
console.log('[studio-api] BYOK Gemini API key vault enabled');

export const studioApi = onRequest(
  {
    region: 'asia-northeast3',
    timeoutSeconds: 120,
    memory: '512MiB',
    maxInstances: 10,
    secrets: ['STUDIO_AI_KEY_ENCRYPTION_KEY'],
  },
  async (req, res) => {
    await handleStudioApi(req, res);
  },
);
