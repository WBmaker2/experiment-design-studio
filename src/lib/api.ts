import type {
  ActualData,
  AnalysisFeedback,
  AuditLog,
  Classroom,
  DesignReview,
  DesignSession,
  ExperimentDesign,
  ExperimentTemplate,
  SimulationRun,
  StudentProfile,
  TeacherAllowlistEntry,
  TemplateAssignment,
} from '../types';
import { firebaseAppCheckToken, firebaseIdToken } from './firebase';

const STUDENT_TOKEN_KEY = 'eds.studentToken';
const TEACHER_TOKEN_KEY = 'eds.teacherToken';
const PREFERENCE_KEY = 'eds.preferences';

export interface AiStatus {
  mode: 'live' | 'mock' | 'local';
  configured: boolean;
  provider?: 'gemini' | 'rules';
  model: string;
  promptVersion: string;
  message: string;
  keyLast4?: string;
}

export interface StudioAuthStatus {
  teacherMode: 'code' | 'google';
  appCheck: boolean;
}

export interface BootstrapResponse {
  mode: 'server';
  student: StudentProfile | null;
  teacher: boolean;
  isMaster: boolean;
  teacherProfile: { uid: string; name: string; email: string } | null;
  sessions: DesignSession[];
  customTemplates: ExperimentTemplate[];
  assignments: TemplateAssignment[];
  retentionDays: number;
  auditLogs: AuditLog[];
  ai: AiStatus;
  auth: StudioAuthStatus;
  serverTime: string;
  allowReset: boolean;
}

export interface HealthResponse {
  ok: boolean;
  mode: 'server';
  ai: AiStatus;
  auth: StudioAuthStatus;
  allowReset: boolean;
  time: string;
}

export interface TeacherAiKeyState {
  connected: boolean;
  provider: 'gemini';
  model: string;
  last4?: string;
  classrooms: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface TeacherAiKeyResponse {
  key: TeacherAiKeyState;
  model: string;
  availableClassrooms: Classroom[];
  usageByClassroom: Record<string, number>;
  dailyLimit: number;
}

export interface RosterEntry extends StudentProfile {
  sessionCount: number;
  latestStatus: DesignSession['status'] | null;
  latestUpdatedAt: string | null;
}

export interface UsageInfo {
  today: string;
  calls: number;
  limit: number;
  ai: AiStatus;
}

export class ApiError extends Error {
  code: string;
  status: number;
  retryable: boolean;
  constructor(status: number, code: string, message: string, retryable = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export function getStudentToken(): string | null {
  try {
    return window.localStorage.getItem(STUDENT_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getTeacherToken(): string | null {
  try {
    return window.localStorage.getItem(TEACHER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStudentToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(STUDENT_TOKEN_KEY, token);
    else window.localStorage.removeItem(STUDENT_TOKEN_KEY);
  } catch {
    // Storage may be unavailable.
  }
}

export function setTeacherToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TEACHER_TOKEN_KEY, token);
    else window.localStorage.removeItem(TEACHER_TOKEN_KEY);
  } catch {
    // Storage may be unavailable.
  }
}

export function clearAuthTokens() {
  setStudentToken(null);
  setTeacherToken(null);
}

export function loadPreferences(): { fontScale: 100 | 115 | 130 } {
  try {
    const raw = window.localStorage.getItem(PREFERENCE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      fontScale: parsed?.fontScale === 115 || parsed?.fontScale === 130 ? parsed.fontScale : 100,
    };
  } catch {
    return { fontScale: 100 };
  }
}

export function savePreferences(fontScale: 100 | 115 | 130) {
  try {
    window.localStorage.setItem(PREFERENCE_KEY, JSON.stringify({ fontScale }));
  } catch {
    // ignore
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  student?: boolean;
  teacher?: boolean;
  appCheck?: boolean;
  timeoutMs?: number;
}

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.student !== false) {
    const token = getStudentToken();
    if (token) headers['x-student-token'] = token;
  }
  if (options.teacher !== false) {
    const idToken = await firebaseIdToken();
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
    const token = getTeacherToken();
    if (token) headers['x-teacher-token'] = token;
  }
  if (options.appCheck !== false) {
    const appCheck = await firebaseAppCheckToken();
    if (appCheck) headers['x-firebase-appcheck'] = appCheck;
  }
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  try {
    const response = await fetch(`/api${path}`, {
      method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiError(
        response.status,
        'INVALID_SERVER_RESPONSE',
        '스튜디오 서버 응답을 읽지 못했어요.',
        true,
      );
    }
    if (!response.ok) {
      const envelope = parsed as {
        error?: { code?: string; message?: string; retryable?: boolean };
      } | null;
      throw new ApiError(
        response.status,
        envelope?.error?.code ?? 'SERVER_ERROR',
        envelope?.error?.message ?? '스튜디오 서버 요청에 실패했어요.',
        envelope?.error?.retryable ?? response.status >= 500,
      );
    }
    return parsed as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(408, 'TIMEOUT', '스튜디오 서버 응답이 늦어지고 있어요.', true);
    }
    throw new ApiError(503, 'SERVER_UNAVAILABLE', '스튜디오 서버에 연결하지 못했어요.', true);
  } finally {
    window.clearTimeout(timeout);
  }
}

export const api = {
  async health(): Promise<HealthResponse | null> {
    try {
      const response = await fetch('/api/health', {
        signal: AbortSignal.timeout(4_000),
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const data = (await response.json()) as HealthResponse;
      return data?.mode === 'server' ? data : null;
    } catch {
      return null;
    }
  },

  bootstrap(): Promise<BootstrapResponse> {
    return request<BootstrapResponse>('/bootstrap', { timeoutMs: 20_000 });
  },

  async joinClass(code: string, name: string): Promise<{
    profile: StudentProfile;
    token: string;
    classroom: { id: string; name: string };
  }> {
    const result = await request<{
      profile: StudentProfile;
      token: string;
      classroom: { id: string; name: string };
    }>('/joinClass', { body: { code, name }, student: false, teacher: false });
    setStudentToken(result.token);
    return result;
  },

  async teacherLogin(code: string): Promise<{
    teacher: boolean;
    profile: { uid: string; name: string; email: string };
    token: string;
  }> {
    const result = await request<{
      teacher: boolean;
      profile: { uid: string; name: string; email: string };
      token: string;
    }>('/teacherLogin', { body: { code }, student: false, teacher: false });
    setTeacherToken(result.token);
    return result;
  },

  async checkGeminiKey(apiKey: string): Promise<{
    ok: boolean;
    provider: 'gemini';
    model: string;
    latencyMs: number;
  }> {
    return request('/teacherKeyCheck', {
      body: { apiKey },
      student: false,
      teacher: false,
      timeoutMs: 30_000,
    });
  },

  async teacherLoginWithKey(
    apiKey: string,
    classroomIds: string[],
  ): Promise<{
    teacher: boolean;
    isMaster: boolean;
    token: string;
    profile: { uid: string; name: string; email: string };
    key: TeacherAiKeyState;
    classrooms: Classroom[];
  }> {
    const result = await request<{
      teacher: boolean;
      isMaster: boolean;
      token: string;
      profile: { uid: string; name: string; email: string };
      key: TeacherAiKeyState;
      classrooms: Classroom[];
    }>('/teacherLoginWithKey', {
      body: { apiKey, classroomIds },
      student: false,
      teacher: false,
      timeoutMs: 30_000,
    });
    setTeacherToken(result.token);
    return result;
  },

  teacherSession(): Promise<{
    teacher: boolean;
    isMaster: boolean;
    profile: { uid: string; name: string; email: string };
  }> {
    return request('/teacher/session', { body: {}, appCheck: true, timeoutMs: 25_000 });
  },

  teacherAiKey(): Promise<TeacherAiKeyResponse> {
    return request('/teacher/ai-key', { timeoutMs: 20_000 });
  },

  connectTeacherAiKey(apiKey: string, classroomIds: string[]): Promise<TeacherAiKeyResponse> {
    return request('/teacher/ai-key', {
      method: 'POST',
      body: { apiKey, classroomIds },
      timeoutMs: 30_000,
    });
  },

  disconnectTeacherAiKey(): Promise<{ ok: boolean }> {
    return request('/teacher/ai-key', { method: 'DELETE', body: {}, timeoutMs: 20_000 });
  },

  adminTeachers(): Promise<{
    teachers: TeacherAllowlistEntry[];
    masters: string[];
    master: { email: string; name: string };
  }> {
    return request('/admin/teachers', { timeoutMs: 20_000 });
  },

  adminAddTeacher(input: {
    email: string;
    name?: string;
    note?: string;
  }): Promise<{ teachers: TeacherAllowlistEntry[] }> {
    return request('/admin/teachers', { method: 'POST', body: input, timeoutMs: 20_000 });
  },

  adminUpdateTeacher(input: {
    email: string;
    nextEmail?: string;
    name?: string;
    note?: string;
  }): Promise<{ teachers: TeacherAllowlistEntry[] }> {
    return request('/admin/teachers', { method: 'PATCH', body: input, timeoutMs: 20_000 });
  },

  adminDeleteTeacher(email: string): Promise<{ teachers: TeacherAllowlistEntry[] }> {
    return request('/admin/teachers', { method: 'DELETE', body: { email }, timeoutMs: 20_000 });
  },

  logout(): Promise<{ ok: boolean }> {
    return request('/logout', { method: 'POST', body: {} });
  },

  designStart(templateId: string, useExample = false): Promise<{ session: DesignSession }> {
    return request('/design/start', { body: { templateId, useExample } });
  },

  designSave(sessionId: string, design: ExperimentDesign): Promise<{ ok: boolean }> {
    return request('/design/save', { body: { sessionId, design } });
  },

  designSubmit(sessionId: string): Promise<{ session: DesignSession }> {
    return request('/design/submit', { body: { sessionId } });
  },

  designReview(sessionId: string): Promise<{ review: DesignReview; session: DesignSession }> {
    return request('/design/review', { body: { sessionId }, timeoutMs: 90_000 });
  },

  designHint(sessionId: string, step: number): Promise<{ hint: string | null; hintsUsed: number }> {
    return request('/design/hint', { body: { sessionId, step }, timeoutMs: 30_000 });
  },

  runSimulation(sessionId: string): Promise<{ run: SimulationRun; session: DesignSession }> {
    return request('/simulation/run', { body: { sessionId }, timeoutMs: 30_000 });
  },

  saveAnalysis(
    sessionId: string,
    input: { claim: string; evidence: string; reasoning: string },
  ): Promise<{ ok: boolean }> {
    return request('/analysis/save', { body: { sessionId, ...input } });
  },

  reviewAnalysis(
    sessionId: string,
    input: { claim: string; evidence: string; reasoning: string },
  ): Promise<{ feedback: AnalysisFeedback; session: DesignSession }> {
    return request('/analysis/review', { body: { sessionId, ...input }, timeoutMs: 90_000 });
  },

  generateReport(sessionId: string, reflection: string): Promise<{ session: DesignSession }> {
    return request('/report/generate', { body: { sessionId, reflection }, timeoutMs: 60_000 });
  },

  updateReflection(sessionId: string, reflection: string): Promise<{ session: DesignSession }> {
    return request('/reflection', { body: { sessionId, reflection } });
  },

  requestTeacherApproval(sessionId: string): Promise<{ session: DesignSession }> {
    return request('/teacher/request', { body: { sessionId } });
  },

  teacherApprove(
    sessionId: string,
    approved: boolean,
    note: string,
  ): Promise<{ session: DesignSession }> {
    return request('/teacher/approve', { body: { sessionId, approved, note } });
  },

  saveTeacherNote(sessionId: string, note: string): Promise<{ session: DesignSession }> {
    return request('/teacher/note', { body: { sessionId, note } });
  },

  saveActualData(
    sessionId: string,
    conditions: { value: number; trials: number[] }[],
    note: string,
  ): Promise<{ actualData: ActualData; session: DesignSession }> {
    return request('/actual-data', { body: { sessionId, conditions, note } });
  },

  createTemplate(template: ExperimentTemplate): Promise<{ template: ExperimentTemplate }> {
    return request('/templates', { body: { template } });
  },

  setTemplateStatus(
    templateId: string,
    status: ExperimentTemplate['status'],
  ): Promise<{ template: ExperimentTemplate }> {
    return request('/templates/status', { body: { templateId, status } });
  },

  assignTemplates(
    classroomId: string,
    templateIds: string[],
  ): Promise<{ assignment: TemplateAssignment }> {
    return request('/templates/assign', { body: { classroomId, templateIds } });
  },

  pilot(classroomId = 'all'): Promise<{ sessions: DesignSession[] }> {
    return request(`/teacher/pilot?classroomId=${encodeURIComponent(classroomId)}`);
  },

  audit(): Promise<{ auditLogs: AuditLog[] }> {
    return request('/teacher/audit');
  },

  retention(days: number, apply: boolean): Promise<{ retentionDays: number; deleted: number }> {
    return request('/teacher/retention', { body: { days, apply } });
  },

  deleteSession(sessionId: string): Promise<{ ok: boolean }> {
    return request('/teacher/session/delete', { body: { sessionId } });
  },

  roster(): Promise<{ roster: RosterEntry[] }> {
    return request('/teacher/roster');
  },

  usage(): Promise<UsageInfo> {
    return request('/usage');
  },

  reset(): Promise<{ ok: boolean }> {
    return request('/reset', { body: {}, student: false, teacher: false });
  },
};
