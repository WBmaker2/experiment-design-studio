import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  configureAuth,
  StudioAuthError,
  type StudioAuthAdapter,
  type TeacherAllowlistEntry,
  type TeacherIdentity,
} from '../server/auth';
import { configureStorage, type StudioDatabase } from '../server/store';
import { handleStudioApi } from '../server/studioApi';
import {
  AiKeyStoreError,
  configureAiKeyStore,
  createLocalAiKeyStore,
  fingerprintApiKey,
  type AiKeyConnection,
  type AiKeyStatus,
  type AiKeyStore,
} from '../server/aiKeys';

class FakeResponse {
  statusCode = 200;
  headers: Record<string, string> = {};
  body = '';

  setHeader(name: string, value: string) {
    this.headers[name.toLowerCase()] = String(value);
    return this;
  }

  end(chunk?: string) {
    if (chunk) this.body += chunk;
  }

  json() {
    return JSON.parse(this.body || '{}');
  }
}

function makeRequest(options: {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}): IncomingMessage {
  return {
    method: options.method ?? 'GET',
    url: options.url,
    headers: options.headers ?? {},
    body: options.body,
  } as unknown as IncomingMessage;
}

async function call(options: {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}) {
  const response = new FakeResponse();
  await handleStudioApi(
    makeRequest(options),
    response as unknown as ServerResponse,
  );
  return response;
}

function memoryStorage() {
  let db: StudioDatabase | null = null;
  configureStorage({
    async read() {
      return db;
    },
    async write(next) {
      db = next;
    },
  });
}

const teacherIdentity: TeacherIdentity = {
  uid: 'teacher_test',
  email: 'teacher@example.com',
  name: '테스트 교사',
};

function baseAdapter(overrides: Partial<StudioAuthAdapter> = {}): StudioAuthAdapter {
  return {
    teacherMode: 'code',
    appCheck: false,
    async verifyTeacher() {
      return teacherIdentity;
    },
    async verifyAppCheck() {
      return;
    },
    ...overrides,
  };
}

function adminAdapter(initial: TeacherAllowlistEntry[] = [{ email: 'teacher@example.com' }]) {
  let allowlist = initial;
  const adapter = baseAdapter({
    async verifyMaster(req) {
      if (req.headers.authorization !== 'Bearer master-token') {
        throw new StudioAuthError(403, 'ADMIN_ONLY', '마스터 관리자가 아니에요.');
      }
      return {
        uid: 'master_test',
        email: 'master@example.com',
        name: '마스터',
        isMaster: true,
      };
    },
    async listMasterEmails() {
      return ['master@example.com'];
    },
    async listTeacherAllowlist() {
      return allowlist;
    },
    async saveTeacherAllowlist(entries) {
      allowlist = entries;
    },
  });
  return {
    adapter,
    getAllowlist: () => allowlist,
  };
}

const secondIdentity: TeacherIdentity = {
  uid: 'teacher_second',
  email: 'second@example.com',
  name: '둘째 교사',
};

/** Mirrors the deployment: only allowlisted Google ID tokens are teachers. */
function googleAdapter(): StudioAuthAdapter {
  return baseAdapter({
    teacherMode: 'google',
    async verifyTeacher(req) {
      const token = req.headers.authorization;
      if (!token) throw new StudioAuthError(401, 'TEACHER_LOGIN_REQUIRED', 'Google로 로그인해 주세요.');
      if (token === 'Bearer teacher-token') return teacherIdentity;
      if (token === 'Bearer second-token') return secondIdentity;
      throw new StudioAuthError(403, 'TEACHER_NOT_ALLOWED', '허용 목록에 없어요.');
    },
  });
}

async function devTeacherHeaders() {
  const login = await call({
    method: 'POST',
    url: '/api/teacherLogin',
    body: { code: 'LUMI-TEACHER' },
  });
  return { 'x-teacher-token': login.json().token as string };
}

const masterHeaders = { authorization: 'Bearer master-token' };

beforeEach(() => {
  memoryStorage();
  configureAuth(null);
});

describe('studio API body parsing in Firebase Functions', () => {
  it('reuses the body parsed by the Express wrapper', async () => {
    // Firebase Functions v2 consumes the request stream before our handler.
    const response = await call({
      method: 'POST',
      url: '/api/joinClass',
      body: { code: 'LUMI-5-2', name: '테스터' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().profile.name).toBe('테스터');
  });

  it('still rejects an invalid nickname', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/joinClass',
      body: { code: 'LUMI-5-2', name: 'x' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_NAME');
  });
});

describe('App Check enforcement', () => {
  beforeEach(() => {
    configureAuth(
      baseAdapter({
        appCheck: true,
        async verifyAppCheck(token) {
          if (token !== 'valid-app-check') throw new Error('invalid');
        },
      }),
    );
  });

  it('rejects API requests without an App Check token', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/joinClass',
      body: { code: 'LUMI-5-2', name: '테스터' },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('APP_CHECK_REQUIRED');
  });

  it('accepts requests with a verified App Check token', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/joinClass',
      headers: { 'x-firebase-appcheck': 'valid-app-check' },
      body: { code: 'LUMI-5-2', name: '테스터' },
    });
    expect(response.statusCode).toBe(200);
  });

  it('keeps /health public', async () => {
    const response = await call({ url: '/api/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().auth.appCheck).toBe(true);
  });
});

describe('Google teacher authentication', () => {
  beforeEach(() => {
    configureAuth(
      baseAdapter({
        teacherMode: 'google',
        async verifyTeacher(req) {
          if (req.headers.authorization !== 'Bearer teacher-token') {
            throw new StudioAuthError(403, 'TEACHER_NOT_ALLOWED', '허용 목록에 없어요.');
          }
          return teacherIdentity;
        },
      }),
    );
  });

  it('rejects a teacher who is not allowlisted', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/teacher/session',
      headers: { authorization: 'Bearer other-token' },
      body: {},
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('TEACHER_NOT_ALLOWED');
  });

  it('creates a teacher session for an allowlisted Google account', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/teacher/session',
      headers: { authorization: 'Bearer teacher-token' },
      body: {},
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().profile.email).toBe('teacher@example.com');

    const bootstrap = await call({
      url: '/api/bootstrap',
      headers: { authorization: 'Bearer teacher-token' },
    });
    expect(bootstrap.statusCode).toBe(200);
    expect(bootstrap.json().teacher).toBe(true);
    expect(bootstrap.json().auth.teacherMode).toBe('google');
  });

  it('does not allow the legacy teacher code in Google mode', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/teacherLogin',
      body: { code: 'LUMI-TEACHER' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('GOOGLE_LOGIN_REQUIRED');
  });
});

describe('Master teacher-allowlist admin API', () => {
  it('lists teacher accounts for a master', async () => {
    const { adapter } = adminAdapter([{ email: 'teacher@example.com', name: '기존 선생' }]);
    configureAuth(adapter);
    const response = await call({ url: '/api/admin/teachers', headers: masterHeaders });
    expect(response.statusCode).toBe(200);
    expect(response.json().teachers).toHaveLength(1);
    expect(response.json().masters).toEqual(['master@example.com']);
  });

  it('adds, edits, and deletes a teacher account', async () => {
    const { adapter, getAllowlist } = adminAdapter([]);
    configureAuth(adapter);

    const added = await call({
      method: 'POST',
      url: '/api/admin/teachers',
      headers: masterHeaders,
      body: { email: 'New.Teacher@School.kr', name: '새 선생', note: '5학년' },
    });
    expect(added.statusCode).toBe(200);
    expect(added.json().teachers[0].email).toBe('new.teacher@school.kr');
    expect(getAllowlist()).toHaveLength(1);

    const updated = await call({
      method: 'PATCH',
      url: '/api/admin/teachers',
      headers: masterHeaders,
      body: {
        email: 'new.teacher@school.kr',
        nextEmail: 'moved.teacher@school.kr',
        name: '옮긴 선생',
        note: '',
      },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().teachers[0].email).toBe('moved.teacher@school.kr');
    expect(updated.json().teachers[0].note).toBe('');

    const deleted = await call({
      method: 'DELETE',
      url: '/api/admin/teachers',
      headers: masterHeaders,
      body: { email: 'moved.teacher@school.kr' },
    });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json().teachers).toEqual([]);
    expect(getAllowlist()).toEqual([]);
  });

  it('rejects non-master accounts', async () => {
    const { adapter } = adminAdapter();
    configureAuth(adapter);
    const response = await call({
      url: '/api/admin/teachers',
      headers: { authorization: 'Bearer other-token' },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('ADMIN_ONLY');
  });

  it('rejects duplicate emails', async () => {
    const { adapter } = adminAdapter([{ email: 'teacher@example.com' }]);
    configureAuth(adapter);
    const response = await call({
      method: 'POST',
      url: '/api/admin/teachers',
      headers: masterHeaders,
      body: { email: 'TEACHER@example.com' },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('TEACHER_EXISTS');
  });
});

describe('Teacher BYOK Gemini key API', () => {
  const originalMock = process.env.AI_MOCK;

  function memoryStore() {
    let records = new Map<
      string,
      {
        email: string;
        apiKey: string;
        keyFingerprint: string;
        classroomIds: string[];
        createdAt: string;
        updatedAt: string;
      }
    >();
    const bindings = new Map<string, string>();
    const toStatus = (uid: string, record: NonNullable<ReturnType<typeof records.get>>): AiKeyStatus => ({
      connected: true,
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
      keyFingerprint: record.keyFingerprint,
      last4: record.apiKey.slice(-4),
      classrooms: record.classroomIds,
      ownerEmail: record.email,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
    const store: AiKeyStore = {
      async getTeacherStatus(uid) {
        const record = records.get(uid);
        return record ? toStatus(uid, record) : null;
      },
      async findTeacherUidByFingerprint(fingerprint) {
        for (const [uid, record] of records) {
          if (record.keyFingerprint === fingerprint) return uid;
        }
        return null;
      },
      async saveTeacherKey(input) {
        for (const classroomId of input.classroomIds) {
          const owner = bindings.get(classroomId);
          if (owner && owner !== input.uid) {
            throw new AiKeyStoreError(
              'AI_KEY_CONFLICT',
              '이미 다른 교사가 연결한 학급이 있어요.',
            );
          }
        }
        const now = new Date().toISOString();
        const record = {
          email: input.email,
          apiKey: input.apiKey,
          keyFingerprint: fingerprintApiKey(input.apiKey),
          classroomIds: input.classroomIds,
          createdAt: records.get(input.uid)?.createdAt ?? now,
          updatedAt: now,
        };
        for (const [classroomId, owner] of bindings) {
          if (owner === input.uid && !input.classroomIds.includes(classroomId)) {
            bindings.delete(classroomId);
          }
        }
        for (const classroomId of input.classroomIds) bindings.set(classroomId, input.uid);
        records.set(input.uid, record);
        return toStatus(input.uid, record);
      },
      async deleteTeacherKey(uid) {
        records.delete(uid);
        for (const [classroomId, owner] of bindings) {
          if (owner === uid) bindings.delete(classroomId);
        }
      },
      async getClassroomStatus(classroomId) {
        const owner = bindings.get(classroomId);
        const record = owner ? records.get(owner) : undefined;
        return owner && record ? toStatus(owner, record) : null;
      },
      async resolveClassroomKey(classroomId) {
        const owner = bindings.get(classroomId);
        const record = owner ? records.get(owner) : undefined;
        if (!owner || !record) return null;
        const status = toStatus(owner, record);
        return { ...status, apiKey: record.apiKey, ownerUid: owner, ownerEmail: record.email } as AiKeyConnection;
      },
    };
    return { store, records };
  }

  let keyStore: ReturnType<typeof memoryStore>;

  beforeEach(() => {
    process.env.AI_MOCK = '1';
    keyStore = memoryStore();
    configureAiKeyStore(keyStore.store);
  });

  afterEach(() => {
    if (originalMock === undefined) delete process.env.AI_MOCK;
    else process.env.AI_MOCK = originalMock;
    configureAiKeyStore(createLocalAiKeyStore());
  });

  it('connects, reports, and disconnects a classroom Gemini key', async () => {
    const login = await call({
      method: 'POST',
      url: '/api/teacherLogin',
      body: { code: 'LUMI-TEACHER' },
    });
    expect(login.statusCode).toBe(200);
    const headers = { 'x-teacher-token': login.json().token };

    const initial = await call({ url: '/api/teacher/ai-key', headers });
    expect(initial.statusCode).toBe(200);
    expect(initial.json().key.connected).toBe(false);

    const connected = await call({
      method: 'POST',
      url: '/api/teacher/ai-key',
      headers,
      body: { apiKey: 'mock-gemini-key-123456', classroomIds: ['LUMI-5-2'] },
    });
    expect(connected.statusCode).toBe(200);
    expect(connected.json().key.connected).toBe(true);
    expect(connected.json().key.last4).toBe('3456');
    expect(connected.json().key.classrooms).toEqual(['LUMI-5-2']);
    expect(connected.json().availableClassrooms).toHaveLength(3);
    expect(connected.json().dailyLimit).toBeGreaterThanOrEqual(30);

    const removed = await call({
      method: 'DELETE',
      url: '/api/teacher/ai-key',
      headers,
      body: {},
    });
    expect(removed.statusCode).toBe(200);
    const after = await call({ url: '/api/teacher/ai-key', headers });
    expect(after.json().key.connected).toBe(false);
  });

  it('rejects a key connection without a classroom', async () => {
    const login = await call({
      method: 'POST',
      url: '/api/teacherLogin',
      body: { code: 'LUMI-TEACHER' },
    });
    const connected = await call({
      method: 'POST',
      url: '/api/teacher/ai-key',
      headers: { 'x-teacher-token': login.json().token },
      body: { apiKey: 'mock-gemini-key-123456', classroomIds: [] },
    });
    expect(connected.statusCode).toBe(400);
    expect(connected.json().error.code).toBe('CLASSROOM_REQUIRED');
  });

  it('requires a signed-in teacher to check a Gemini key', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/teacherKeyCheck',
      body: { apiKey: 'mock-gemini-key-check-123456' },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('TEACHER_ONLY');
  });

  it('checks a Gemini key connection without saving the key', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/teacherKeyCheck',
      headers: await devTeacherHeaders(),
      body: { apiKey: 'mock-gemini-key-check-123456' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      ok: true,
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
    });
    expect(typeof response.json().latencyMs).toBe('number');
    expect(keyStore.records.size).toBe(0);
  });

  it('rejects a too-short Gemini key on connection check', async () => {
    const response = await call({
      method: 'POST',
      url: '/api/teacherKeyCheck',
      headers: await devTeacherHeaders(),
      body: { apiKey: 'abc' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_KEY');
    expect(response.json().error.message).toContain('Gemini API 키');
    expect(keyStore.records.size).toBe(0);
  });

  it('does not sign anyone in with only a Gemini key', async () => {
    configureAuth(googleAdapter());
    const login = await call({
      method: 'POST',
      url: '/api/teacherLoginWithKey',
      body: { apiKey: 'mock-gemini-key-login-123456', classroomIds: ['LUMI-5-2'] },
    });
    expect(login.statusCode).toBe(400);
    expect(login.json().error.code).toBe('GOOGLE_LOGIN_REQUIRED');
    expect(login.json().token).toBeUndefined();
    expect(keyStore.records.size).toBe(0);
  });

  it('ignores teacher tokens issued before Google login was required', async () => {
    // A token issued outside Google mode stands in for one left in the database.
    const headers = await devTeacherHeaders();
    configureAuth(googleAdapter());

    const bootstrap = await call({ url: '/api/bootstrap', headers });
    expect(bootstrap.json().teacher).toBe(false);
    expect(bootstrap.json().sessions).toEqual([]);

    const teacherRequests: { method: string; url: string }[] = [
      { method: 'GET', url: '/api/teacher/roster' },
      { method: 'GET', url: '/api/teacher/audit' },
      { method: 'GET', url: '/api/teacher/pilot' },
      { method: 'GET', url: '/api/teacher/ai-key' },
      { method: 'POST', url: '/api/teacher/ai-key' },
      { method: 'DELETE', url: '/api/teacher/ai-key' },
      { method: 'POST', url: '/api/teacher/retention' },
      { method: 'POST', url: '/api/teacher/session/delete' },
      { method: 'POST', url: '/api/teacher/approve' },
      { method: 'POST', url: '/api/teacher/note' },
      { method: 'POST', url: '/api/templates' },
      { method: 'POST', url: '/api/templates/status' },
      { method: 'POST', url: '/api/templates/assign' },
      { method: 'POST', url: '/api/teacherKeyCheck' },
    ];
    for (const request of teacherRequests) {
      const response = await call({ ...request, headers, body: {} });
      expect(response.statusCode, `${request.method} ${request.url}`).toBe(401);
    }
  });

  it('lets an allowlisted Google teacher connect their own Gemini key', async () => {
    configureAuth(googleAdapter());
    const headers = { authorization: 'Bearer teacher-token' };
    const connected = await call({
      method: 'POST',
      url: '/api/teacher/ai-key',
      headers,
      body: { apiKey: 'mock-gemini-key-google-123456', classroomIds: ['LUMI-5-2'] },
    });
    expect(connected.statusCode).toBe(200);
    expect(connected.json().key.model).toBe('gemini-3.5-flash-lite');
    expect([...keyStore.records.keys()]).toEqual(['teacher_test']);
  });

  it('keeps each Google teacher on their own Gemini key', async () => {
    configureAuth(googleAdapter());
    const connect = (token: string, apiKey: string, classroomId: string) =>
      call({
        method: 'POST',
        url: '/api/teacher/ai-key',
        headers: { authorization: `Bearer ${token}` },
        body: { apiKey, classroomIds: [classroomId] },
      });
    expect((await connect('teacher-token', 'mock-gemini-key-one-111111', 'LUMI-5-2')).statusCode).toBe(200);

    const taken = await connect('second-token', 'mock-gemini-key-two-222222', 'LUMI-5-2');
    expect(taken.statusCode).toBe(409);
    expect(taken.json().error.code).toBe('AI_KEY_CONFLICT');

    const reused = await connect('second-token', 'mock-gemini-key-one-111111', 'LUMI-6-1');
    expect(reused.statusCode).toBe(409);
    expect(reused.json().error.code).toBe('AI_KEY_IN_USE');

    expect((await connect('second-token', 'mock-gemini-key-two-222222', 'LUMI-6-1')).statusCode).toBe(200);
    const mine = await call({
      url: '/api/teacher/ai-key',
      headers: { authorization: 'Bearer second-token' },
    });
    expect(mine.json().key.last4).toBe('2222');
  });

  it('lets a Google teacher reuse a key left by the old key login', async () => {
    const apiKey = 'mock-gemini-key-legacy-333333';
    await keyStore.store.saveTeacherKey({
      uid: 'key_0123456789abcdef01234567',
      email: 'gemini-legacy@byok.local',
      apiKey,
      classroomIds: ['LUMI-5-2'],
    });
    configureAuth(googleAdapter());
    const connected = await call({
      method: 'POST',
      url: '/api/teacher/ai-key',
      headers: { authorization: 'Bearer teacher-token' },
      body: { apiKey, classroomIds: ['LUMI-5-2'] },
    });
    expect(connected.statusCode).toBe(200);
    expect([...keyStore.records.keys()]).toEqual(['teacher_test']);
  });
});
