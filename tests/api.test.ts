import type { IncomingMessage, ServerResponse } from 'node:http';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  configureAuth,
  StudioAuthError,
  type StudioAuthAdapter,
  type TeacherIdentity,
} from '../server/auth';
import { configureStorage, type StudioDatabase } from '../server/store';
import { handleStudioApi } from '../server/studioApi';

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
