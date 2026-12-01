import type { StudioDatabase } from './generated/server/store';

export type CollectionName =
  | 'students'
  | 'teachers'
  | 'tokens'
  | 'designSessions'
  | 'templates'
  | 'assignments'
  | 'auditLogs'
  | 'aiUsage';

export interface DocumentWrite {
  collection: CollectionName;
  id: string;
  data: unknown;
}

export interface DocumentDelete {
  collection: CollectionName;
  id: string;
}

export interface DatabaseDiff {
  sets: DocumentWrite[];
  deletes: DocumentDelete[];
  config: Pick<StudioDatabase, 'version' | 'retentionDays' | 'createdAt'> | null;
}

function entriesById<T>(
  items: T[],
  idOf: (item: T) => string,
): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) map.set(idOf(item), item);
  return map;
}

function diffMaps<T>(
  collection: CollectionName,
  previous: Map<string, T> | null,
  next: Map<string, T>,
  sets: DocumentWrite[],
  deletes: DocumentDelete[],
): void {
  for (const [id, item] of next) {
    const before = previous?.get(id);
    if (before !== undefined && JSON.stringify(before) === JSON.stringify(item)) continue;
    sets.push({ collection, id, data: item });
  }
  if (!previous) return;
  for (const id of previous.keys()) {
    if (!next.has(id)) deletes.push({ collection, id });
  }
}

/**
 * Computes the smallest set of Firestore document writes for a database
 * snapshot. Unknown documents created by other instances are never deleted
 * because they are not present in the previous snapshot.
 */
export function diffDatabase(
  previous: StudioDatabase | null,
  next: StudioDatabase,
): DatabaseDiff {
  const sets: DocumentWrite[] = [];
  const deletes: DocumentDelete[] = [];

  diffMaps(
    'students',
    previous ? new Map(Object.entries(previous.students)) : null,
    new Map(Object.entries(next.students)),
    sets,
    deletes,
  );
  diffMaps(
    'teachers',
    previous ? new Map(Object.entries(previous.teachers)) : null,
    new Map(Object.entries(next.teachers)),
    sets,
    deletes,
  );
  diffMaps(
    'tokens',
    previous ? new Map(Object.entries(previous.tokens)) : null,
    new Map(Object.entries(next.tokens)),
    sets,
    deletes,
  );
  diffMaps(
    'designSessions',
    previous ? entriesById(previous.sessions, (session) => session.id) : null,
    entriesById(next.sessions, (session) => session.id),
    sets,
    deletes,
  );
  diffMaps(
    'templates',
    previous ? entriesById(previous.customTemplates, (template) => template.id) : null,
    entriesById(next.customTemplates, (template) => template.id),
    sets,
    deletes,
  );
  diffMaps(
    'assignments',
    previous ? entriesById(previous.assignments, (item) => item.classroomId) : null,
    entriesById(next.assignments, (item) => item.classroomId),
    sets,
    deletes,
  );
  diffMaps(
    'auditLogs',
    previous ? entriesById(previous.auditLogs, (item) => item.id) : null,
    entriesById(next.auditLogs, (item) => item.id),
    sets,
    deletes,
  );
  diffMaps(
    'aiUsage',
    previous ? entriesById(previous.aiUsage, (item) => item.id) : null,
    entriesById(next.aiUsage, (item) => item.id),
    sets,
    deletes,
  );

  const config = {
    version: next.version,
    retentionDays: next.retentionDays,
    createdAt: next.createdAt,
  };
  const previousConfig = previous
    ? {
        version: previous.version,
        retentionDays: previous.retentionDays,
        createdAt: previous.createdAt,
      }
    : null;

  return {
    sets,
    deletes,
    config:
      !previousConfig || JSON.stringify(previousConfig) !== JSON.stringify(config)
        ? config
        : null,
  };
}
