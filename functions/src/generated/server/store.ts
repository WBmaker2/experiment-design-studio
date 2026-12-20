import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AuditLog,
  DesignSession,
  ExperimentTemplate,
  StudentProfile,
  TemplateAssignment,
} from '../src/types';
import { nowIso, uid } from '../src/lib/utils';

export interface TeacherRecord {
  uid: string;
  email: string;
  name: string;
  classroomIds: string[];
  isMaster?: boolean;
}

export interface TokenRecord {
  role: 'student' | 'teacher';
  uid: string;
  createdAt: string;
}

export interface AiUsageRecord {
  id: string;
  date: string;
  uid: string;
  role: 'student' | 'teacher';
  task: string;
  calls: number;
  inputTokens?: number;
  outputTokens?: number;
  thoughtTokens?: number;
  listCostUsd?: number;
  allowanceUsd?: number;
  provider?: 'gemini';
  classroomId?: string;
  createdAt: string;
}

export interface StudioDatabase {
  version: 1;
  students: Record<string, StudentProfile>;
  teachers: Record<string, TeacherRecord>;
  tokens: Record<string, TokenRecord>;
  sessions: DesignSession[];
  customTemplates: ExperimentTemplate[];
  assignments: TemplateAssignment[];
  auditLogs: AuditLog[];
  aiUsage: AiUsageRecord[];
  retentionDays: number;
  createdAt: string;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'studio.json');

export interface StorageAdapter {
  read(): Promise<StudioDatabase | null>;
  write(db: StudioDatabase): Promise<void>;
  /** Optional cache TTL for multi-instance stores. Omit to cache for the process lifetime. */
  cacheTtlMs?: number;
}

let cache: StudioDatabase | null = null;
let cacheAt = 0;
let writeQueue: Promise<void> = Promise.resolve();
let adapter: StorageAdapter | null = null;

/**
 * The local Vite API uses JSON files. The Firebase Functions deployment calls
 * configureStorage() once with a Firestore-backed adapter before handling requests.
 */
export function configureStorage(next: StorageAdapter): void {
  adapter = next;
  cache = null;
  cacheAt = 0;
}

function seed(): StudioDatabase {
  return {
    version: 1,
    students: {},
    teachers: {},
    tokens: {},
    sessions: [],
    customTemplates: [],
    assignments: [],
    auditLogs: [],
    aiUsage: [],
    retentionDays: 30,
    createdAt: nowIso(),
  };
}

function normalize(raw: Partial<StudioDatabase> | null): StudioDatabase {
  return {
    ...seed(),
    ...(raw ?? {}),
    version: 1,
    sessions: Array.isArray(raw?.sessions) ? raw.sessions : [],
    customTemplates: Array.isArray(raw?.customTemplates) ? raw.customTemplates : [],
    assignments: Array.isArray(raw?.assignments) ? raw.assignments : [],
    auditLogs: Array.isArray(raw?.auditLogs) ? raw.auditLogs : [],
    aiUsage: Array.isArray(raw?.aiUsage) ? raw.aiUsage : [],
  };
}

export async function loadDatabase(): Promise<StudioDatabase> {
  const ttl = adapter?.cacheTtlMs ?? 0;
  if (cache && (!ttl || Date.now() - cacheAt < ttl)) return cache;
  try {
    if (adapter) {
      cache = normalize(await adapter.read());
      cacheAt = Date.now();
      return cache;
    }
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    cache = normalize(JSON.parse(raw) as Partial<StudioDatabase>);
    cacheAt = Date.now();
    return cache;
  } catch {
    cache = seed();
    await saveDatabase(cache);
    return cache;
  }
}

async function persist(db: StudioDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, DATA_FILE);
}

export async function saveDatabase(db: StudioDatabase): Promise<void> {
  cache = db;
  cacheAt = Date.now();
  writeQueue = writeQueue
    .then(() => (adapter ? adapter.write(db) : persist(db)))
    .catch((error) => {
      console.error('[studio-api] failed to persist database', error);
    });
  await writeQueue;
}

export async function resetDatabase(): Promise<StudioDatabase> {
  const db = seed();
  await saveDatabase(db);
  return db;
}

export async function issueToken(
  db: StudioDatabase,
  role: 'student' | 'teacher',
  accountUid: string,
): Promise<string> {
  const token = uid(`tok_${role}_`);
  db.tokens[token] = { role, uid: accountUid, createdAt: nowIso() };
  // Keep only the latest 20 tokens per account so the dev store does not grow forever.
  const accountTokens = Object.entries(db.tokens)
    .filter(([, value]) => value.uid === accountUid)
    .sort(([, a], [, b]) => b.createdAt.localeCompare(a.createdAt));
  for (const [oldToken] of accountTokens.slice(20)) {
    delete db.tokens[oldToken];
  }
  return token;
}

export function resolveToken(
  db: StudioDatabase,
  token: string | undefined,
  role: 'student' | 'teacher',
): TokenRecord | null {
  if (!token) return null;
  const record = db.tokens[token];
  if (!record || record.role !== role) return null;
  return record;
}

export function appendAudit(
  db: StudioDatabase,
  entry: Omit<AuditLog, 'id' | 'createdAt'>,
): void {
  db.auditLogs.unshift({
    ...entry,
    id: uid('audit_'),
    createdAt: nowIso(),
  });
  db.auditLogs = db.auditLogs.slice(0, 500);
}

export function recordAiUsage(
  db: StudioDatabase,
  entry: Omit<AiUsageRecord, 'id' | 'createdAt'>,
): void {
  const today = new Date().toISOString().slice(0, 10);
  const existing = db.aiUsage.find(
    (item) => item.date === today && item.uid === entry.uid && item.task === entry.task,
  );
  if (existing) {
    existing.calls += entry.calls;
    existing.inputTokens = (existing.inputTokens ?? 0) + (entry.inputTokens ?? 0);
    existing.outputTokens = (existing.outputTokens ?? 0) + (entry.outputTokens ?? 0);
    existing.thoughtTokens = (existing.thoughtTokens ?? 0) + (entry.thoughtTokens ?? 0);
    existing.listCostUsd = (existing.listCostUsd ?? 0) + (entry.listCostUsd ?? 0);
    existing.allowanceUsd = (existing.allowanceUsd ?? 0) + (entry.allowanceUsd ?? 0);
    existing.provider = entry.provider ?? existing.provider;
    existing.classroomId = entry.classroomId ?? existing.classroomId;
    return;
  }
  db.aiUsage.unshift({
    ...entry,
    id: uid('ai_'),
    createdAt: nowIso(),
  });
  db.aiUsage = db.aiUsage.slice(0, 1000);
}

export function clientSessionsForStudent(db: StudioDatabase, uidValue: string): DesignSession[] {
  return db.sessions
    .filter((session) => session.studentUid === uidValue)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function clientSessionsForTeacher(db: StudioDatabase): DesignSession[] {
  return db.sessions.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function auditForClient(db: StudioDatabase): AuditLog[] {
  return db.auditLogs.slice(0, 100);
}

export { DATA_FILE };
