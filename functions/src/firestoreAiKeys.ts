import type { Firestore } from 'firebase-admin/firestore';
import {
  AiKeyStoreError,
  GEMINI_MODEL,
  GEMINI_PROVIDER,
  decryptApiKey,
  encryptApiKey,
  fingerprintApiKey,
  isLegacyKeyOwner,
  lastFour,
  statusFromRecord,
  type AiKeyConnection,
  type AiKeyStatus,
  type AiKeyStore,
  type EncryptedAiKeyRecord,
} from './generated/server/aiKeys';

function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeClassrooms(classroomIds: string[]): string[] {
  return [...new Set(classroomIds.map((id) => id.trim()).filter(Boolean))].sort();
}

/**
 * Firestore-backed BYOK vault. Documents contain only encrypted key material;
 * plaintext keys never leave the Function runtime.
 */
export function createFirestoreAiKeyStore(firestore: Firestore): AiKeyStore {
  const keys = firestore.collection('aiKeys');
  const classroomKeys = firestore.collection('classroomAiKeys');

  async function getTeacherStatus(uid: string): Promise<AiKeyStatus | null> {
    const snapshot = await keys.doc(uid).get();
    if (!snapshot.exists) return null;
    return statusFromRecord(snapshot.data() as EncryptedAiKeyRecord);
  }

  async function findTeacherUidByFingerprint(fingerprint: string): Promise<string | null> {
    const snapshot = await keys.where('keyFingerprint', '==', fingerprint).limit(1).get();
    return snapshot.empty ? null : snapshot.docs[0].id;
  }

  async function saveTeacherKey(input: {
    uid: string;
    email: string;
    apiKey: string;
    classroomIds: string[];
  }): Promise<AiKeyStatus> {
    const classroomIds = normalizeClassrooms(input.classroomIds);
    if (!classroomIds.length) {
      throw new AiKeyStoreError('AI_KEY_STORAGE', '이 키를 사용할 학급을 하나 이상 골라 주세요.');
    }

    const existingBindings = await classroomKeys.where('ownerUid', '==', input.uid).get();
    const targetRefs = classroomIds.map((classroomId) => classroomKeys.doc(classroomId));
    const targetSnapshots = targetRefs.length ? await firestore.getAll(...targetRefs) : [];
    for (const snapshot of targetSnapshots) {
      if (!snapshot.exists) continue;
      const owner = snapshot.get('ownerUid');
      if (typeof owner === 'string' && owner !== input.uid && !isLegacyKeyOwner(owner)) {
        throw new AiKeyStoreError(
          'AI_KEY_CONFLICT',
          '이미 다른 교사가 연결한 학급이 있어요. 그 교사가 연결을 해제한 뒤 다시 시도해 주세요.',
        );
      }
    }

    const now = new Date().toISOString();
    const previous = await keys.doc(input.uid).get();
    const previousRecord = previous.exists
      ? (previous.data() as EncryptedAiKeyRecord)
      : undefined;
    const record: EncryptedAiKeyRecord = {
      ...encryptApiKey(input.apiKey),
      keyFingerprint: fingerprintApiKey(input.apiKey),
      last4: lastFour(input.apiKey),
      provider: GEMINI_PROVIDER,
      model: GEMINI_MODEL,
      ownerEmail: input.email,
      classroomIds,
      createdAt: previousRecord?.createdAt ?? now,
      updatedAt: now,
    };

    const batch = firestore.batch();
    batch.set(keys.doc(input.uid), clean(record));
    for (const classroomId of classroomIds) {
      batch.set(classroomKeys.doc(classroomId), {
        ownerUid: input.uid,
        ownerEmail: input.email,
        updatedAt: now,
      });
    }
    for (const existing of existingBindings.docs) {
      if (!classroomIds.includes(existing.id)) batch.delete(existing.ref);
    }
    await batch.commit();
    return statusFromRecord(record);
  }

  async function deleteTeacherKey(uid: string): Promise<void> {
    const existingBindings = await classroomKeys.where('ownerUid', '==', uid).get();
    const batch = firestore.batch();
    batch.delete(keys.doc(uid));
    for (const binding of existingBindings.docs) batch.delete(binding.ref);
    await batch.commit();
  }

  async function getClassroomStatus(classroomId: string): Promise<AiKeyStatus | null> {
    const binding = await classroomKeys.doc(classroomId).get();
    if (!binding.exists) return null;
    const ownerUid = binding.get('ownerUid');
    if (typeof ownerUid !== 'string' || !ownerUid || isLegacyKeyOwner(ownerUid)) return null;
    const record = await keys.doc(ownerUid).get();
    if (!record.exists) return null;
    const status = statusFromRecord(record.data() as EncryptedAiKeyRecord);
    delete status.ownerEmail;
    return status;
  }

  async function resolveClassroomKey(classroomId: string): Promise<AiKeyConnection | null> {
    const binding = await classroomKeys.doc(classroomId).get();
    if (!binding.exists) return null;
    const ownerUid = binding.get('ownerUid');
    if (typeof ownerUid !== 'string' || !ownerUid || isLegacyKeyOwner(ownerUid)) return null;
    const record = await keys.doc(ownerUid).get();
    if (!record.exists) return null;
    const data = record.data() as EncryptedAiKeyRecord;
    return {
      ...statusFromRecord(data),
      apiKey: decryptApiKey(data),
      ownerUid,
      ownerEmail: data.ownerEmail,
    };
  }

  return {
    getTeacherStatus,
    findTeacherUidByFingerprint,
    saveTeacherKey,
    deleteTeacherKey,
    getClassroomStatus,
    resolveClassroomKey,
  };
}
