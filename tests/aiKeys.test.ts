import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AiKeyStoreError,
  createLocalAiKeyStore,
  decryptApiKey,
  encryptApiKey,
  fingerprintApiKey,
} from '../server/aiKeys';

const originalKey = process.env.STUDIO_AI_KEY_ENCRYPTION_KEY;
let originalCwd = process.cwd();
let tempDir = '';

beforeEach(async () => {
  process.env.STUDIO_AI_KEY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  originalCwd = process.cwd();
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eds-ai-keys-'));
  process.chdir(tempDir);
});

afterEach(async () => {
  process.chdir(originalCwd);
  if (originalKey === undefined) delete process.env.STUDIO_AI_KEY_ENCRYPTION_KEY;
  else process.env.STUDIO_AI_KEY_ENCRYPTION_KEY = originalKey;
  if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
});

describe('AI key encryption and local store', () => {
  it('round-trips an API key and never stores plaintext', async () => {
    const apiKey = 'AIza-test-key-should-not-leak';
    const encrypted = encryptApiKey(apiKey);
    expect(encrypted.ciphertext).not.toContain(apiKey);
    expect(decryptApiKey(encrypted)).toBe(apiKey);

    const store = createLocalAiKeyStore();
    const status = await store.saveTeacherKey({
      uid: 'teacher_1',
      email: 'teacher@example.com',
      apiKey,
      classroomIds: ['LUMI-5-2'],
    });
    expect(status.connected).toBe(true);
    expect(status.last4).toBe('leak');
    expect(status.classrooms).toEqual(['LUMI-5-2']);

    const raw = await fs.readFile(path.join(tempDir, '.data', 'ai-keys.json'), 'utf8');
    expect(raw).not.toContain(apiKey);
    expect(raw).toContain('ciphertext');

    const connection = await store.resolveClassroomKey('LUMI-5-2');
    expect(connection?.apiKey).toBe(apiKey);
    expect(connection?.ownerUid).toBe('teacher_1');
  });

  it('blocks a second teacher from taking the same classroom', async () => {
    const store = createLocalAiKeyStore();
    await store.saveTeacherKey({
      uid: 'teacher_1',
      email: 'one@example.com',
      apiKey: 'AIza-teacher-one-key',
      classroomIds: ['LUMI-5-2'],
    });
    await expect(
      store.saveTeacherKey({
        uid: 'teacher_2',
        email: 'two@example.com',
        apiKey: 'AIza-teacher-two-key',
        classroomIds: ['LUMI-5-2'],
      }),
    ).rejects.toBeInstanceOf(AiKeyStoreError);
  });

  it('finds a returning teacher by key fingerprint after key rotation', async () => {
    const store = createLocalAiKeyStore();
    const firstKey = 'AIza-teacher-one-first-key';
    const secondKey = 'AIza-teacher-one-second-key';
    await store.saveTeacherKey({
      uid: 'teacher_1',
      email: 'one@example.com',
      apiKey: firstKey,
      classroomIds: ['LUMI-5-2'],
    });
    expect(await store.findTeacherUidByFingerprint(fingerprintApiKey(firstKey))).toBe('teacher_1');

    await store.saveTeacherKey({
      uid: 'teacher_1',
      email: 'one@example.com',
      apiKey: secondKey,
      classroomIds: ['LUMI-5-2', 'LUMI-6-1'],
    });
    expect(await store.findTeacherUidByFingerprint(fingerprintApiKey(firstKey))).toBeNull();
    expect(await store.findTeacherUidByFingerprint(fingerprintApiKey(secondKey))).toBe('teacher_1');
  });

  it('does not use a key left by the old key login, and lets a teacher take its classroom', async () => {
    const store = createLocalAiKeyStore();
    await store.saveTeacherKey({
      uid: 'key_0123456789abcdef01234567',
      email: 'gemini-legacy@byok.local',
      apiKey: 'AIza-legacy-login-key',
      classroomIds: ['LUMI-5-2'],
    });
    expect(await store.getClassroomStatus('LUMI-5-2')).toBeNull();
    expect(await store.resolveClassroomKey('LUMI-5-2')).toBeNull();

    await store.saveTeacherKey({
      uid: 'teacher_1',
      email: 'one@example.com',
      apiKey: 'AIza-teacher-one-key',
      classroomIds: ['LUMI-5-2'],
    });
    expect((await store.resolveClassroomKey('LUMI-5-2'))?.ownerUid).toBe('teacher_1');
  });

  it('removes the key and classroom bindings on disconnect', async () => {
    const store = createLocalAiKeyStore();
    await store.saveTeacherKey({
      uid: 'teacher_1',
      email: 'one@example.com',
      apiKey: 'AIza-teacher-one-key',
      classroomIds: ['LUMI-5-2', 'LUMI-6-1'],
    });
    await store.deleteTeacherKey('teacher_1');
    expect(await store.getTeacherStatus('teacher_1')).toBeNull();
    expect(await store.resolveClassroomKey('LUMI-5-2')).toBeNull();
    expect(await store.resolveClassroomKey('LUMI-6-1')).toBeNull();
  });
});
