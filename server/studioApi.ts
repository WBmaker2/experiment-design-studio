import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  ActualData,
  AnalysisFeedback,
  DesignReview,
  DesignSession,
  ExperimentDesign,
  ExperimentTemplate,
  StudentProfile,
  TemplateAssignment,
} from '../src/types';
import { BUILTIN_TEMPLATES, CLASSROOMS } from '../src/data/studio';
import {
  createEmptyDesign,
  createExampleDesign,
  evaluateDesign,
  syncDesign,
} from '../src/lib/design';
import { evaluateAnalysis } from '../src/lib/analysis';
import { buildReport } from '../src/lib/report';
import { computePilotMetrics } from '../src/lib/pilot';
import { simulateExperiment } from '../src/lib/simulation';
import { average, clamp, nowIso, round, uid } from '../src/lib/utils';
import {
  aiStatus,
  geminiModel,
  generateAnalysisNarrative,
  generateDesignNarrative,
  generateHintNarrative,
  isAiMock,
  validateGeminiKey,
  type AiMode,
} from './ai';
import { aiKeyStore, AiKeyStoreError, fingerprintApiKey, type AiKeyStatus } from './aiKeys';
import { PROMPT_VERSION } from './prompts';
import {
  appendAudit,
  auditForClient,
  clientSessionsForStudent,
  clientSessionsForTeacher,
  issueToken,
  loadDatabase,
  recordAiUsage,
  resetDatabase,
  resolveToken,
  saveDatabase,
  type StudioDatabase,
  type TeacherRecord,
} from './store';
import {
  appCheckToken,
  authAdapter,
  authStatus,
  bearerToken,
  type StudioAuthError,
  type TeacherAllowlistEntry,
  type TeacherIdentity,
} from './auth';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

function sendError(res: ServerResponse, error: unknown) {
  if (error instanceof ApiError) {
    sendJson(res, error.status, {
      error: {
        code: error.code,
        message: error.message,
        retryable: error.status === 429 || error.status >= 500,
      },
    });
    return;
  }
  console.error('[studio-api]', error);
  sendJson(res, 500, {
    error: {
      code: 'INTERNAL',
      message: '스튜디오 서버에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
      retryable: true,
    },
  });
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  // Firebase Functions v2 wraps onRequest in Express, whose body parser has
  // already consumed the stream. Reuse the parsed body when it is present.
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === 'object' && !Buffer.isBuffer(preParsed)) {
    if (Array.isArray(preParsed)) {
      throw new ApiError(400, 'INVALID_JSON', '요청 형식을 확인해 주세요.');
    }
    return preParsed as Record<string, unknown>;
  }
  if (typeof preParsed === 'string' && preParsed.trim()) {
    try {
      const parsed = JSON.parse(preParsed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      throw new ApiError(400, 'INVALID_JSON', '요청 형식을 확인해 주세요.');
    }
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 2 * 1024 * 1024) {
      throw new ApiError(413, 'PAYLOAD_TOO_LARGE', '요청이 너무 커요.');
    }
    chunks.push(buffer);
  }
  if (!chunks.length) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new ApiError(400, 'INVALID_JSON', '요청 형식을 확인해 주세요.');
  }
}

function headerValue(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

function requireStudent(db: StudioDatabase, req: IncomingMessage): StudentProfile {
  const record = resolveToken(db, headerValue(req, 'x-student-token'), 'student');
  const student = record ? db.students[record.uid] : null;
  if (!student) {
    throw new ApiError(401, 'UNAUTHENTICATED', '학급 코드로 다시 입장해 주세요.');
  }
  return student;
}

function upsertGoogleTeacher(db: StudioDatabase, identity: TeacherIdentity): TeacherRecord {
  for (const [uidValue, record] of Object.entries(db.teachers)) {
    if (record.email.toLowerCase() === identity.email.toLowerCase() && uidValue !== identity.uid) {
      delete db.teachers[uidValue];
    }
  }
  const teacher: TeacherRecord = {
    uid: identity.uid,
    email: identity.email,
    name: identity.name || identity.email.split('@')[0],
    classroomIds: identity.classroomIds?.length
      ? identity.classroomIds
      : CLASSROOMS.map((item) => item.id),
    isMaster: Boolean(identity.isMaster),
  };
  db.teachers[teacher.uid] = teacher;
  return teacher;
}

function authErrorToApiError(error: unknown): ApiError {
  if (
    error instanceof Error &&
    'status' in error &&
    'code' in error &&
    typeof (error as { status: unknown }).status === 'number'
  ) {
    const typed = error as unknown as StudioAuthError;
    return new ApiError(typed.status, typed.code, typed.message);
  }
  return new ApiError(401, 'TEACHER_ONLY', 'Google 교사 로그인이 필요해요.');
}

async function resolveGoogleTeacher(
  db: StudioDatabase,
  req: IncomingMessage,
): Promise<{ teacher: TeacherRecord; known: boolean }> {
  const adapter = authAdapter();
  if (!adapter) {
    throw new ApiError(401, 'TEACHER_ONLY', '교사 확인이 필요해요.');
  }
  let identity: TeacherIdentity;
  try {
    identity = await adapter.verifyTeacher(req);
  } catch (error) {
    throw authErrorToApiError(error);
  }
  const known = Object.values(db.teachers).some(
    (record) => record.email.toLowerCase() === identity.email.toLowerCase(),
  );
  return { teacher: upsertGoogleTeacher(db, identity), known };
}

function tokenTeacher(db: StudioDatabase, req: IncomingMessage): TeacherRecord | null {
  const record = resolveToken(db, headerValue(req, 'x-teacher-token'), 'teacher');
  return record ? db.teachers[record.uid] ?? null : null;
}

async function requireTeacher(db: StudioDatabase, req: IncomingMessage): Promise<TeacherRecord> {
  // Gemini-key teachers use the token issued by /teacherLoginWithKey. Prefer
  // it over a stale Firebase Google session, which is only used by master admins.
  const candidate = tokenTeacher(db, req);
  if (candidate) return candidate;
  const adapter = authAdapter();
  if (adapter?.teacherMode === 'google' && bearerToken(req)) {
    try {
      const { teacher } = await resolveGoogleTeacher(db, req);
      return teacher;
    } catch (error) {
      throw authErrorToApiError(error);
    }
  }
  throw new ApiError(401, 'TEACHER_ONLY', '교사 확인이 필요해요.');
}

async function requireMaster(req: IncomingMessage): Promise<TeacherIdentity> {
  const adapter = authAdapter();
  if (!adapter?.verifyMaster || !adapter.listTeacherAllowlist || !adapter.saveTeacherAllowlist) {
    throw new ApiError(
      403,
      'ADMIN_UNAVAILABLE',
      '관리자 페이지는 Google 로그인 배포 환경에서만 사용할 수 있어요.',
    );
  }
  try {
    return await adapter.verifyMaster(req);
  } catch (error) {
    throw authErrorToApiError(error);
  }
}

function keyTeacherUid(fingerprint: string): string {
  return `key_${fingerprint.slice(0, 24)}`;
}

function aiKeyApiError(error: unknown): unknown {
  if (error instanceof AiKeyStoreError) {
    return new ApiError(
      error.code === 'AI_KEY_CONFLICT' ? 409 : 500,
      error.code,
      error.message,
    );
  }
  return error;
}

function normalizeTeacherEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 160) {
    throw new ApiError(400, 'INVALID_EMAIL', '교사 Google 이메일을 정확히 입력해 주세요.');
  }
  return email;
}

function cleanOptionalText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.trim().slice(0, max);
}

function allowlistWithUpdates(
  entries: TeacherAllowlistEntry[],
  update: { email: string; nextEmail?: string; name?: string; note?: string; actor: string },
): TeacherAllowlistEntry[] {
  const index = entries.findIndex((entry) => entry.email.toLowerCase() === update.email);
  if (index < 0) {
    throw new ApiError(404, 'TEACHER_NOT_FOUND', '허용 목록에서 해당 교사를 찾을 수 없어요.');
  }
  const nextEmail = update.nextEmail ? normalizeTeacherEmail(update.nextEmail) : entries[index].email;
  if (
    nextEmail !== entries[index].email &&
    entries.some((entry, itemIndex) => itemIndex !== index && entry.email.toLowerCase() === nextEmail)
  ) {
    throw new ApiError(409, 'TEACHER_EXISTS', '이미 허용 목록에 있는 이메일이에요.');
  }
  const now = nowIso();
  const next = entries.slice();
  next[index] = {
    ...entries[index],
    email: nextEmail,
    name: update.name !== undefined ? update.name : entries[index].name,
    note: update.note !== undefined ? update.note : entries[index].note,
    updatedAt: now,
    createdBy: entries[index].createdBy ?? update.actor,
  };
  return next;
}

function optionalStudent(db: StudioDatabase, req: IncomingMessage): StudentProfile | null {
  const record = resolveToken(db, headerValue(req, 'x-student-token'), 'student');
  return record ? db.students[record.uid] ?? null : null;
}

async function optionalTeacher(
  db: StudioDatabase,
  req: IncomingMessage,
): Promise<TeacherRecord | null> {
  const candidate = tokenTeacher(db, req);
  if (candidate) return candidate;
  const adapter = authAdapter();
  if (adapter?.teacherMode === 'google' && bearerToken(req)) {
    try {
      const { teacher } = await resolveGoogleTeacher(db, req);
      return teacher;
    } catch {
      return null;
    }
  }
  return null;
}

function getSession(db: StudioDatabase, sessionId: string): DesignSession {
  const session = db.sessions.find((item) => item.id === sessionId);
  if (!session) throw new ApiError(404, 'SESSION_NOT_FOUND', '실험 노트를 찾을 수 없어요.');
  return session;
}

function studentSession(db: StudioDatabase, req: IncomingMessage, sessionId: string) {
  const student = requireStudent(db, req);
  const session = getSession(db, sessionId);
  if (session.studentUid !== student.uid) {
    throw new ApiError(403, 'FORBIDDEN', '내 실험 노트만 열 수 있어요.');
  }
  return { student, session };
}

function templateById(db: StudioDatabase, templateId: string): ExperimentTemplate {
  const template = [...BUILTIN_TEMPLATES, ...db.customTemplates].find(
    (item) => item.id === templateId,
  );
  if (!template) throw new ApiError(404, 'TEMPLATE_NOT_FOUND', '실험 템플릿을 찾을 수 없어요.');
  return template;
}

function assignmentFor(db: StudioDatabase, classroomId: string): TemplateAssignment | undefined {
  return db.assignments.find((item) => item.classroomId === classroomId);
}

function assertTemplateAvailable(
  db: StudioDatabase,
  classroomId: string,
  template: ExperimentTemplate,
) {
  if (template.status !== 'published') {
    throw new ApiError(403, 'TEMPLATE_HIDDEN', '선생님이 아직 공개하지 않은 템플릿이에요.');
  }
  const assignment = assignmentFor(db, classroomId);
  if (assignment?.templateIds.length && !assignment.templateIds.includes(template.id)) {
    throw new ApiError(403, 'TEMPLATE_NOT_ASSIGNED', '이번 수업에 배정되지 않은 템플릿이에요.');
  }
}

function studentNameIsSafe(value: string): string {
  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 12) {
    throw new ApiError(400, 'INVALID_NAME', '별명은 2~12자로 정해 주세요.');
  }
  if (/@|https?:|01[016789]-?\d{3,4}-?\d{4}/.test(name)) {
    throw new ApiError(400, 'PERSONAL_INFO', '이메일이나 전화번호 대신 별명을 써 주세요.');
  }
  return name;
}

function aiQuotaLeft(db: StudioDatabase, uidValue: string, role: 'student' | 'teacher'): number {
  const today = new Date().toISOString().slice(0, 10);
  const limit = role === 'student' ? 30 : 80;
  const used = db.aiUsage
    .filter((item) => item.date === today && item.uid === uidValue)
    .reduce((sum, item) => sum + item.calls, 0);
  return Math.max(0, limit - used);
}

function classroomAiQuotaLeft(db: StudioDatabase, classroomId: string): number {
  const today = new Date().toISOString().slice(0, 10);
  const limit = Math.max(30, Number(process.env.STUDIO_CLASSROOM_AI_DAILY_LIMIT) || 300);
  const used = db.aiUsage
    .filter((item) => item.date === today && item.classroomId === classroomId)
    .reduce((sum, item) => sum + item.calls, 0);
  return Math.max(0, limit - used);
}

function classroomAiUsageToday(db: StudioDatabase, classroomId: string): number {
  const today = new Date().toISOString().slice(0, 10);
  return db.aiUsage
    .filter((item) => item.date === today && item.classroomId === classroomId)
    .reduce((sum, item) => sum + item.calls, 0);
}

async function aiStatusFor(
  student: StudentProfile | null,
  teacher: TeacherRecord | null,
) {
  const base = aiStatus();
  if (base.mode === 'mock') return base;
  try {
    let status: AiKeyStatus | null = null;
    if (teacher) status = await aiKeyStore().getTeacherStatus(teacher.uid);
    else if (student) status = await aiKeyStore().getClassroomStatus(student.classroomId);
    if (status?.connected) {
      return {
        ...base,
        mode: 'live' as const,
        configured: true,
        keyLast4: status.last4,
        message: teacher
          ? '내 Gemini API 키로 루미가 동작해요.'
          : '선생님이 연결한 Gemini API 키로 루미가 동작해요.',
      };
    }
  } catch {
    // Storage errors fall back to rules instead of breaking the app.
  }
  return {
    ...base,
    mode: 'local' as const,
    configured: false,
    message: student
      ? '선생님이 Gemini API 키를 연결하면 루미가 더 자세히 설명해요.'
      : '교사 설정에서 Gemini API 키를 연결해 주세요.',
  };
}

function aiKeyUsageByClassroom(db: StudioDatabase) {
  return Object.fromEntries(
    CLASSROOMS.map((classroom) => [classroom.id, classroomAiUsageToday(db, classroom.id)]),
  );
}

async function classroomAiKey(classroomId: string) {
  if (isAiMock()) return null;
  try {
    return await aiKeyStore().resolveClassroomKey(classroomId);
  } catch (error) {
    // A corrupt or undecryptable key must never block a student's review.
    console.warn(
      '[studio-api] classroom AI key unavailable; using rules:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return null;
  }
}

function aiKeyStatusPayload(status: AiKeyStatus | null) {
  if (!status) {
    return {
      connected: false,
      provider: 'gemini' as const,
      model: geminiModel(),
      classrooms: [],
    };
  }
  return {
    connected: true,
    provider: status.provider,
    model: status.model,
    last4: status.last4,
    classrooms: status.classrooms,
    createdAt: status.createdAt,
    updatedAt: status.updatedAt,
  };
}

function mergeDesignNarrative(
  review: DesignReview,
  narrative: Awaited<ReturnType<typeof generateDesignNarrative>>,
): DesignReview {
  if (!narrative.data) return review;
  const merged = { ...review };
  if (narrative.data.strengths.length) {
    merged.strengths = [
      ...new Set([...narrative.data.strengths, ...review.strengths]),
    ].slice(0, 6);
  }
  if (narrative.data.nextAction) merged.nextAction = narrative.data.nextAction;
  merged.issues = review.issues.map((issue) => {
    const extra = narrative.data?.issueQuestions[issue.id];
    return extra
      ? {
          ...issue,
          question: extra.question,
          example: extra.example ?? issue.example,
        }
      : issue;
  });
  merged.promptVersion = `${PROMPT_VERSION}+rules`;
  return merged;
}

function mergeAnalysisNarrative(
  feedback: AnalysisFeedback,
  narrative: Awaited<ReturnType<typeof generateAnalysisNarrative>>,
): AnalysisFeedback {
  if (!narrative.data) return feedback;
  return {
    ...feedback,
    strengths: narrative.data.strengths.length
      ? [...new Set([...narrative.data.strengths, ...feedback.strengths])].slice(0, 5)
      : feedback.strengths,
    improvements: narrative.data.improvements.length
      ? [...new Set([...narrative.data.improvements, ...feedback.improvements])].slice(0, 5)
      : feedback.improvements,
    feedback: narrative.data.feedback || feedback.feedback,
  };
}

function recordAi(
  db: StudioDatabase,
  role: 'student' | 'teacher',
  actorUid: string,
  task: string,
  mode: AiMode,
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    thoughtTokens?: number;
    listCostUsd?: number;
    allowanceUsd?: number;
    provider?: 'gemini';
  },
  classroomId?: string,
) {
  if (mode === 'local') return;
  recordAiUsage(db, {
    date: new Date().toISOString().slice(0, 10),
    uid: actorUid,
    role,
    task,
    calls: 1,
    inputTokens: usage?.inputTokens,
    outputTokens: usage?.outputTokens,
    thoughtTokens: usage?.thoughtTokens,
    listCostUsd: usage?.listCostUsd,
    allowanceUsd: usage?.allowanceUsd,
    provider: usage?.provider ?? 'gemini',
    classroomId,
  });
}

async function enforceAppCheck(req: IncomingMessage) {
  const adapter = authAdapter();
  if (!adapter?.appCheck) return;
  const token = appCheckToken(req);
  if (!token) {
    throw new ApiError(
      401,
      'APP_CHECK_REQUIRED',
      '앱 확인 토큰이 없어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.',
    );
  }
  try {
    await adapter.verifyAppCheck(token);
  } catch {
    throw new ApiError(
      401,
      'APP_CHECK_INVALID',
      '앱 확인에 실패했어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.',
    );
  }
}

async function bootstrapPayload(db: StudioDatabase, req: IncomingMessage) {
  const student = optionalStudent(db, req);
  const teacher = await optionalTeacher(db, req);
  const sessions = new Map<string, DesignSession>();
  if (teacher) {
    for (const session of clientSessionsForTeacher(db)) sessions.set(session.id, session);
  }
  if (student) {
    for (const session of clientSessionsForStudent(db, student.uid)) sessions.set(session.id, session);
  }
  return {
    mode: 'server' as const,
    student,
    teacher: Boolean(teacher),
    isMaster: Boolean(teacher?.isMaster),
    teacherProfile: teacher
      ? { uid: teacher.uid, name: teacher.name, email: teacher.email }
      : null,
    sessions: [...sessions.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    customTemplates: db.customTemplates,
    assignments: db.assignments,
    retentionDays: db.retentionDays,
    auditLogs: teacher ? auditForClient(db) : [],
    ai: await aiStatusFor(student, teacher),
    auth: authStatus(),
    serverTime: nowIso(),
    allowReset: process.env.STUDIO_ALLOW_RESET !== '0',
  };
}

function createSession(db: StudioDatabase, student: StudentProfile, template: ExperimentTemplate) {
  const now = nowIso();
  const session: DesignSession = {
    id: uid('ses_'),
    templateId: template.id,
    classroomId: student.classroomId,
    studentUid: student.uid,
    studentLabel: student.name,
    status: 'designing',
    design: createEmptyDesign(template),
    reviews: [],
    runs: [],
    safetyFlags: [],
    teacherApproved: false,
    teacherApprovalRequested: false,
    teacherNote: '',
    hintsUsed: 0,
    createdAt: now,
    updatedAt: now,
  };
  db.sessions.unshift(session);
  appendAudit(db, {
    action: 'session_created',
    actorRole: 'student',
    actorUid: student.uid,
    classroomId: student.classroomId,
    sessionId: session.id,
    detail: `${student.name} 학생이 ${template.title} 설계를 시작했어요.`,
  });
  return session;
}

// Local Vite development only. The Firebase adapter runs in Google mode and
// rejects this endpoint, so teacher codes are never used in the deployment.
const TEACHER_CODE = () => process.env.STUDIO_TEACHER_CODE || 'LUMI-TEACHER';

export async function handleStudioApi(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  const url = new URL(req.url ?? '/', 'http://localhost');
  let path = url.pathname;
  if (path.startsWith('/api')) path = path.slice(4);
  const method = req.method ?? 'GET';

  try {
    const db = await loadDatabase();

    if (path === '/health' && method === 'GET') {
      sendJson(res, 200, {
        ok: true,
        mode: 'server',
        ai: aiStatus(),
        auth: authStatus(),
        allowReset: process.env.STUDIO_ALLOW_RESET !== '0',
        teacherCodeRequired: authStatus().teacherMode === 'code',
        time: nowIso(),
      });
      return;
    }

    await enforceAppCheck(req);

    if (path === '/bootstrap' && method === 'GET') {
      sendJson(res, 200, await bootstrapPayload(db, req));
      return;
    }

    if (path === '/admin/teachers' && method === 'GET') {
      const master = await requireMaster(req);
      const adapter = authAdapter();
      if (!adapter?.listTeacherAllowlist) {
        throw new ApiError(403, 'ADMIN_UNAVAILABLE', '관리자 페이지를 사용할 수 없어요.');
      }
      const teachers = (await adapter.listTeacherAllowlist()).sort((a, b) =>
        a.email.localeCompare(b.email),
      );
      const masters = adapter.listMasterEmails ? await adapter.listMasterEmails() : [];
      sendJson(res, 200, {
        teachers,
        masters,
        master: { email: master.email, name: master.name },
      });
      return;
    }

    if (path === '/admin/teachers' && method === 'POST') {
      const master = await requireMaster(req);
      const adapter = authAdapter();
      if (!adapter?.listTeacherAllowlist || !adapter.saveTeacherAllowlist) {
        throw new ApiError(403, 'ADMIN_UNAVAILABLE', '관리자 페이지를 사용할 수 없어요.');
      }
      const body = await readJson(req);
      const email = normalizeTeacherEmail(body.email);
      const entries = await adapter.listTeacherAllowlist();
      if (entries.some((entry) => entry.email.toLowerCase() === email)) {
        throw new ApiError(409, 'TEACHER_EXISTS', '이미 허용 목록에 있는 이메일이에요.');
      }
      const now = nowIso();
      const entry: TeacherAllowlistEntry = {
        email,
        name: cleanOptionalText(body.name, 40),
        note: cleanOptionalText(body.note, 200),
        createdAt: now,
        updatedAt: now,
        createdBy: master.email,
      };
      const next = [...entries, entry].sort((a, b) => a.email.localeCompare(b.email));
      await adapter.saveTeacherAllowlist(next, master.email);
      adapter.onAllowlistChanged?.();
      appendAudit(db, {
        action: 'admin_teacher_added',
        actorRole: 'teacher',
        actorUid: master.uid,
        detail: `${master.email} 마스터가 ${email} 교사를 허용 목록에 추가했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { teachers: next });
      return;
    }

    if (path === '/admin/teachers' && method === 'PATCH') {
      const master = await requireMaster(req);
      const adapter = authAdapter();
      if (!adapter?.listTeacherAllowlist || !adapter.saveTeacherAllowlist) {
        throw new ApiError(403, 'ADMIN_UNAVAILABLE', '관리자 페이지를 사용할 수 없어요.');
      }
      const body = await readJson(req);
      const email = normalizeTeacherEmail(body.email);
      const nextEmail = body.nextEmail ? normalizeTeacherEmail(body.nextEmail) : undefined;
      const name = body.name !== undefined ? cleanOptionalText(body.name, 40) : undefined;
      const note = body.note !== undefined ? cleanOptionalText(body.note, 200) : undefined;
      const entries = await adapter.listTeacherAllowlist();
      const next = allowlistWithUpdates(entries, {
        email,
        nextEmail,
        name,
        note,
        actor: master.email,
      });
      await adapter.saveTeacherAllowlist(next, master.email);
      adapter.onAllowlistChanged?.();
      appendAudit(db, {
        action: 'admin_teacher_updated',
        actorRole: 'teacher',
        actorUid: master.uid,
        detail: `${master.email} 마스터가 ${email} 교사 정보를 수정했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { teachers: next });
      return;
    }

    if (path === '/admin/teachers' && method === 'DELETE') {
      const master = await requireMaster(req);
      const adapter = authAdapter();
      if (!adapter?.listTeacherAllowlist || !adapter.saveTeacherAllowlist) {
        throw new ApiError(403, 'ADMIN_UNAVAILABLE', '관리자 페이지를 사용할 수 없어요.');
      }
      const body = await readJson(req);
      const email = normalizeTeacherEmail(body.email);
      const entries = await adapter.listTeacherAllowlist();
      const removed = entries.find((entry) => entry.email.toLowerCase() === email);
      if (!removed) {
        throw new ApiError(404, 'TEACHER_NOT_FOUND', '허용 목록에서 해당 교사를 찾을 수 없어요.');
      }
      const next = entries.filter((entry) => entry.email.toLowerCase() !== email);
      await adapter.saveTeacherAllowlist(next, master.email);
      adapter.onAllowlistChanged?.();
      appendAudit(db, {
        action: 'admin_teacher_deleted',
        actorRole: 'teacher',
        actorUid: master.uid,
        detail: `${master.email} 마스터가 ${email} 교사를 허용 목록에서 삭제했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { teachers: next });
      return;
    }

    if (path === '/joinClass' && method === 'POST') {
      const body = await readJson(req);
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      const name = studentNameIsSafe(typeof body.name === 'string' ? body.name : '');
      const classroom = CLASSROOMS.find((item) => item.id === code);
      if (!classroom) {
        throw new ApiError(400, 'INVALID_CLASS_CODE', '학급 코드를 다시 확인해 주세요.');
      }
      const uidValue = uid('stu_');
      const now = nowIso();
      const profile: StudentProfile = {
        uid: uidValue,
        name,
        classroomId: classroom.id,
        classroomName: classroom.name,
        joinedAt: now,
      };
      db.students[uidValue] = profile;
      const token = await issueToken(db, 'student', uidValue);
      appendAudit(db, {
        action: 'student_join',
        actorRole: 'student',
        actorUid: uidValue,
        classroomId: classroom.id,
        detail: `${name} 학생이 ${classroom.name}에 입장했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { profile, token, classroom });
      return;
    }

    if (path === '/teacherKeyCheck' && method === 'POST') {
      const body = await readJson(req);
      const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
      if (apiKey.length > 512) {
        throw new ApiError(400, 'INVALID_KEY', 'Gemini API 키를 다시 확인해 주세요.');
      }
      const startedAt = Date.now();
      const validation = await validateGeminiKey(apiKey);
      if (!validation.ok) {
        throw new ApiError(
          400,
          validation.code ?? 'GEMINI_KEY_INVALID',
          validation.message ?? 'Gemini API 키를 확인하지 못했어요.',
        );
      }
      sendJson(res, 200, {
        ok: true,
        provider: 'gemini',
        model: validation.model,
        latencyMs: Math.max(0, Date.now() - startedAt),
      });
      return;
    }

    if (path === '/teacherLoginWithKey' && method === 'POST') {
      const body = await readJson(req);
      const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
      const classroomIds = Array.isArray(body.classroomIds)
        ? [...new Set(body.classroomIds.filter((id): id is string => typeof id === 'string'))]
        : [];
      if (!classroomIds.length) {
        throw new ApiError(400, 'CLASSROOM_REQUIRED', '이 키를 사용할 학급을 하나 이상 골라 주세요.');
      }
      if (classroomIds.some((id) => !CLASSROOMS.some((classroom) => classroom.id === id))) {
        throw new ApiError(400, 'INVALID_CLASS', '학급 정보를 확인해 주세요.');
      }
      const validation = await validateGeminiKey(apiKey);
      if (!validation.ok) {
        throw new ApiError(
          400,
          validation.code ?? 'GEMINI_KEY_INVALID',
          validation.message ?? 'Gemini API 키를 확인하지 못했어요.',
        );
      }
      const fingerprint = fingerprintApiKey(apiKey);
      let uidValue = keyTeacherUid(fingerprint);
      let existingStatus: AiKeyStatus | null = null;
      try {
        const recognizedUid = await aiKeyStore().findTeacherUidByFingerprint(fingerprint);
        if (recognizedUid) uidValue = recognizedUid;
        existingStatus = await aiKeyStore().getTeacherStatus(uidValue);
      } catch (error) {
        throw aiKeyApiError(error);
      }
      if (existingStatus?.keyFingerprint && existingStatus.keyFingerprint !== fingerprint) {
        // This uid belonged to an older key that was replaced in Settings.
        // Do not let the replaced key take the teacher account back.
        throw new ApiError(
          401,
          'GEMINI_KEY_REPLACED',
          '이 키는 더 이상 이 교사 계정에 연결되어 있지 않아요. 새로 연결한 Gemini API 키를 입력해 주세요.',
        );
      }
      const existing = db.teachers[uidValue];
      const email = existing?.email ?? `gemini-${uidValue.slice(-8)}@byok.local`;
      const name = existing?.name ?? 'Gemini 선생님';
      // Logging back in with the same key keeps classrooms that were already
      // connected from Settings. Use Settings to remove a classroom.
      const mergedClassroomIds = [
        ...new Set([...(existingStatus?.classrooms ?? []), ...classroomIds]),
      ];
      let status: AiKeyStatus;
      try {
        status = await aiKeyStore().saveTeacherKey({
          uid: uidValue,
          email,
          apiKey,
          classroomIds: mergedClassroomIds,
        });
      } catch (error) {
        throw aiKeyApiError(error);
      }
      if (!existing) {
        db.teachers[uidValue] = {
          uid: uidValue,
          email,
          name,
          classroomIds: CLASSROOMS.map((classroom) => classroom.id),
          isMaster: false,
        };
        appendAudit(db, {
          action: 'teacher_login',
          actorRole: 'teacher',
          actorUid: uidValue,
          detail: 'Gemini API 키로 교사 화면에 들어왔어요.',
        });
        appendAudit(db, {
          action: 'ai_key_connected',
          actorRole: 'teacher',
          actorUid: uidValue,
          detail: `Gemini API 키로 교사 화면에 들어왔어요. 학급: ${mergedClassroomIds.join(', ')}.`,
        });
      }
      const token = await issueToken(db, 'teacher', uidValue);
      await saveDatabase(db);
      sendJson(res, 200, {
        teacher: true,
        isMaster: false,
        token,
        profile: { uid: uidValue, name, email },
        key: aiKeyStatusPayload(status),
        classrooms: CLASSROOMS,
      });
      return;
    }

    if (path === '/teacher/session' && method === 'POST') {
      const adapter = authAdapter();
      if (adapter?.teacherMode !== 'google') {
        throw new ApiError(400, 'CODE_LOGIN_REQUIRED', '이 서버는 교사 확인 코드를 사용해요.');
      }
      const { teacher, known } = await resolveGoogleTeacher(db, req);
      if (!known) {
        appendAudit(db, {
          action: 'teacher_login',
          actorRole: 'teacher',
          actorUid: teacher.uid,
          detail: `${teacher.name} 계정으로 교사 화면에 들어왔어요.`,
        });
        await saveDatabase(db);
      }
      sendJson(res, 200, {
        teacher: true,
        isMaster: Boolean(teacher.isMaster),
        profile: { uid: teacher.uid, name: teacher.name, email: teacher.email },
      });
      return;
    }

    if (path === '/teacher/ai-key' && method === 'GET') {
      const teacher = await requireTeacher(db, req);
      const status = await aiKeyStore().getTeacherStatus(teacher.uid);
      sendJson(res, 200, {
        key: aiKeyStatusPayload(status),
        model: geminiModel(),
        availableClassrooms: CLASSROOMS,
        usageByClassroom: aiKeyUsageByClassroom(db),
        dailyLimit: Math.max(30, Number(process.env.STUDIO_CLASSROOM_AI_DAILY_LIMIT) || 300),
      });
      return;
    }

    if (path === '/teacher/ai-key' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
      const classroomIds = Array.isArray(body.classroomIds)
        ? [...new Set(body.classroomIds.filter((id): id is string => typeof id === 'string'))]
        : [];
      if (!classroomIds.length) {
        throw new ApiError(400, 'CLASSROOM_REQUIRED', '이 키를 사용할 학급을 하나 이상 골라 주세요.');
      }
      if (classroomIds.some((id) => !CLASSROOMS.some((classroom) => classroom.id === id))) {
        throw new ApiError(400, 'INVALID_CLASS', '학급 정보를 확인해 주세요.');
      }
      const validation = await validateGeminiKey(apiKey);
      if (!validation.ok) {
        throw new ApiError(
          400,
          validation.code ?? 'GEMINI_KEY_INVALID',
          validation.message ?? 'Gemini API 키를 확인하지 못했어요.',
        );
      }
      let status: AiKeyStatus;
      try {
        const ownerUid = await aiKeyStore().findTeacherUidByFingerprint(
          fingerprintApiKey(apiKey),
        );
        if (ownerUid && ownerUid !== teacher.uid) {
          throw new ApiError(
            409,
            'AI_KEY_IN_USE',
            '이미 다른 교사 계정에 연결된 Gemini API 키예요. 다른 키를 입력해 주세요.',
          );
        }
        status = await aiKeyStore().saveTeacherKey({
          uid: teacher.uid,
          email: teacher.email,
          apiKey,
          classroomIds,
        });
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw aiKeyApiError(error);
      }
      appendAudit(db, {
        action: 'ai_key_connected',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        detail: `${teacher.email} 교사가 Gemini API 키를 연결했어요. 학급: ${classroomIds.join(', ')}.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, {
        key: aiKeyStatusPayload(status),
        model: geminiModel(),
        availableClassrooms: CLASSROOMS,
        usageByClassroom: aiKeyUsageByClassroom(db),
        dailyLimit: Math.max(30, Number(process.env.STUDIO_CLASSROOM_AI_DAILY_LIMIT) || 300),
      });
      return;
    }

    if (path === '/teacher/ai-key' && method === 'DELETE') {
      const teacher = await requireTeacher(db, req);
      await aiKeyStore().deleteTeacherKey(teacher.uid);
      appendAudit(db, {
        action: 'ai_key_disconnected',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        detail: `${teacher.email} 교사가 Gemini API 키 연결을 해제했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (path === '/teacherLogin' && method === 'POST') {
      if (authAdapter()?.teacherMode === 'google') {
        throw new ApiError(
          400,
          'GOOGLE_LOGIN_REQUIRED',
          '이 서버는 Google 교사 로그인만 사용해요.',
        );
      }
      const body = await readJson(req);
      const submitted = typeof body.code === 'string' ? body.code.trim() : '';
      if (submitted !== TEACHER_CODE()) {
        throw new ApiError(401, 'TEACHER_CODE_INVALID', '교사 확인 코드를 다시 확인해 주세요.');
      }
      const email = 'teacher@studio.local';
      let teacher = Object.values(db.teachers).find((item) => item.email === email);
      if (!teacher) {
        teacher = {
          uid: 'teacher_demo',
          email,
          name: '체험 교사',
          classroomIds: CLASSROOMS.map((item) => item.id),
        };
        db.teachers[teacher.uid] = teacher;
      }
      const token = await issueToken(db, 'teacher', teacher.uid);
      appendAudit(db, {
        action: 'teacher_login',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        detail: `${teacher.name} 계정으로 교사 화면에 들어왔어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, {
        teacher: true,
        profile: { uid: teacher.uid, name: teacher.name, email: teacher.email },
        token,
      });
      return;
    }

    if (path === '/logout' && method === 'POST') {
      const studentToken = headerValue(req, 'x-student-token');
      const teacherToken = headerValue(req, 'x-teacher-token');
      if (studentToken) delete db.tokens[studentToken];
      if (teacherToken) delete db.tokens[teacherToken];
      await saveDatabase(db);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (path === '/design/start' && method === 'POST') {
      const student = requireStudent(db, req);
      const body = await readJson(req);
      const templateId = typeof body.templateId === 'string' ? body.templateId : '';
      const template = templateById(db, templateId);
      if (template.status !== 'published') {
        throw new ApiError(403, 'TEMPLATE_HIDDEN', '아직 공개되지 않은 템플릿이에요.');
      }
      assertTemplateAvailable(db, student.classroomId, template);
      const session = createSession(db, student, template);
      if (Boolean(body.useExample)) {
        session.design = createExampleDesign(template);
        session.updatedAt = nowIso();
      }
      await saveDatabase(db);
      sendJson(res, 200, { session });
      return;
    }

    if (path === '/design/save' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { session } = studentSession(db, req, sessionId);
      if (!['designing', 'needs_revision'].includes(session.status)) {
        throw new ApiError(409, 'DESIGN_LOCKED', '검토가 끝난 설계는 수정할 수 없어요.');
      }
      const design = body.design;
      if (!design || typeof design !== 'object') {
        throw new ApiError(400, 'INVALID_DESIGN', '설계 내용을 확인해 주세요.');
      }
      const typed = design as ExperimentDesign;
      if (typed.templateId && typed.templateId !== session.templateId) {
        throw new ApiError(400, 'TEMPLATE_MISMATCH', '템플릿 정보가 맞지 않아요.');
      }
      session.design = syncDesign({ ...typed, templateId: session.templateId });
      session.updatedAt = nowIso();
      await saveDatabase(db);
      sendJson(res, 200, { ok: true, updatedAt: session.updatedAt });
      return;
    }

    if (path === '/design/submit' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { session } = studentSession(db, req, sessionId);
      if (!['designing', 'needs_revision'].includes(session.status)) {
        throw new ApiError(409, 'INVALID_STATUS', '지금은 검토를 요청할 수 없어요.');
      }
      session.status = 'reviewing';
      session.updatedAt = nowIso();
      await saveDatabase(db);
      sendJson(res, 200, { ok: true, session });
      return;
    }

    if (path === '/design/review' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { student, session } = studentSession(db, req, sessionId);
      const template = templateById(db, session.templateId);
      if (!['reviewing', 'needs_revision', 'approved'].includes(session.status)) {
        throw new ApiError(409, 'INVALID_STATUS', '먼저 설계를 제출해 주세요.');
      }
      const evaluation = evaluateDesign(session.design, template);
      let review = evaluation.review;
      const aiKey = await classroomAiKey(session.classroomId);
      if (
        (isAiMock() || aiKey) &&
        aiQuotaLeft(db, student.uid, 'student') > 0 &&
        classroomAiQuotaLeft(db, session.classroomId) > 0
      ) {
        const narrative = await generateDesignNarrative(
          session.design,
          template,
          review,
          aiKey,
        );
        if (narrative.data) review = mergeDesignNarrative(review, narrative);
        recordAi(
          db,
          'student',
          student.uid,
          'design_review',
          narrative.mode,
          narrative.usage,
          session.classroomId,
        );
      }
      session.reviews.push(review);
      session.designScore = review.total;
      session.safetyFlags = evaluation.safetyFlags;
      session.status = review.status === 'ready' ? 'approved' : 'needs_revision';
      session.updatedAt = nowIso();
      appendAudit(db, {
        action: 'design_reviewed',
        actorRole: 'student',
        actorUid: student.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${student.name} 학생의 설계를 검토했어요. ${review.total}점, ${review.status === 'ready' ? '시뮬레이션 승인' : '수정 필요'}.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { review, session });
      return;
    }

    if (path === '/design/hint' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const step = clamp(Number(body.step) || 1, 1, 6);
      const { student, session } = studentSession(db, req, sessionId);
      session.hintsUsed += 1;
      session.updatedAt = nowIso();
      const template = templateById(db, session.templateId);
      let hint: string | null = null;
      const aiKey = await classroomAiKey(session.classroomId);
      if (
        (isAiMock() || aiKey) &&
        aiQuotaLeft(db, student.uid, 'student') > 0 &&
        classroomAiQuotaLeft(db, session.classroomId) > 0
      ) {
        const narrative = await generateHintNarrative(
          template,
          session.design,
          step,
          aiKey,
        );
        hint = narrative.data;
        recordAi(
          db,
          'student',
          student.uid,
          'design_hint',
          narrative.mode,
          narrative.usage,
          session.classroomId,
        );
      }
      await saveDatabase(db);
      sendJson(res, 200, { hint, hintsUsed: session.hintsUsed });
      return;
    }

    if (path === '/simulation/run' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { student, session } = studentSession(db, req, sessionId);
      if (!['approved', 'analyzing', 'report', 'running'].includes(session.status)) {
        throw new ApiError(403, 'DESIGN_NOT_APPROVED', '설계 검토를 먼저 통과해 주세요.');
      }
      const template = templateById(db, session.templateId);
      const independent = session.design.variables.independent[0];
      const values = (independent?.values?.length
        ? independent.values
        : template.simulation.independent.values
      )
        .filter((value) => Number.isFinite(value))
        .slice()
        .sort((a, b) => a - b);
      if (values.length < 2) {
        throw new ApiError(400, 'NOT_ENOUGH_VALUES', '독립변인 값을 2개 이상 정해 주세요.');
      }
      const run = simulateExperiment({
        sessionId: session.id,
        templateId: session.templateId,
        runIndex: session.runs.length,
        kind: template.simulation.kind,
        values,
        unit: independent?.unit || template.simulation.independent.unit,
        trials: Math.max(3, session.design.dataPlan.trials),
        decimals: template.simulation.dependent.decimals,
        labels: independent?.labels,
      });
      session.runs.push(run);
      session.status = session.status === 'approved' ? 'analyzing' : session.status;
      session.updatedAt = nowIso();
      appendAudit(db, {
        action: 'simulation_run',
        actorRole: 'student',
        actorUid: student.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${student.name} 학생이 시뮬레이션을 실행했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { run, session });
      return;
    }

    if (path === '/analysis/save' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { session } = studentSession(db, req, sessionId);
      if (session.status === 'report') {
        throw new ApiError(409, 'REPORT_LOCKED', '완성된 보고서의 분석은 수정할 수 없어요.');
      }
      const claim = typeof body.claim === 'string' ? body.claim : '';
      const evidence = typeof body.evidence === 'string' ? body.evidence : '';
      const reasoning = typeof body.reasoning === 'string' ? body.reasoning : '';
      const now = nowIso();
      session.analysis = {
        claim,
        evidence,
        reasoning,
        feedback: session.analysis?.feedback,
        reviewedSnapshot: session.analysis?.reviewedSnapshot,
        updatedAt: now,
      };
      session.status = 'analyzing';
      session.updatedAt = now;
      await saveDatabase(db);
      sendJson(res, 200, { ok: true, updatedAt: now });
      return;
    }

    if (path === '/analysis/review' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { student, session } = studentSession(db, req, sessionId);
      const template = templateById(db, session.templateId);
      const claim = typeof body.claim === 'string' ? body.claim : '';
      const evidence = typeof body.evidence === 'string' ? body.evidence : '';
      const reasoning = typeof body.reasoning === 'string' ? body.reasoning : '';
      const run = session.runs[session.runs.length - 1];
      const feedbackBase = evaluateAnalysis(
        { claim, evidence, reasoning },
        template,
        run,
        session.designScore ?? session.reviews[session.reviews.length - 1]?.total,
      );
      let feedback = feedbackBase;
      const aiKey = await classroomAiKey(session.classroomId);
      if (
        (isAiMock() || aiKey) &&
        aiQuotaLeft(db, student.uid, 'student') > 0 &&
        classroomAiQuotaLeft(db, session.classroomId) > 0
      ) {
        const narrative = await generateAnalysisNarrative(
          template,
          { claim, evidence, reasoning },
          feedbackBase,
          aiKey,
        );
        if (narrative.data) feedback = mergeAnalysisNarrative(feedbackBase, narrative);
        recordAi(
          db,
          'student',
          student.uid,
          'analysis_review',
          narrative.mode,
          narrative.usage,
          session.classroomId,
        );
      }
      const now = nowIso();
      session.analysis = {
        claim,
        evidence,
        reasoning,
        feedback,
        reviewedSnapshot: [claim, evidence, reasoning]
          .map((value) => value.trim().replace(/\s+/g, ' '))
          .join('\u0000'),
        updatedAt: now,
      };
      session.analysisScore = feedback.analysisScore;
      session.finalScore = feedback.finalScore;
      session.rank = feedback.rank;
      session.status = 'analyzing';
      session.updatedAt = now;
      appendAudit(db, {
        action: 'analysis_reviewed',
        actorRole: 'student',
        actorUid: student.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${student.name} 학생의 분석을 검토했어요. ${feedback.analysisScore}점.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { feedback, session });
      return;
    }

    if (path === '/report/generate' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { student, session } = studentSession(db, req, sessionId);
      const template = templateById(db, session.templateId);
      if (!session.analysis?.feedback) {
        throw new ApiError(409, 'ANALYSIS_REQUIRED', '분석 피드백을 먼저 받아 주세요.');
      }
      const reflection = typeof body.reflection === 'string' ? body.reflection : '';
      const report = buildReport(
        session.design,
        template,
        session.runs[session.runs.length - 1],
        session.analysis,
        reflection,
      );
      session.report = report;
      session.status = 'report';
      session.finalScore = session.analysis.feedback.finalScore ?? session.finalScore;
      session.rank = session.analysis.feedback.rank ?? session.rank;
      session.updatedAt = nowIso();
      appendAudit(db, {
        action: 'report_completed',
        actorRole: 'student',
        actorUid: student.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${student.name} 학생이 실험 보고서를 완성했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { report, session });
      return;
    }

    if (path === '/reflection' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { session } = studentSession(db, req, sessionId);
      if (!session.report) throw new ApiError(404, 'REPORT_NOT_FOUND', '보고서가 아직 없어요.');
      session.report.reflection = typeof body.reflection === 'string' ? body.reflection : '';
      session.updatedAt = nowIso();
      await saveDatabase(db);
      sendJson(res, 200, { ok: true, session });
      return;
    }

    if (path === '/teacher/request' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { student, session } = studentSession(db, req, sessionId);
      if (!session.report) throw new ApiError(409, 'REPORT_REQUIRED', '보고서를 먼저 완성해 주세요.');
      session.teacherApprovalRequested = true;
      session.updatedAt = nowIso();
      appendAudit(db, {
        action: 'approval_requested',
        actorRole: 'student',
        actorUid: student.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${student.name} 학생이 실제 실험 확인을 요청했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { ok: true, session });
      return;
    }

    if (path === '/teacher/approve' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const approved = Boolean(body.approved);
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 800) : '';
      const session = getSession(db, sessionId);
      if (!session.report) {
        throw new ApiError(409, 'REPORT_REQUIRED', '보고서가 완성된 설계만 승인할 수 있어요.');
      }
      if (!approved && !note) {
        throw new ApiError(400, 'NOTE_REQUIRED', '반려할 때는 메모를 남겨 주세요.');
      }
      session.teacherApproved = approved;
      session.teacherApprovalRequested = false;
      session.teacherNote = note;
      session.updatedAt = nowIso();
      appendAudit(db, {
        action: approved ? 'teacher_approved' : 'teacher_rejected',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: approved
          ? `${session.studentLabel} 학생의 실제 실험을 승인했어요.`
          : `${session.studentLabel} 학생의 실제 실험을 반려했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { session });
      return;
    }

    if (path === '/teacher/note' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const session = getSession(db, sessionId);
      session.teacherNote = typeof body.note === 'string' ? body.note.trim().slice(0, 800) : '';
      session.updatedAt = nowIso();
      appendAudit(db, {
        action: 'teacher_note',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${session.studentLabel} 학생의 설계에 교사 메모를 남겼어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { ok: true, session });
      return;
    }

    if (path === '/actual-data' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const { student, session } = studentSession(db, req, sessionId);
      if (!session.teacherApproved) {
        throw new ApiError(403, 'TEACHER_APPROVAL_REQUIRED', '선생님이 실제 실험을 승인한 뒤 입력할 수 있어요.');
      }
      const template = templateById(db, session.templateId);
      const independent = session.design.variables.independent[0];
      const expected = new Map<number, string>();
      for (const value of independent?.values ?? template.simulation.independent.values) {
        expected.set(
          value,
          independent?.labels?.[String(value)] ?? `${value}${independent?.unit ?? template.simulation.independent.unit}`,
        );
      }
      const rawConditions = Array.isArray(body.conditions) ? body.conditions : [];
      if (rawConditions.length !== expected.size) {
        throw new ApiError(400, 'INVALID_ACTUAL_DATA', '모든 실험 조건의 측정값을 입력해 주세요.');
      }
      const requiredTrials = Math.max(3, session.design.dataPlan.trials);
      const conditions = rawConditions.map((item) => {
        if (!item || typeof item !== 'object') {
          throw new ApiError(400, 'INVALID_ACTUAL_DATA', '측정값 형식을 확인해 주세요.');
        }
        const row = item as Record<string, unknown>;
        const value = Number(row.value);
        if (!expected.has(value)) {
          throw new ApiError(400, 'INVALID_CONDITION', '설계한 조건과 다른 값이 있어요.');
        }
        const trials = Array.isArray(row.trials)
          ? row.trials.map(Number).filter((trial) => Number.isFinite(trial) && trial >= 0)
          : [];
        if (trials.length !== requiredTrials) {
          throw new ApiError(400, 'INVALID_TRIALS', `측정값을 ${requiredTrials}회 모두 입력해 주세요.`);
        }
        return {
          condition: expected.get(value) ?? String(value),
          value,
          trials,
          average: round(average(trials), 2),
        };
      });
      for (const value of expected.keys()) {
        if (!conditions.some((condition) => condition.value === value)) {
          throw new ApiError(400, 'MISSING_CONDITION', '빠진 조건이 있어요.');
        }
      }
      const actualData: ActualData = {
        conditions: conditions.sort((a, b) => a.value - b.value),
        unit: session.design.variables.dependent.unit,
        note: typeof body.note === 'string' ? body.note.slice(0, 500) : '',
        enteredAt: nowIso(),
      };
      session.actualData = actualData;
      session.updatedAt = nowIso();
      appendAudit(db, {
        action: 'actual_data_saved',
        actorRole: 'student',
        actorUid: student.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${student.name} 학생이 실제 실험 측정값을 입력했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { actualData, session });
      return;
    }

    if (path === '/templates' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const incoming = body.template as ExperimentTemplate | undefined;
      if (!incoming || typeof incoming !== 'object') {
        throw new ApiError(400, 'INVALID_TEMPLATE', '템플릿 정보를 확인해 주세요.');
      }
      const base = BUILTIN_TEMPLATES.find((item) => item.simulation.kind === incoming.simulation?.kind);
      if (!base) {
        throw new ApiError(400, 'INVALID_ENGINE', '검증된 시뮬레이션 엔진을 골라 주세요.');
      }
      const now = nowIso();
      const template: ExperimentTemplate = {
        ...base,
        ...incoming,
        id: uid('tpl_'),
        classroomId: 'public',
        teacherId: teacher.uid,
        simulation: base.simulation,
        safety: base.safety,
        variablesGuide: base.variablesGuide,
        materials: base.materials,
        procedureHints: base.procedureHints,
        status: incoming.status === 'draft' ? 'draft' : 'published',
        createdAt: now,
        updatedAt: now,
        isCustom: true,
      };
      db.customTemplates.unshift(template);
      appendAudit(db, {
        action: 'template_published',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        detail: `${template.title} 템플릿을 ${template.status === 'published' ? '공개' : '초안 저장'}했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { template });
      return;
    }

    if (path === '/templates/status' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const templateId = typeof body.templateId === 'string' ? body.templateId : '';
      const status = body.status;
      if (!['draft', 'published', 'archived'].includes(String(status))) {
        throw new ApiError(400, 'INVALID_STATUS', '템플릿 상태를 확인해 주세요.');
      }
      const template = db.customTemplates.find((item) => item.id === templateId);
      if (!template) throw new ApiError(404, 'TEMPLATE_NOT_FOUND', '내 템플릿을 찾을 수 없어요.');
      template.status = status as ExperimentTemplate['status'];
      template.updatedAt = nowIso();
      appendAudit(db, {
        action: 'template_status_changed',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        detail: `${template.title} 템플릿을 ${status === 'published' ? '공개' : status === 'archived' ? '숨김' : '초안'}으로 바꿨어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { template });
      return;
    }

    if (path === '/templates/assign' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const classroomId = typeof body.classroomId === 'string' ? body.classroomId : '';
      if (!CLASSROOMS.some((item) => item.id === classroomId)) {
        throw new ApiError(400, 'INVALID_CLASS', '학급을 찾을 수 없어요.');
      }
      const templateIds = Array.isArray(body.templateIds)
        ? body.templateIds.filter((id): id is string => typeof id === 'string')
        : [];
      for (const id of templateIds) {
        const template = templateById(db, id);
        if (template.status !== 'published') {
          throw new ApiError(400, 'TEMPLATE_NOT_PUBLISHED', '공개된 템플릿만 배정할 수 있어요.');
        }
      }
      const now = nowIso();
      const assignment: TemplateAssignment = { classroomId, templateIds, updatedAt: now };
      db.assignments = [
        assignment,
        ...db.assignments.filter((item) => item.classroomId !== classroomId),
      ];
      const classroom = CLASSROOMS.find((item) => item.id === classroomId);
      appendAudit(db, {
        action: 'template_assigned',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        classroomId,
        detail: `${classroom?.name ?? classroomId}에 템플릿 ${templateIds.length}개를 배정했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { assignment });
      return;
    }

    if (path === '/teacher/pilot' && method === 'GET') {
      await requireTeacher(db, req);
      const classroomId = url.searchParams.get('classroomId') ?? 'all';
      const metrics = computePilotMetrics(db.sessions, classroomId);
      const sessions = (classroomId === 'all'
        ? db.sessions
        : db.sessions.filter((session) => session.classroomId === classroomId)
      )
        .slice()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      sendJson(res, 200, { metrics, sessions });
      return;
    }

    if (path === '/teacher/audit' && method === 'GET') {
      await requireTeacher(db, req);
      sendJson(res, 200, { auditLogs: auditForClient(db) });
      return;
    }

    if (path === '/teacher/retention' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const days = clamp(Number(body.days) || db.retentionDays, 7, 365);
      const apply = Boolean(body.apply);
      db.retentionDays = days;
      let deleted = 0;
      if (apply) {
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
        const keep: DesignSession[] = [];
        for (const session of db.sessions) {
          if (new Date(session.updatedAt).getTime() < cutoff) {
            deleted += 1;
          } else {
            keep.push(session);
          }
        }
        db.sessions = keep;
        appendAudit(db, {
          action: 'retention_cleanup',
          actorRole: 'teacher',
          actorUid: teacher.uid,
          detail: `${days}일이 지난 실험 기록 ${deleted}개를 정리했어요.`,
        });
      }
      await saveDatabase(db);
      sendJson(res, 200, { retentionDays: db.retentionDays, deleted });
      return;
    }

    if (path === '/teacher/session/delete' && method === 'POST') {
      const teacher = await requireTeacher(db, req);
      const body = await readJson(req);
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const session = getSession(db, sessionId);
      db.sessions = db.sessions.filter((item) => item.id !== sessionId);
      appendAudit(db, {
        action: 'session_deleted',
        actorRole: 'teacher',
        actorUid: teacher.uid,
        classroomId: session.classroomId,
        sessionId: session.id,
        detail: `${session.studentLabel} 학생의 실험 기록을 삭제했어요.`,
      });
      await saveDatabase(db);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (path === '/usage' && method === 'GET') {
      const student = optionalStudent(db, req);
      const teacher = await optionalTeacher(db, req);
      const uidValue = student?.uid ?? teacher?.uid;
      const today = new Date().toISOString().slice(0, 10);
      const rows = db.aiUsage.filter((item) => item.uid === uidValue && item.date === today);
      const total = rows.reduce((sum, item) => sum + item.calls, 0);
      sendJson(res, 200, {
        today,
        calls: total,
        limit: student ? 30 : teacher ? 80 : 0,
        ai: aiStatus(),
      });
      return;
    }

    if (path === '/teacher/roster' && method === 'GET') {
      await requireTeacher(db, req);
      const roster = Object.values(db.students)
        .map((student) => {
          const sessions = db.sessions.filter((session) => session.studentUid === student.uid);
          const latest = sessions.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
          return {
            ...student,
            sessionCount: sessions.length,
            latestStatus: latest?.status ?? null,
            latestUpdatedAt: latest?.updatedAt ?? null,
          };
        })
        .sort((a, b) => (b.latestUpdatedAt ?? '').localeCompare(a.latestUpdatedAt ?? ''));
      sendJson(res, 200, { roster });
      return;
    }

    if (path === '/reset' && method === 'POST') {
      if (process.env.STUDIO_ALLOW_RESET === '0') {
        throw new ApiError(403, 'RESET_DISABLED', '이 서버에서는 초기화를 사용할 수 없어요.');
      }
      await resetDatabase();
      sendJson(res, 200, { ok: true });
      return;
    }

    throw new ApiError(404, 'NOT_FOUND', 'API 주소를 찾을 수 없어요.');
  } catch (error) {
    sendError(res, error);
  }
}
