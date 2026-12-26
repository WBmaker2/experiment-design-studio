import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFirestoreAiKeyStore } from '../functions/src/firestoreAiKeys';

type Data = Record<string, unknown>;

/** In-memory stand-in for the few Firestore calls the key vault makes. */
function fakeFirestore() {
  const collections = new Map<string, Map<string, Data>>();
  const docsOf = (name: string) => {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name)!;
  };
  const makeRef = (name: string, id: string) => {
    const ref = {
      id,
      name,
      async get() {
        return snapshot(name, id);
      },
    };
    return ref;
  };
  const snapshot = (name: string, id: string) => {
    const data = docsOf(name).get(id);
    return {
      id,
      ref: makeRef(name, id),
      exists: data !== undefined,
      data: () => data,
      get: (field: string) => data?.[field],
    };
  };
  const query = (name: string, field: string, value: unknown, max = Infinity) => ({
    limit: (count: number) => query(name, field, value, count),
    async get() {
      const docs = [...docsOf(name)]
        .filter(([, data]) => data[field] === value)
        .slice(0, max)
        .map(([id]) => snapshot(name, id));
      return { docs, empty: docs.length === 0 };
    },
  });
  type Ref = ReturnType<typeof makeRef>;
  const firestore = {
    collection: (name: string) => ({
      doc: (id: string) => makeRef(name, id),
      where: (field: string, _op: string, value: unknown) => query(name, field, value),
    }),
    getAll: async (...refs: Ref[]) => refs.map((ref) => snapshot(ref.name, ref.id)),
    batch: () => {
      const writes: (() => void)[] = [];
      return {
        set: (ref: Ref, data: Data) => writes.push(() => docsOf(ref.name).set(ref.id, data)),
        delete: (ref: Ref) => writes.push(() => docsOf(ref.name).delete(ref.id)),
        async commit() {
          for (const write of writes) write();
        },
      };
    },
  };
  return firestore as unknown as Firestore;
}

const originalKey = process.env.STUDIO_AI_KEY_ENCRYPTION_KEY;

beforeEach(() => {
  process.env.STUDIO_AI_KEY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
});

afterEach(() => {
  if (originalKey === undefined) delete process.env.STUDIO_AI_KEY_ENCRYPTION_KEY;
  else process.env.STUDIO_AI_KEY_ENCRYPTION_KEY = originalKey;
});

describe('Firestore AI key store', () => {
  it('blocks a second teacher from taking a connected classroom', async () => {
    const store = createFirestoreAiKeyStore(fakeFirestore());
    const save = (uid: string) =>
      store.saveTeacherKey({
        uid,
        email: `${uid}@example.com`,
        apiKey: `AIza-${uid}-key`,
        classroomIds: ['LUMI-5-2'],
      });
    await save('teacher_1');
    await expect(save('teacher_2')).rejects.toMatchObject({ code: 'AI_KEY_CONFLICT' });
    expect((await store.resolveClassroomKey('LUMI-5-2'))?.ownerUid).toBe('teacher_1');
  });

  it('does not use a key left by the old key login, and lets a teacher take its classroom', async () => {
    const store = createFirestoreAiKeyStore(fakeFirestore());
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
});
