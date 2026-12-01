import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore';
import type {
  StudioDatabase,
  StorageAdapter,
  TeacherRecord,
  TokenRecord,
  AiUsageRecord,
} from './generated/server/store';
import type { DesignSession, ExperimentTemplate, StudentProfile, TemplateAssignment, AuditLog } from './generated/src/types';
import { diffDatabase } from './firestoreDiff';

const LEGACY_DATABASE = 'system/studio';
const CONFIG_DOCUMENT = 'config/studio';
const BATCH_LIMIT = 450;

function cleanData(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

function cloneDatabase(value: StudioDatabase): StudioDatabase {
  return JSON.parse(JSON.stringify(value)) as StudioDatabase;
}

function docsToMap<T>(snapshots: QueryDocumentSnapshot[]): Record<string, T> {
  const result: Record<string, T> = {};
  for (const snapshot of snapshots) {
    result[snapshot.id] = snapshot.data() as T;
  }
  return result;
}

function docsToArray<T>(snapshots: QueryDocumentSnapshot[]): T[] {
  return snapshots.map((snapshot) => snapshot.data() as T);
}

/**
 * Firestore storage adapter for the pilot.
 *
 * Each entity lives in its own collection so instances can update different
 * students concurrently. `write()` only touches documents that changed since
 * the last read, and never deletes documents it has not seen.
 */
export function createFirestoreStorage(firestore: Firestore): StorageAdapter {
  let previous: StudioDatabase | null = null;
  let legacyFallback = false;

  async function read(): Promise<StudioDatabase | null> {
    const configSnapshot = await firestore.doc(CONFIG_DOCUMENT).get();
    if (!configSnapshot.exists) {
      const legacySnapshot = await firestore.doc(LEGACY_DATABASE).get();
      if (legacySnapshot.exists) {
        legacyFallback = true;
        const legacy = legacySnapshot.data() as StudioDatabase;
        // Keep the diff baseline independent from the mutable working copy.
        previous = cloneDatabase(legacy);
        return cloneDatabase(legacy);
      }
      legacyFallback = false;
      previous = null;
      return null;
    }

    legacyFallback = false;
    const [
      studentSnapshots,
      teacherSnapshots,
      tokenSnapshots,
      sessionSnapshots,
      templateSnapshots,
      assignmentSnapshots,
      auditSnapshots,
      usageSnapshots,
    ] = await Promise.all([
      firestore.collection('students').get(),
      firestore.collection('teachers').get(),
      firestore.collection('tokens').get(),
      firestore.collection('designSessions').orderBy('updatedAt', 'desc').get(),
      firestore.collection('templates').get(),
      firestore.collection('assignments').get(),
      firestore.collection('auditLogs').orderBy('createdAt', 'desc').limit(500).get(),
      firestore.collection('aiUsage').orderBy('createdAt', 'desc').limit(1000).get(),
    ]);

    const config = configSnapshot.data() as {
      version?: number;
      retentionDays?: number;
      createdAt?: string;
    };
    const database: StudioDatabase = {
      version: 1,
      students: docsToMap<StudentProfile>(studentSnapshots.docs),
      teachers: docsToMap<TeacherRecord>(teacherSnapshots.docs),
      tokens: docsToMap<TokenRecord>(tokenSnapshots.docs),
      sessions: docsToArray<DesignSession>(sessionSnapshots.docs),
      customTemplates: docsToArray<ExperimentTemplate>(templateSnapshots.docs),
      assignments: docsToArray<TemplateAssignment>(assignmentSnapshots.docs),
      auditLogs: docsToArray<AuditLog>(auditSnapshots.docs),
      aiUsage: docsToArray<AiUsageRecord>(usageSnapshots.docs),
      retentionDays:
        typeof config.retentionDays === 'number' ? config.retentionDays : 30,
      createdAt:
        typeof config.createdAt === 'string' ? config.createdAt : new Date().toISOString(),
    };
    previous = cloneDatabase(database);
    return database;
  }

  async function write(database: StudioDatabase): Promise<void> {
    // First save after reading the legacy single document: copy every entity,
    // not just the diff, because the new collections are still empty.
    const diff = legacyFallback
      ? diffDatabase(null, database)
      : diffDatabase(previous, database);
    const configToWrite = legacyFallback
      ? {
          version: database.version,
          retentionDays: database.retentionDays,
          createdAt: database.createdAt,
        }
      : diff.config;
    console.log('[firestore-store] write', {
      sets: diff.sets.length,
      deletes: diff.deletes.length,
      config: Boolean(configToWrite),
      legacyFallback,
    });
    const operations: Array<
      | { type: 'set'; collection: string; id: string; data: unknown }
      | { type: 'delete'; collection: string; id: string }
    > = [
      ...diff.sets.map((item) => ({
        type: 'set' as const,
        collection: item.collection,
        id: item.id,
        data: item.data,
      })),
      ...diff.deletes.map((item) => ({
        type: 'delete' as const,
        collection: item.collection,
        id: item.id,
      })),
    ];

    // A full first migration writes all legacy documents in batches.
    for (let index = 0; index < operations.length; index += BATCH_LIMIT) {
      const batch = firestore.batch();
      for (const operation of operations.slice(index, index + BATCH_LIMIT)) {
        const ref = firestore.collection(operation.collection).doc(operation.id);
        if (operation.type === 'set') {
          batch.set(ref, cleanData(operation.data));
        }
        else batch.delete(ref);
      }
      await batch.commit();
    }

    if (configToWrite) {
      await firestore.doc(CONFIG_DOCUMENT).set(configToWrite);
    }

    // Keep the in-memory snapshot identical to what Firestore now stores.
    previous = cloneDatabase(database);
    if (legacyFallback && configToWrite) legacyFallback = false;
  }

  return {
    read,
    write,
    cacheTtlMs: 2000,
  };
}
