import { describe, expect, it } from 'vitest';
import { BUILTIN_TEMPLATES } from '../src/data/studio';
import { createEmptyDesign } from '../src/lib/design';
import type { DesignSession, StudentProfile } from '../src/types';
import type { StudioDatabase } from '../server/store';
import { diffDatabase } from '../functions/src/firestoreDiff';

function emptyDatabase(): StudioDatabase {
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
    createdAt: '2026-12-02T00:00:00.000Z',
  };
}

function student(index: number): StudentProfile {
  return {
    uid: `stu_${index}`,
    name: `학생${index}`,
    classroomId: 'LUMI-5-2',
    classroomName: '5학년 2반',
    joinedAt: '2026-12-02T00:00:00.000Z',
  };
}

function session(index: number): DesignSession {
  const template = BUILTIN_TEMPLATES[0];
  return {
    id: `ses_${index}`,
    templateId: template.id,
    classroomId: 'LUMI-5-2',
    studentUid: `stu_${index}`,
    studentLabel: `학생${index}`,
    status: 'designing',
    design: createEmptyDesign(template),
    reviews: [],
    runs: [],
    safetyFlags: [],
    teacherApproved: false,
    teacherApprovalRequested: false,
    teacherNote: '',
    hintsUsed: 0,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
  };
}

describe('Firestore collection diff', () => {
  it('writes every entity and config on the first save', () => {
    const next = emptyDatabase();
    next.students.stu_0 = student(0);
    next.sessions.push(session(0));

    const diff = diffDatabase(null, next);

    expect(diff.sets.map((item) => `${item.collection}/${item.id}`)).toEqual([
      'students/stu_0',
      'designSessions/ses_0',
    ]);
    expect(diff.deletes).toEqual([]);
    expect(diff.config?.retentionDays).toBe(30);
  });

  it('writes nothing when the snapshot is unchanged', () => {
    const db = emptyDatabase();
    db.students.stu_0 = student(0);
    db.sessions.push(session(0));

    const diff = diffDatabase(db, JSON.parse(JSON.stringify(db)) as StudioDatabase);

    expect(diff.sets).toEqual([]);
    expect(diff.deletes).toEqual([]);
    expect(diff.config).toBeNull();
  });

  it('writes only the changed session', () => {
    const before = emptyDatabase();
    before.sessions.push(session(1));
    const after = JSON.parse(JSON.stringify(before)) as StudioDatabase;
    after.sessions[0].status = 'approved';
    after.sessions[0].updatedAt = '2026-12-02T00:10:00.000Z';

    const diff = diffDatabase(before, after);

    expect(diff.sets).toHaveLength(1);
    expect(diff.sets[0].collection).toBe('designSessions');
    expect(diff.sets[0].id).toBe('ses_1');
    expect(diff.deletes).toEqual([]);
  });

  it('deletes documents that disappeared from the snapshot', () => {
    const before = emptyDatabase();
    before.students.stu_0 = student(0);
    before.sessions.push(session(0), session(1));
    before.tokens.tok_1 = {
      role: 'student',
      uid: 'stu_0',
      createdAt: '2026-12-02T00:00:00.000Z',
    };
    const after = JSON.parse(JSON.stringify(before)) as StudioDatabase;
    delete after.students.stu_0;
    after.sessions = after.sessions.filter((item) => item.id !== 'ses_1');
    delete after.tokens.tok_1;

    const diff = diffDatabase(before, after);

    expect(diff.deletes.map((item) => `${item.collection}/${item.id}`).sort()).toEqual([
      'designSessions/ses_1',
      'students/stu_0',
      'tokens/tok_1',
    ]);
  });

  it('does not rewrite 29 unchanged sessions when one of 30 changes', () => {
    const before = emptyDatabase();
    for (let index = 0; index < 30; index += 1) {
      before.students[`stu_${index}`] = student(index);
      before.sessions.push(session(index));
    }
    const after = JSON.parse(JSON.stringify(before)) as StudioDatabase;
    after.sessions[17].teacherNote = '선생님 메모';
    after.sessions[17].updatedAt = '2026-12-02T00:20:00.000Z';

    const diff = diffDatabase(before, after);

    expect(diff.sets).toHaveLength(1);
    expect(diff.sets[0].id).toBe('ses_17');
    expect(diff.deletes).toEqual([]);
  });

  it('writes config when retention changes', () => {
    const before = emptyDatabase();
    const after = { ...before, retentionDays: 60 };

    const diff = diffDatabase(before, after);

    expect(diff.sets).toEqual([]);
    expect(diff.config?.retentionDays).toBe(60);
  });
});
