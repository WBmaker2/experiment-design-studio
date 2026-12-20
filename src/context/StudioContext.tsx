import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BUILTIN_TEMPLATES, CLASSROOMS } from '../data/studio';
import type {
  AnalysisFeedback,
  ApplyResult,
  AuditLog,
  Classroom,
  DesignSession,
  ExperimentDesign,
  ExperimentTemplate,
  SimulationRun,
  StudentProfile,
  TemplateAssignment,
} from '../types';
import {
  createEmptyDesign,
  createExampleDesign,
  evaluateDesign,
  syncDesign,
} from '../lib/design';
import { analysisSnapshot, evaluateAnalysis } from '../lib/analysis';
import { buildReport } from '../lib/report';
import { simulateExperiment } from '../lib/simulation';
import { buildActualData, type ActualConditionInput } from '../lib/actual';
import { delay, nowIso, uid } from '../lib/utils';
import {
  ApiError,
  api,
  clearAuthTokens,
  getStudentToken,
  getTeacherToken,
  savePreferences,
  setStudentToken,
  setTeacherToken,
  type AiStatus,
  type BootstrapResponse,
  type StudioAuthStatus,
} from '../lib/api';
import {
  currentFirebaseUser,
  firebaseAuthErrorCode,
  signInTeacherWithGoogle,
  signOutFirebase,
  waitForFirebaseUser,
} from '../lib/firebase';

const STORAGE_KEY = 'experiment-design-studio.v1';
const STORE_VERSION = 1;

type FontScale = 100 | 115 | 130;
type BackendMode = 'booting' | 'local' | 'server';

interface PersistedState {
  version: number;
  student: StudentProfile | null;
  teacher: boolean;
  sessions: DesignSession[];
  customTemplates: ExperimentTemplate[];
  assignments: TemplateAssignment[];
  auditLogs: AuditLog[];
  retentionDays: number;
  fontScale: FontScale;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'caution';
}

interface StudioContextValue {
  ready: boolean;
  mode: BackendMode;
  aiStatus: AiStatus;
  authMode: StudioAuthStatus['teacherMode'];
  appCheckEnabled: boolean;
  allowReset: boolean;
  student: StudentProfile | null;
  teacher: boolean;
  isMaster: boolean;
  sessions: DesignSession[];
  mySessions: DesignSession[];
  templates: ExperimentTemplate[];
  availableTemplates: ExperimentTemplate[];
  customTemplates: ExperimentTemplate[];
  assignments: TemplateAssignment[];
  auditLogs: AuditLog[];
  retentionDays: number;
  fontScale: FontScale;
  toast: ToastState | null;
  classrooms: Classroom[];
  notify: (message: string, tone?: ToastState['tone']) => void;
  dismissToast: () => void;
  setFontScale: (scale: FontScale) => void;
  refresh: () => Promise<void>;
  joinClass: (code: string, name: string) => Promise<ApplyResult>;
  leaveClass: () => void;
  loginDevTeacher: () => Promise<ApplyResult>;
  loginTeacherWithKey: (apiKey: string, classroomIds: string[]) => Promise<ApplyResult>;
  loginTeacherWithGoogle: () => Promise<ApplyResult>;
  logoutTeacher: () => void;
  getTemplate: (templateId: string) => ExperimentTemplate | undefined;
  getClassroom: (classroomId: string) => Classroom | undefined;
  getSession: (sessionId: string) => DesignSession | undefined;
  createSession: (templateId: string, useExample?: boolean) => Promise<DesignSession | null>;
  updateDesign: (sessionId: string, design: ExperimentDesign) => void;
  submitForReview: (sessionId: string) => Promise<boolean>;
  runReview: (sessionId: string) => Promise<boolean>;
  addHint: (sessionId: string, step: number) => Promise<string | null>;
  beginAnalysis: (sessionId: string) => void;
  runSimulation: (sessionId: string) => Promise<SimulationRun | null>;
  saveAnalysisNote: (sessionId: string, claim: string, evidence: string, reasoning: string) => void;
  reviewAnalysis: (
    sessionId: string,
    input: { claim: string; evidence: string; reasoning: string },
  ) => Promise<AnalysisFeedback | null>;
  finalizeReport: (sessionId: string, reflection: string) => Promise<boolean>;
  updateReflection: (sessionId: string, reflection: string) => void;
  requestTeacherApproval: (sessionId: string) => void;
  teacherApprove: (sessionId: string, approved: boolean, note: string) => Promise<boolean>;
  saveTeacherNote: (sessionId: string, note: string) => void;
  saveActualData: (
    sessionId: string,
    conditions: ActualConditionInput[],
    note: string,
  ) => Promise<boolean>;
  addCustomTemplate: (template: ExperimentTemplate) => Promise<ExperimentTemplate | null>;
  setTemplateStatus: (
    templateId: string,
    status: ExperimentTemplate['status'],
  ) => Promise<void>;
  assignTemplates: (classroomId: string, templateIds: string[]) => Promise<boolean>;
  updateRetention: (days: number, apply: boolean) => Promise<number>;
  deleteSession: (sessionId: string) => Promise<boolean>;
  resetAll: () => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const LOCAL_AI_STATUS: AiStatus = {
  mode: 'local',
  configured: false,
  provider: 'rules',
  model: 'lumi-rules',
  promptVersion: 'lumi-rules-v1',
  message: '브라우저 규칙과 채점표로 동작하는 체험 멘토예요.',
};

function defaultStore(fontScale: FontScale = 100): PersistedState {
  return {
    version: STORE_VERSION,
    student: null,
    teacher: false,
    sessions: [],
    customTemplates: [],
    assignments: [],
    auditLogs: [],
    retentionDays: 30,
    fontScale,
  };
}

function loadStore(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (parsed.version !== STORE_VERSION) return defaultStore();
    return {
      ...defaultStore(),
      ...parsed,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      customTemplates: Array.isArray(parsed.customTemplates) ? parsed.customTemplates : [],
      assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      retentionDays: typeof parsed.retentionDays === 'number' ? parsed.retentionDays : 30,
      fontScale: parsed.fontScale === 115 || parsed.fontScale === 130 ? parsed.fontScale : 100,
    };
  } catch {
    return defaultStore();
  }
}

function sanitizeLabel(name: string): { ok: boolean; message: string; value: string } {
  const value = name.trim().replace(/\s+/g, ' ');
  if (value.length < 2 || value.length > 12) {
    return { ok: false, message: '별명은 2~12자로 정해 주세요.', value };
  }
  if (/@|https?:|01[016789]-?\d{3,4}-?\d{4}/.test(value)) {
    return { ok: false, message: '이메일이나 전화번호 대신 별명을 써 주세요.', value };
  }
  return { ok: true, message: '', value };
}

function messageFor(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function makeLocalAudit(entry: Omit<AuditLog, 'id' | 'createdAt'>): AuditLog {
  return {
    ...entry,
    id: uid('audit_'),
    createdAt: nowIso(),
  };
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadStore);
  const [mode, setMode] = useState<BackendMode>('booting');
  const [ready, setReady] = useState(false);
  const [serverAi, setServerAi] = useState<AiStatus | null>(null);
  const [isMaster, setIsMaster] = useState(false);
  const [authMode, setAuthMode] = useState<StudioAuthStatus['teacherMode']>(
    import.meta.env.DEV ? 'code' : 'google',
  );
  const [appCheckEnabled, setAppCheckEnabled] = useState(false);
  const [allowReset, setAllowReset] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);
  const inFlightReviews = useRef(new Map<string, Promise<boolean>>());
  const bootStarted = useRef(false);

  const notify = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${(17 * state.fontScale) / 100}px`;
    savePreferences(state.fontScale);
  }, [state.fontScale]);

  useEffect(() => {
    if (mode !== 'local') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage may be unavailable in private mode. The app still works for the session.
    }
  }, [state, mode]);

  const applyBootstrap = useCallback((data: BootstrapResponse) => {
    setIsMaster(Boolean(data.isMaster));
    setState((prev) => ({
      ...prev,
      student: data.student,
      teacher: data.teacher,
      sessions: data.sessions,
      customTemplates: data.customTemplates,
      assignments: data.assignments,
      auditLogs: data.auditLogs,
      retentionDays: data.retentionDays,
    }));
    setServerAi(data.ai);
    setAllowReset(data.allowReset);
    if (data.auth) {
      setAuthMode(data.auth.teacherMode);
      setAppCheckEnabled(Boolean(data.auth.appCheck));
    }
  }, []);

  const clearServerState = useCallback(() => {
    setIsMaster(false);
    setState((prev) => ({
      ...prev,
      student: null,
      teacher: false,
      sessions: [],
      customTemplates: [],
      assignments: [],
      auditLogs: [],
      retentionDays: 30,
    }));
  }, []);

  const refresh = useCallback(async () => {
    if (mode !== 'server') return;
    try {
      const data = await api.bootstrap();
      applyBootstrap(data);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        ['UNAUTHENTICATED', 'TEACHER_ONLY', 'INVALID_ID_TOKEN', 'TEACHER_LOGIN_REQUIRED'].includes(
          error.code,
        )
      ) {
        clearAuthTokens();
        clearServerState();
      } else {
        notify(messageFor(error, '서버 기록을 새로 불러오지 못했어요.'), 'caution');
      }
    }
  }, [applyBootstrap, clearServerState, mode, notify]);

  useEffect(() => {
    if (bootStarted.current) return;
    bootStarted.current = true;
    if (import.meta.env.VITE_API_MODE === 'local') {
      setMode('local');
      setReady(true);
      return;
    }
    (async () => {
      const health = await api.health();
      if (!health) {
        setMode('local');
        setReady(true);
        return;
      }
      setMode('server');
      setServerAi(health.ai);
      setAllowReset(health.allowReset);
      setAuthMode(health.auth?.teacherMode ?? 'code');
      setAppCheckEnabled(Boolean(health.auth?.appCheck));

      const googleMode = health.auth?.teacherMode === 'google';
      if (googleMode) await waitForFirebaseUser();
      const hasKeyToken = Boolean(getTeacherToken());
      const hasGoogleSession = googleMode && Boolean(currentFirebaseUser());
      const hasTeacher = hasKeyToken || hasGoogleSession;

      if (googleMode && hasGoogleSession && !hasKeyToken) {
        try {
          await api.teacherSession();
        } catch {
          // Not an allowlisted master account. Bootstrap still works.
        }
      }

      if (getStudentToken() || hasTeacher) {
        try {
          let data: BootstrapResponse;
          try {
            data = await api.bootstrap();
          } catch (error) {
            // App Check can be a moment behind a hard refresh or a new service worker.
            if (error instanceof ApiError && error.code.startsWith('APP_CHECK')) {
              await delay(900);
              data = await api.bootstrap();
            } else {
              throw error;
            }
          }
          applyBootstrap(data);
        } catch (error) {
          if (
            error instanceof ApiError &&
            error.status === 401 &&
            ['UNAUTHENTICATED', 'TEACHER_ONLY', 'INVALID_ID_TOKEN', 'TEACHER_LOGIN_REQUIRED'].includes(
              error.code,
            )
          ) {
            clearAuthTokens();
          }
          clearServerState();
        }
      } else {
        clearServerState();
      }
      setReady(true);
    })();
  }, [applyBootstrap, clearServerState]);

  const logLocalAudit = useCallback((entry: Omit<AuditLog, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      auditLogs: [makeLocalAudit(entry), ...prev.auditLogs].slice(0, 100),
    }));
  }, []);

  const allTemplates = useMemo(
    () => [...BUILTIN_TEMPLATES, ...state.customTemplates],
    [state.customTemplates],
  );

  const templates = useMemo(
    () => allTemplates.filter((item) => item.status === 'published'),
    [allTemplates],
  );

  const availableTemplates = useMemo(() => {
    const classroomId = state.student?.classroomId;
    if (!classroomId) return templates;
    const assignment = state.assignments.find((item) => item.classroomId === classroomId);
    if (!assignment?.templateIds.length) return templates;
    return templates.filter((template) => assignment.templateIds.includes(template.id));
  }, [state.assignments, state.student, templates]);

  const getTemplate = useCallback(
    (templateId: string) => allTemplates.find((template) => template.id === templateId),
    [allTemplates],
  );

  const getClassroom = useCallback(
    (classroomId: string) => CLASSROOMS.find((item) => item.id === classroomId),
    [],
  );

  const getSession = useCallback(
    (sessionId: string) => state.sessions.find((session) => session.id === sessionId),
    [state.sessions],
  );

  const mySessions = useMemo(
    () =>
      state.student
        ? state.sessions
            .filter((session) => session.studentUid === state.student?.uid)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        : [],
    [state.sessions, state.student],
  );

  const joinClass = useCallback(
    async (code: string, name: string): Promise<ApplyResult> => {
      if (mode === 'server') {
        try {
          const result = await api.joinClass(code, name);
          setState((prev) => ({ ...prev, student: result.profile }));
          await refresh();
          return {
            ok: true,
            message: `${result.profile.classroomName} 연구소에 입장했어요.`,
          };
        } catch (error) {
          return {
            ok: false,
            message: messageFor(error, '학급에 입장하지 못했어요. 다시 시도해 주세요.'),
          };
        }
      }
      const classroom = CLASSROOMS.find(
        (item) => item.id.toLowerCase() === code.trim().toLowerCase(),
      );
      const label = sanitizeLabel(name);
      if (!classroom) {
        return { ok: false, message: '학급 코드를 다시 확인해 주세요. 체험용 코드는 LUMI-5-2예요.' };
      }
      if (!label.ok) return { ok: false, message: label.message };
      const profile: StudentProfile = {
        uid: uid('stu_'),
        name: label.value,
        classroomId: classroom.id,
        classroomName: classroom.name,
        joinedAt: nowIso(),
      };
      setState((prev) => ({ ...prev, student: profile }));
      logLocalAudit({
        action: 'student_join',
        actorRole: 'student',
        actorUid: profile.uid,
        classroomId: classroom.id,
        detail: `${profile.name} 학생이 ${classroom.name}에 입장했어요.`,
      });
      return { ok: true, message: `${classroom.name} 연구소에 입장했어요.` };
    },
    [logLocalAudit, mode, refresh],
  );

  const leaveClass = useCallback(() => {
    if (mode === 'server') {
      setStudentToken(null);
      setState((prev) => ({ ...prev, student: null }));
      if (getTeacherToken()) {
        void refresh();
      } else {
        setState((prev) => ({ ...prev, sessions: [] }));
      }
      return;
    }
    setState((prev) => ({ ...prev, student: null }));
  }, [mode, refresh]);

  /**
   * Local development only. The deployed app signs teachers in with their
   * Gemini API key, so no teacher code is shown to users.
   */
  const loginDevTeacher = useCallback(async (): Promise<ApplyResult> => {
    if (!import.meta.env.DEV) {
      return {
        ok: false,
        message: '개발용 교사 입장은 개발 환경에서만 사용할 수 있어요.',
      };
    }
    if (authMode === 'google') {
      return { ok: false, message: '이 서버는 Gemini API 키 로그인을 사용해요.' };
    }
    if (mode === 'server') {
      try {
        await api.teacherLogin('LUMI-TEACHER');
        setIsMaster(false);
        setState((prev) => ({ ...prev, teacher: true }));
        await refresh();
        return { ok: true, message: '개발용 교사 세션으로 들어왔어요.' };
      } catch (error) {
        return {
          ok: false,
          message: messageFor(error, '개발용 교사 화면에 들어가지 못했어요.'),
        };
      }
    }
    setIsMaster(false);
    setState((prev) => ({ ...prev, teacher: true }));
    logLocalAudit({
      action: 'teacher_login',
      actorRole: 'teacher',
      actorUid: 'teacher_local',
      detail: '체험 교사가 교사 화면에 들어왔어요.',
    });
    return { ok: true, message: '교사 모드로 들어왔어요.' };
  }, [authMode, logLocalAudit, mode, refresh]);

  const loginTeacherWithKey = useCallback(
    async (apiKey: string, classroomIds: string[]): Promise<ApplyResult> => {
      try {
        const session = await api.teacherLoginWithKey(apiKey, classroomIds);
        // A leftover master Google session must not shadow the key session.
        if (authMode === 'google') await signOutFirebase();
        setIsMaster(false);
        setState((prev) => ({ ...prev, teacher: true }));
        await refresh();
        const last4 = session.key.last4 ? ` (끝 ${session.key.last4})` : '';
        return {
          ok: true,
          message: `Gemini API 키를 연결하고 교사 모드에 들어왔어요${last4}.`,
          isMaster: false,
        };
      } catch (error) {
        return {
          ok: false,
          message: messageFor(error, 'Gemini API 키를 확인하지 못했어요. 다시 시도해 주세요.'),
        };
      }
    },
    [authMode, refresh],
  );

  const loginTeacherWithGoogle = useCallback(async (): Promise<ApplyResult> => {
    try {
      setTeacherToken(null);
      const credential = await signInTeacherWithGoogle();
      const session = await api.teacherSession();
      setIsMaster(Boolean(session.isMaster));
      setState((prev) => ({ ...prev, teacher: true }));
      await refresh();
      const email = credential.user.email ?? 'Google 계정';
      return {
        ok: true,
        message: session.isMaster
          ? `${email} 마스터 계정으로 들어왔어요.`
          : `${email}으로 교사 모드에 들어왔어요.`,
        isMaster: Boolean(session.isMaster),
      };
    } catch (error) {
      if (error instanceof ApiError) {
        await signOutFirebase();
        return { ok: false, message: error.message };
      }
      const code = firebaseAuthErrorCode(error);
      const messages: Record<string, string> = {
        'auth/popup-closed-by-user': '로그인 창을 닫았어요. 다시 시도해 주세요.',
        'auth/cancelled-popup-request': '로그인 창이 이미 열려 있어요.',
        'auth/popup-blocked': '브라우저가 로그인 창을 막았어요. 팝업을 허용해 주세요.',
        'auth/unauthorized-domain':
          '이 주소는 Firebase 로그인 승인 도메인에 없어요. 배포 담당자에게 알려 주세요.',
        'auth/operation-not-allowed': 'Google 로그인이 아직 사용 설정되지 않았어요.',
        'auth/network-request-failed': '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
      };
      return {
        ok: false,
        message: messages[code] ?? 'Google 로그인을 마치지 못했어요. 다시 시도해 주세요.',
      };
    }
  }, [refresh]);

  const logoutTeacher = useCallback(() => {
    if (mode === 'server') {
      if (authMode === 'google') void signOutFirebase();
      setTeacherToken(null);
      setIsMaster(false);
      setState((prev) => ({ ...prev, teacher: false }));
      if (getStudentToken()) void refresh();
      else setState((prev) => ({ ...prev, sessions: [], auditLogs: [], customTemplates: [] }));
      return;
    }
    setIsMaster(false);
    setState((prev) => ({ ...prev, teacher: false }));
  }, [authMode, mode, refresh]);

  const setFontScale = useCallback((scale: FontScale) => {
    setState((prev) => ({ ...prev, fontScale: scale }));
  }, []);

  const createSession = useCallback(
    async (templateId: string, useExample = false): Promise<DesignSession | null> => {
      const template = templates.find((item) => item.id === templateId);
      if (!template || !state.student) return null;
      if (mode === 'server') {
        try {
          const { session } = await api.designStart(templateId, useExample);
          setState((prev) => ({ ...prev, sessions: [session, ...prev.sessions] }));
          return session;
        } catch (error) {
          notify(messageFor(error, '실험을 시작하지 못했어요.'), 'caution');
          return null;
        }
      }
      const design = useExample ? createExampleDesign(template) : createEmptyDesign(template);
      const now = nowIso();
      const session: DesignSession = {
        id: uid('ses_'),
        templateId,
        classroomId: state.student.classroomId,
        studentUid: state.student.uid,
        studentLabel: state.student.name,
        status: 'designing',
        design,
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
      setState((prev) => ({ ...prev, sessions: [session, ...prev.sessions] }));
      logLocalAudit({
        action: 'session_created',
        actorRole: 'student',
        actorUid: state.student.uid,
        classroomId: state.student.classroomId,
        sessionId: session.id,
        detail: `${state.student.name} 학생이 ${template.title} 설계를 시작했어요.`,
      });
      return session;
    },
    [logLocalAudit, mode, notify, state.student, templates],
  );

  const updateDesign = useCallback(
    (sessionId: string, design: ExperimentDesign) => {
      const next = syncDesign(design);
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) => {
          if (session.id !== sessionId) return session;
          if (!['designing', 'needs_revision'].includes(session.status)) return session;
          return { ...session, design: next, updatedAt: nowIso() };
        }),
      }));
      if (mode === 'server') {
        void api.designSave(sessionId, next).catch((error) => {
          notify(messageFor(error, '설계를 서버에 저장하지 못했어요.'), 'caution');
        });
      }
    },
    [mode, notify],
  );

  const submitForReview = useCallback(
    async (sessionId: string): Promise<boolean> => {
      if (mode === 'server') {
        try {
          const { session } = await api.designSubmit(sessionId);
          setState((prev) => ({
            ...prev,
            sessions: prev.sessions.map((item) => (item.id === sessionId ? session : item)),
          }));
          return true;
        } catch (error) {
          await refresh();
          notify(messageFor(error, '검토 요청을 보내지 못했어요.'), 'caution');
          return false;
        }
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === sessionId
            ? { ...session, status: 'reviewing', updatedAt: nowIso() }
            : session,
        ),
      }));
      return true;
    },
    [mode, notify, refresh],
  );

  const runReview = useCallback(
    async (sessionId: string): Promise<boolean> => {
      const existing = inFlightReviews.current.get(sessionId);
      if (existing) return existing;
      const task = (async () => {
        if (mode === 'server') {
          try {
            const { review, session } = await api.designReview(sessionId);
            setState((prev) => ({
              ...prev,
              sessions: prev.sessions.map((item) => (item.id === sessionId ? session : item)),
            }));
            return review.status === 'ready';
          } catch (error) {
            await refresh();
            notify(messageFor(error, '검토를 받지 못했어요. 잠시 뒤 다시 시도해 주세요.'), 'caution');
            return false;
          }
        }
        const session = state.sessions.find((item) => item.id === sessionId);
        const template = session ? getTemplate(session.templateId) : undefined;
        if (!session || !template) return false;
        await delay(1250);
        const { review, safetyFlags } = evaluateDesign(session.design, template);
        setState((prev) => ({
          ...prev,
          sessions: prev.sessions.map((item) =>
            item.id === sessionId
              ? {
                  ...item,
                  status: review.status === 'ready' ? 'approved' : 'needs_revision',
                  reviews: [...item.reviews, review],
                  designScore: review.total,
                  safetyFlags,
                  updatedAt: nowIso(),
                }
              : item,
          ),
        }));
        logLocalAudit({
          action: 'design_reviewed',
          actorRole: 'student',
          actorUid: session.studentUid,
          classroomId: session.classroomId,
          sessionId,
          detail: `${session.studentLabel} 학생의 설계를 검토했어요. ${review.total}점.`,
        });
        return review.status === 'ready';
      })().finally(() => {
        inFlightReviews.current.delete(sessionId);
      });
      inFlightReviews.current.set(sessionId, task);
      return task;
    },
    [getTemplate, logLocalAudit, mode, notify, refresh, state.sessions],
  );

  const addHint = useCallback(
    async (sessionId: string, step: number): Promise<string | null> => {
      if (mode === 'server') {
        try {
          const result = await api.designHint(sessionId, step);
          setState((prev) => ({
            ...prev,
            sessions: prev.sessions.map((session) =>
              session.id === sessionId
                ? { ...session, hintsUsed: result.hintsUsed, updatedAt: nowIso() }
                : session,
            ),
          }));
          return result.hint;
        } catch {
          return null;
        }
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === sessionId
            ? { ...session, hintsUsed: session.hintsUsed + 1, updatedAt: nowIso() }
            : session,
        ),
      }));
      return null;
    },
    [mode],
  );

  const beginAnalysis = useCallback((sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) =>
        session.id === sessionId && session.status === 'approved'
          ? { ...session, status: 'analyzing', updatedAt: nowIso() }
          : session,
      ),
    }));
  }, []);

  const runSimulation = useCallback(
    async (sessionId: string): Promise<SimulationRun | null> => {
      if (mode === 'server') {
        try {
          const { run, session } = await api.runSimulation(sessionId);
          setState((prev) => ({
            ...prev,
            sessions: prev.sessions.map((item) => (item.id === sessionId ? session : item)),
          }));
          return run;
        } catch (error) {
          notify(messageFor(error, '시뮬레이션을 실행하지 못했어요.'), 'caution');
          return null;
        }
      }
      const session = state.sessions.find((item) => item.id === sessionId);
      if (!session) return null;
      const template = getTemplate(session.templateId);
      if (!template) return null;
      const independent = session.design.variables.independent[0];
      const values = (independent?.values?.length
        ? independent.values
        : template.simulation.independent.values
      )
        .filter((value) => Number.isFinite(value))
        .slice()
        .sort((a, b) => a - b);
      if (values.length < 2) return null;
      const run = simulateExperiment({
        sessionId,
        templateId: session.templateId,
        runIndex: session.runs.length,
        kind: template.simulation.kind,
        values,
        unit: independent?.unit || template.simulation.independent.unit,
        trials: Math.max(3, session.design.dataPlan.trials),
        decimals: template.simulation.dependent.decimals,
        labels: independent?.labels,
      });
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((item) =>
          item.id === sessionId
            ? {
                ...item,
                runs: [...item.runs, run],
                status: item.status === 'approved' ? 'analyzing' : item.status,
                updatedAt: nowIso(),
              }
            : item,
        ),
      }));
      logLocalAudit({
        action: 'simulation_run',
        actorRole: 'student',
        actorUid: session.studentUid,
        classroomId: session.classroomId,
        sessionId,
        detail: `${session.studentLabel} 학생이 시뮬레이션을 실행했어요.`,
      });
      return run;
    },
    [getTemplate, logLocalAudit, mode, notify, state.sessions],
  );

  const saveAnalysisNote = useCallback(
    (sessionId: string, claim: string, evidence: string, reasoning: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                status: 'analyzing',
                analysis: {
                  claim,
                  evidence,
                  reasoning,
                  feedback: session.analysis?.feedback,
                  reviewedSnapshot: session.analysis?.reviewedSnapshot,
                  updatedAt: nowIso(),
                },
                updatedAt: nowIso(),
              }
            : session,
        ),
      }));
      if (mode === 'server') {
        void api.saveAnalysis(sessionId, { claim, evidence, reasoning }).catch((error) => {
          notify(messageFor(error, '분석 내용을 서버에 저장하지 못했어요.'), 'caution');
        });
      }
    },
    [mode, notify],
  );

  const reviewAnalysis = useCallback(
    async (
      sessionId: string,
      input: { claim: string; evidence: string; reasoning: string },
    ): Promise<AnalysisFeedback | null> => {
      if (mode === 'server') {
        try {
          const { feedback } = await api.reviewAnalysis(sessionId, input);
          await refresh();
          return feedback;
        } catch (error) {
          notify(messageFor(error, '분석 피드백을 받지 못했어요.'), 'caution');
          return null;
        }
      }
      const session = state.sessions.find((item) => item.id === sessionId);
      if (!session) return null;
      const template = getTemplate(session.templateId);
      if (!template) return null;
      const run = session.runs[session.runs.length - 1];
      const designScore =
        session.designScore ?? session.reviews[session.reviews.length - 1]?.total;
      const feedback = evaluateAnalysis(input, template, run, designScore);
      const snapshot = analysisSnapshot(input);
      const now = nowIso();
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((item) =>
          item.id === sessionId
            ? {
                ...item,
                analysis: {
                  claim: input.claim,
                  evidence: input.evidence,
                  reasoning: input.reasoning,
                  feedback,
                  reviewedSnapshot: snapshot,
                  updatedAt: now,
                },
                analysisScore: feedback.analysisScore,
                finalScore: feedback.finalScore,
                rank: feedback.rank,
                status: 'analyzing',
                updatedAt: now,
              }
            : item,
        ),
      }));
      logLocalAudit({
        action: 'analysis_reviewed',
        actorRole: 'student',
        actorUid: session.studentUid,
        classroomId: session.classroomId,
        sessionId,
        detail: `${session.studentLabel} 학생의 분석을 검토했어요. ${feedback.analysisScore}점.`,
      });
      return feedback;
    },
    [getTemplate, logLocalAudit, mode, notify, refresh, state.sessions],
  );

  const finalizeReport = useCallback(
    async (sessionId: string, reflection: string): Promise<boolean> => {
      if (mode === 'server') {
        try {
          await api.generateReport(sessionId, reflection);
          await refresh();
          return true;
        } catch (error) {
          notify(messageFor(error, '보고서를 완성하지 못했어요.'), 'caution');
          return false;
        }
      }
      const session = state.sessions.find((item) => item.id === sessionId);
      if (!session) return false;
      const template = getTemplate(session.templateId);
      if (!template || !session.analysis?.feedback) return false;
      const run = session.runs[session.runs.length - 1];
      const analysis = {
        ...session.analysis,
        claim: session.analysis.claim.trim(),
        evidence: session.analysis.evidence.trim(),
        reasoning: session.analysis.reasoning.trim(),
      };
      const report = buildReport(session.design, template, run, analysis, reflection);
      const finalScore = session.analysis.feedback.finalScore ?? session.finalScore;
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((item) =>
          item.id === sessionId
            ? {
                ...item,
                report,
                finalScore,
                rank: session.analysis?.feedback?.rank ?? item.rank,
                status: 'report',
                updatedAt: nowIso(),
              }
            : item,
        ),
      }));
      logLocalAudit({
        action: 'report_completed',
        actorRole: 'student',
        actorUid: session.studentUid,
        classroomId: session.classroomId,
        sessionId,
        detail: `${session.studentLabel} 학생이 실험 보고서를 완성했어요.`,
      });
      return true;
    },
    [getTemplate, logLocalAudit, mode, notify, refresh, state.sessions],
  );

  const updateReflection = useCallback(
    (sessionId: string, reflection: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === sessionId && session.report
            ? {
                ...session,
                report: { ...session.report, reflection },
                updatedAt: nowIso(),
              }
            : session,
        ),
      }));
      if (mode === 'server') {
        void api.updateReflection(sessionId, reflection).catch((error) => {
          notify(messageFor(error, '성찰을 저장하지 못했어요.'), 'caution');
        });
      }
    },
    [mode, notify],
  );

  const requestTeacherApproval = useCallback(
    (sessionId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === sessionId
            ? { ...session, teacherApprovalRequested: true, updatedAt: nowIso() }
            : session,
        ),
      }));
      if (mode === 'server') {
        void api.requestTeacherApproval(sessionId).then(
          () => refresh(),
          (error) => notify(messageFor(error, '확인 요청을 보내지 못했어요.'), 'caution'),
        );
      } else {
        const session = state.sessions.find((item) => item.id === sessionId);
        if (session) {
          logLocalAudit({
            action: 'approval_requested',
            actorRole: 'student',
            actorUid: session.studentUid,
            classroomId: session.classroomId,
            sessionId,
            detail: `${session.studentLabel} 학생이 실제 실험 확인을 요청했어요.`,
          });
        }
      }
    },
    [logLocalAudit, mode, notify, refresh, state.sessions],
  );

  const teacherApprove = useCallback(
    async (sessionId: string, approved: boolean, note: string): Promise<boolean> => {
      if (mode === 'server') {
        try {
          const { session } = await api.teacherApprove(sessionId, approved, note);
          setState((prev) => ({
            ...prev,
            sessions: prev.sessions.map((item) => (item.id === sessionId ? session : item)),
          }));
          return true;
        } catch (error) {
          notify(messageFor(error, '승인 처리를 하지 못했어요.'), 'caution');
          return false;
        }
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                teacherApproved: approved,
                teacherApprovalRequested: false,
                teacherNote: note,
                updatedAt: nowIso(),
              }
            : session,
        ),
      }));
      const session = state.sessions.find((item) => item.id === sessionId);
      if (session) {
        logLocalAudit({
          action: approved ? 'teacher_approved' : 'teacher_rejected',
          actorRole: 'teacher',
          actorUid: 'teacher_local',
          classroomId: session.classroomId,
          sessionId,
          detail: approved
            ? `${session.studentLabel} 학생의 실제 실험을 승인했어요.`
            : `${session.studentLabel} 학생의 실제 실험을 반려했어요.`,
        });
      }
      return true;
    },
    [logLocalAudit, mode, notify, state.sessions],
  );

  const saveTeacherNote = useCallback(
    (sessionId: string, note: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === sessionId
            ? { ...session, teacherNote: note, updatedAt: nowIso() }
            : session,
        ),
      }));
      if (mode === 'server') {
        void api.saveTeacherNote(sessionId, note).catch((error) => {
          notify(messageFor(error, '교사 메모를 저장하지 못했어요.'), 'caution');
        });
      }
    },
    [mode, notify],
  );

  const saveActualData = useCallback(
    async (sessionId: string, conditions: ActualConditionInput[], note: string): Promise<boolean> => {
      const session = state.sessions.find((item) => item.id === sessionId);
      if (!session) return false;
      if (mode === 'server') {
        try {
          await api.saveActualData(sessionId, conditions, note);
          await refresh();
          return true;
        } catch (error) {
          notify(messageFor(error, '실제 실험 데이터를 저장하지 못했어요.'), 'caution');
          return false;
        }
      }
      if (!session.teacherApproved) {
        notify('선생님이 실제 실험을 승인한 뒤 입력할 수 있어요.', 'caution');
        return false;
      }
      const template = getTemplate(session.templateId);
      if (!template) return false;
      const result = buildActualData(session.design, template, conditions, note);
      if (!result.ok) {
        notify(result.message, 'caution');
        return false;
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((item) =>
          item.id === sessionId
            ? { ...item, actualData: result.data, updatedAt: nowIso() }
            : item,
        ),
      }));
      logLocalAudit({
        action: 'actual_data_saved',
        actorRole: 'student',
        actorUid: session.studentUid,
        classroomId: session.classroomId,
        sessionId,
        detail: `${session.studentLabel} 학생이 실제 실험 측정값을 입력했어요.`,
      });
      return true;
    },
    [getTemplate, logLocalAudit, mode, notify, refresh, state.sessions],
  );

  const addCustomTemplate = useCallback(
    async (template: ExperimentTemplate): Promise<ExperimentTemplate | null> => {
      if (mode === 'server') {
        try {
          const result = await api.createTemplate(template);
          setState((prev) => ({
            ...prev,
            customTemplates: [
              result.template,
              ...prev.customTemplates.filter((item) => item.id !== result.template.id),
            ],
          }));
          return result.template;
        } catch (error) {
          notify(messageFor(error, '템플릿을 공개하지 못했어요.'), 'caution');
          return null;
        }
      }
      setState((prev) => ({
        ...prev,
        customTemplates: [
          template,
          ...prev.customTemplates.filter((item) => item.id !== template.id),
        ],
      }));
      logLocalAudit({
        action: 'template_published',
        actorRole: 'teacher',
        actorUid: 'teacher_local',
        detail: `${template.title} 템플릿을 공개했어요.`,
      });
      return template;
    },
    [logLocalAudit, mode, notify],
  );

  const setTemplateStatus = useCallback(
    async (templateId: string, status: ExperimentTemplate['status']): Promise<void> => {
      if (mode === 'server') {
        try {
          const { template } = await api.setTemplateStatus(templateId, status);
          setState((prev) => ({
            ...prev,
            customTemplates: prev.customTemplates.map((item) =>
              item.id === templateId ? template : item,
            ),
          }));
        } catch (error) {
          notify(messageFor(error, '템플릿 상태를 바꾸지 못했어요.'), 'caution');
        }
        return;
      }
      setState((prev) => ({
        ...prev,
        customTemplates: prev.customTemplates.map((item) =>
          item.id === templateId ? { ...item, status, updatedAt: nowIso() } : item,
        ),
      }));
      const template = state.customTemplates.find((item) => item.id === templateId);
      if (template) {
        logLocalAudit({
          action: 'template_status_changed',
          actorRole: 'teacher',
          actorUid: 'teacher_local',
          detail: `${template.title} 템플릿을 ${status === 'published' ? '공개' : status === 'archived' ? '숨김' : '초안'}으로 바꿨어요.`,
        });
      }
    },
    [logLocalAudit, mode, notify, state.customTemplates],
  );

  const assignTemplates = useCallback(
    async (classroomId: string, templateIds: string[]): Promise<boolean> => {
      if (mode === 'server') {
        try {
          const { assignment } = await api.assignTemplates(classroomId, templateIds);
          setState((prev) => ({
            ...prev,
            assignments: [
              assignment,
              ...prev.assignments.filter((item) => item.classroomId !== classroomId),
            ],
          }));
          return true;
        } catch (error) {
          notify(messageFor(error, '템플릿을 배정하지 못했어요.'), 'caution');
          return false;
        }
      }
      const assignment: TemplateAssignment = {
        classroomId,
        templateIds,
        updatedAt: nowIso(),
      };
      setState((prev) => ({
        ...prev,
        assignments: [
          assignment,
          ...prev.assignments.filter((item) => item.classroomId !== classroomId),
        ],
      }));
      logLocalAudit({
        action: 'template_assigned',
        actorRole: 'teacher',
        actorUid: 'teacher_local',
        classroomId,
        detail: `${classroomId}에 템플릿 ${templateIds.length}개를 배정했어요.`,
      });
      return true;
    },
    [logLocalAudit, mode, notify],
  );

  const updateRetention = useCallback(
    async (days: number, apply: boolean): Promise<number> => {
      const safeDays = Math.min(365, Math.max(7, Math.round(days)));
      if (mode === 'server') {
        try {
          const result = await api.retention(safeDays, apply);
          setState((prev) => ({ ...prev, retentionDays: result.retentionDays }));
          if (apply) await refresh();
          return result.deleted;
        } catch (error) {
          notify(messageFor(error, '보존 기간을 바꾸지 못했어요.'), 'caution');
          return 0;
        }
      }
      const cutoff = Date.now() - safeDays * 24 * 60 * 60 * 1000;
      const oldIds = new Set(
        state.sessions
          .filter((session) => new Date(session.updatedAt).getTime() < cutoff)
          .map((session) => session.id),
      );
      setState((prev) => ({
        ...prev,
        retentionDays: safeDays,
        sessions: apply ? prev.sessions.filter((session) => !oldIds.has(session.id)) : prev.sessions,
      }));
      if (apply) {
        logLocalAudit({
          action: 'retention_cleanup',
          actorRole: 'teacher',
          actorUid: 'teacher_local',
          detail: `${safeDays}일이 지난 실험 기록 ${oldIds.size}개를 정리했어요.`,
        });
      }
      return oldIds.size;
    },
    [logLocalAudit, mode, notify, refresh, state.sessions],
  );

  const deleteSession = useCallback(
    async (sessionId: string): Promise<boolean> => {
      if (mode === 'server') {
        try {
          await api.deleteSession(sessionId);
          setState((prev) => ({
            ...prev,
            sessions: prev.sessions.filter((session) => session.id !== sessionId),
          }));
          return true;
        } catch (error) {
          notify(messageFor(error, '실험 기록을 삭제하지 못했어요.'), 'caution');
          return false;
        }
      }
      const session = state.sessions.find((item) => item.id === sessionId);
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((item) => item.id !== sessionId),
      }));
      if (session) {
        logLocalAudit({
          action: 'session_deleted',
          actorRole: 'teacher',
          actorUid: 'teacher_local',
          classroomId: session.classroomId,
          sessionId,
          detail: `${session.studentLabel} 학생의 실험 기록을 삭제했어요.`,
        });
      }
      return true;
    },
    [logLocalAudit, mode, notify, state.sessions],
  );

  const resetAll = useCallback(async (): Promise<void> => {
    if (mode === 'server') {
      if (!allowReset) {
        notify('이 서버에서는 전체 초기화를 사용할 수 없어요.', 'caution');
        return;
      }
      try {
        await api.reset();
        clearAuthTokens();
        setState((prev) => defaultStore(prev.fontScale));
        notify('서버의 체험 데이터를 모두 지웠어요.', 'info');
      } catch (error) {
        notify(messageFor(error, '체험 데이터를 지우지 못했어요.'), 'caution');
      }
      return;
    }
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(defaultStore());
  }, [allowReset, mode, notify]);

  const value: StudioContextValue = {
    ready,
    mode,
    aiStatus: serverAi ?? LOCAL_AI_STATUS,
    authMode,
    appCheckEnabled,
    allowReset,
    student: state.student,
    teacher: state.teacher,
    isMaster,
    sessions: state.sessions,
    mySessions,
    templates,
    availableTemplates,
    customTemplates: state.customTemplates,
    assignments: state.assignments,
    auditLogs: state.auditLogs,
    retentionDays: state.retentionDays,
    fontScale: state.fontScale,
    toast,
    classrooms: CLASSROOMS,
    notify,
    dismissToast,
    setFontScale,
    refresh,
    joinClass,
    leaveClass,
    loginDevTeacher,
    loginTeacherWithKey,
    loginTeacherWithGoogle,
    logoutTeacher,
    getTemplate,
    getClassroom,
    getSession,
    createSession,
    updateDesign,
    submitForReview,
    runReview,
    addHint,
    beginAnalysis,
    runSimulation,
    saveAnalysisNote,
    reviewAnalysis,
    finalizeReport,
    updateReflection,
    requestTeacherApproval,
    teacherApprove,
    saveTeacherNote,
    saveActualData,
    addCustomTemplate,
    setTemplateStatus,
    assignTemplates,
    updateRetention,
    deleteSession,
    resetAll,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const context = useContext(StudioContext);
  if (!context) throw new Error('useStudio must be used inside StudioProvider');
  return context;
}

export type { FontScale };
