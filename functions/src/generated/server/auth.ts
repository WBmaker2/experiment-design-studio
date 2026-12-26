import type { IncomingMessage } from 'node:http';

const TEACHER_MODES = ['code', 'google'] as const;
export type TeacherAuthMode = (typeof TEACHER_MODES)[number];

export interface TeacherIdentity {
  uid: string;
  email: string;
  name: string;
  classroomIds?: string[];
  isMaster?: boolean;
}

export interface TeacherAllowlistEntry {
  email: string;
  name?: string;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
}

/**
 * The Vite dev API uses the legacy teacher confirmation code and no App Check.
 * The Firebase Functions deployment injects a Google/App Check adapter.
 */
export interface StudioAuthAdapter {
  teacherMode: TeacherAuthMode;
  appCheck: boolean;
  /** Throws StudioAuthError when the caller is not an allowlisted teacher. */
  verifyTeacher(req: IncomingMessage): Promise<TeacherIdentity>;
  /** Throws when the App Check token is missing or invalid. */
  verifyAppCheck(token: string): Promise<void>;
  /** Master-only APIs. Only the Google deployment adapter provides these. */
  verifyMaster?: (req: IncomingMessage) => Promise<TeacherIdentity>;
  listMasterEmails?: () => Promise<string[]>;
  listTeacherAllowlist?: () => Promise<TeacherAllowlistEntry[]>;
  saveTeacherAllowlist?: (
    entries: TeacherAllowlistEntry[],
    actorEmail: string,
  ) => Promise<void>;
  onAllowlistChanged?: () => void;
}

export class StudioAuthError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** The verified ID token claims that decide who a teacher is. */
export interface IdTokenClaims {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: unknown;
  firebase: { sign_in_provider: string };
}

/**
 * Reads the account from an already verified ID token. The Firebase project
 * also has email/password sign-in for another app, so only Google counts here.
 */
export function googleAccountFrom(claims: IdTokenClaims): {
  uid: string;
  email: string;
  name: string;
} {
  if (claims.firebase.sign_in_provider !== 'google.com') {
    throw new StudioAuthError(
      403,
      'GOOGLE_ACCOUNT_REQUIRED',
      'Google 계정으로 로그인해 주세요.',
    );
  }
  if (!claims.email || !claims.email_verified) {
    throw new StudioAuthError(
      403,
      'EMAIL_NOT_VERIFIED',
      '이메일이 확인된 Google 계정으로 로그인해 주세요.',
    );
  }
  return {
    uid: claims.uid,
    email: claims.email,
    name: typeof claims.name === 'string' && claims.name.trim() ? claims.name : claims.email,
  };
}

let adapter: StudioAuthAdapter | null = null;

export function configureAuth(next: StudioAuthAdapter | null): void {
  adapter = next;
}

export function authAdapter(): StudioAuthAdapter | null {
  return adapter;
}

export function authStatus(): { teacherMode: TeacherAuthMode; appCheck: boolean } {
  return {
    teacherMode: adapter?.teacherMode ?? 'code',
    appCheck: Boolean(adapter?.appCheck),
  };
}

export function headerValue(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

export function bearerToken(req: IncomingMessage): string | null {
  const header = headerValue(req, 'authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : null;
}

export function appCheckToken(req: IncomingMessage): string | null {
  return headerValue(req, 'x-firebase-appcheck')?.trim() || null;
}

export function asTeacherAuthMode(value: string | undefined): TeacherAuthMode {
  return value === 'google' ? 'google' : 'code';
}
