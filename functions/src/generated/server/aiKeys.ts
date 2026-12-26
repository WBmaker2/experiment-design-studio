import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_PROVIDER = 'gemini' as const;

export interface AiKeyStatus {
  connected: boolean;
  provider: typeof GEMINI_PROVIDER;
  model: string;
  /** Server-only fingerprint used to keep one key on one teacher account. */
  keyFingerprint?: string;
  last4?: string;
  classrooms: string[];
  ownerEmail?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AiKeyConnection extends AiKeyStatus {
  apiKey: string;
  ownerUid: string;
  ownerEmail: string;
}

export interface EncryptedAiKeyRecord {
  ciphertext: string;
  iv: string;
  tag: string;
  /** SHA-256 of the API key. Used to keep one key on one teacher account. */
  keyFingerprint?: string;
  last4: string;
  provider: typeof GEMINI_PROVIDER;
  model: string;
  ownerEmail: string;
  classroomIds: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Records made by the removed Gemini-key login (2026-12-20 to 2026-12-26) use
 * a `key_` uid. Nobody can sign in as them, so their keys are never used and
 * they do not hold on to a classroom.
 */
export function isLegacyKeyOwner(uid: string): boolean {
  return uid.startsWith('key_');
}

export interface SaveAiKeyInput {
  uid: string;
  email: string;
  apiKey: string;
  classroomIds: string[];
}

export interface AiKeyStore {
  getTeacherStatus(uid: string): Promise<AiKeyStatus | null>;
  findTeacherUidByFingerprint(fingerprint: string): Promise<string | null>;
  saveTeacherKey(input: SaveAiKeyInput): Promise<AiKeyStatus>;
  deleteTeacherKey(uid: string): Promise<void>;
  getClassroomStatus(classroomId: string): Promise<AiKeyStatus | null>;
  resolveClassroomKey(classroomId: string): Promise<AiKeyConnection | null>;
}

export class AiKeyStoreError extends Error {
  code: 'AI_KEY_CONFLICT' | 'AI_KEY_STORAGE';

  constructor(code: AiKeyStoreError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

function encryptionKey(): Buffer {
  const raw = process.env.STUDIO_AI_KEY_ENCRYPTION_KEY;
  if (!raw) {
    throw new AiKeyStoreError(
      'AI_KEY_STORAGE',
      'AI 키 암호화 설정이 없어요. 배포 담당자에게 문의해 주세요.',
    );
  }
  const key = Buffer.from(raw.trim(), 'base64');
  if (key.length !== 32) {
    throw new AiKeyStoreError(
      'AI_KEY_STORAGE',
      'AI 키 암호화 설정 형식을 확인해 주세요.',
    );
  }
  return key;
}

export function encryptApiKey(apiKey: string): Pick<EncryptedAiKeyRecord, 'ciphertext' | 'iv' | 'tag'> {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()]);
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  };
}

export function decryptApiKey(record: {
  ciphertext: string;
  iv: string;
  tag: string;
}): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(record.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(record.tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(record.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

export function fingerprintApiKey(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey.trim()).digest('hex');
}

export function lastFour(apiKey: string): string {
  return apiKey.slice(-4);
}

export function statusFromRecord(record: EncryptedAiKeyRecord): AiKeyStatus {
  return {
    connected: true,
    provider: GEMINI_PROVIDER,
    model: record.model,
    keyFingerprint: record.keyFingerprint,
    last4: record.last4,
    classrooms: record.classroomIds ?? [],
    ownerEmail: record.ownerEmail,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function normalizeClassrooms(classroomIds: string[]): string[] {
  return [...new Set(classroomIds.map((id) => id.trim()).filter(Boolean))].sort();
}

interface LocalAiKeyFile {
  teachers: Record<string, EncryptedAiKeyRecord>;
  classrooms: Record<string, string>;
}

function localDataFile(): string {
  return path.join(process.cwd(), '.data', 'ai-keys.json');
}

async function readLocalFile(): Promise<LocalAiKeyFile> {
  try {
    const raw = await fs.readFile(localDataFile(), 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalAiKeyFile>;
    return {
      teachers: parsed.teachers && typeof parsed.teachers === 'object' ? parsed.teachers : {},
      classrooms:
        parsed.classrooms && typeof parsed.classrooms === 'object' ? parsed.classrooms : {},
    };
  } catch {
    return { teachers: {}, classrooms: {} };
  }
}

async function writeLocalFile(data: LocalAiKeyFile): Promise<void> {
  const file = localDataFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmp, file);
}

/**
 * Development fallback. The Vite dev server stores encrypted keys in
 * `.data/ai-keys.json`; Firebase Functions replaces this with Firestore.
 */
export function createLocalAiKeyStore(): AiKeyStore {
  return {
    async getTeacherStatus(uid) {
      const data = await readLocalFile();
      const record = data.teachers[uid];
      return record ? statusFromRecord(record) : null;
    },

    async findTeacherUidByFingerprint(fingerprint) {
      const data = await readLocalFile();
      for (const [uid, record] of Object.entries(data.teachers)) {
        if (record.keyFingerprint === fingerprint) return uid;
      }
      return null;
    },

    async saveTeacherKey(input) {
      const data = await readLocalFile();
      const classroomIds = normalizeClassrooms(input.classroomIds);
      for (const classroomId of classroomIds) {
        const owner = data.classrooms[classroomId];
        if (owner && owner !== input.uid && !isLegacyKeyOwner(owner)) {
          throw new AiKeyStoreError(
            'AI_KEY_CONFLICT',
            '이미 다른 교사가 연결한 학급이 있어요. 그 교사가 연결을 해제한 뒤 다시 시도해 주세요.',
          );
        }
      }
      const now = new Date().toISOString();
      const previous = data.teachers[input.uid];
      const record: EncryptedAiKeyRecord = {
        ...encryptApiKey(input.apiKey),
        keyFingerprint: fingerprintApiKey(input.apiKey),
        last4: lastFour(input.apiKey),
        provider: GEMINI_PROVIDER,
        model: GEMINI_MODEL,
        ownerEmail: input.email,
        classroomIds,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      for (const [classroomId, owner] of Object.entries(data.classrooms)) {
        if (owner === input.uid && !classroomIds.includes(classroomId)) {
          delete data.classrooms[classroomId];
        }
      }
      for (const classroomId of classroomIds) data.classrooms[classroomId] = input.uid;
      data.teachers[input.uid] = record;
      await writeLocalFile(data);
      return statusFromRecord(record);
    },

    async deleteTeacherKey(uid) {
      const data = await readLocalFile();
      delete data.teachers[uid];
      for (const [classroomId, owner] of Object.entries(data.classrooms)) {
        if (owner === uid) delete data.classrooms[classroomId];
      }
      await writeLocalFile(data);
    },

    async getClassroomStatus(classroomId) {
      const data = await readLocalFile();
      const owner = data.classrooms[classroomId];
      const record = owner && !isLegacyKeyOwner(owner) ? data.teachers[owner] : undefined;
      if (!record) return null;
      const status = statusFromRecord(record);
      delete status.ownerEmail;
      return status;
    },

    async resolveClassroomKey(classroomId) {
      const data = await readLocalFile();
      const owner = data.classrooms[classroomId];
      const record = owner && !isLegacyKeyOwner(owner) ? data.teachers[owner] : undefined;
      if (!owner || !record) return null;
      return {
        ...statusFromRecord(record),
        apiKey: decryptApiKey(record),
        ownerUid: owner,
        ownerEmail: record.ownerEmail,
      };
    },
  };
}

let store: AiKeyStore = createLocalAiKeyStore();

export function configureAiKeyStore(next: AiKeyStore): void {
  store = next;
}

export function aiKeyStore(): AiKeyStore {
  return store;
}
