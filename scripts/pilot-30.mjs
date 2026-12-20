#!/usr/bin/env node
/**
 * 30명 규모 기술 리허설.
 *
 * 사전 조건:
 *   npm run dev (로컬 API, STUDIO_ALLOW_RESET=1)
 *   실제 측정: GEMINI_API_KEY=... 환경 변수 (교사 BYOK로 연결)
 *   연결 흐름만 검증: AI_MOCK=1로 개발 서버 실행
 *
 * 실행:
 *   GEMINI_API_KEY=... node scripts/pilot-30.mjs
 *   node scripts/pilot-30.mjs --students 30 --ai-sample 6
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const BASE = argValue('--base', 'http://localhost:5173').replace(/\/$/, '');
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || argValue('--api-key', '');
const STUDENTS = Number(argValue('--students', '30'));
const AI_SAMPLE = Math.min(STUDENTS, Number(argValue('--ai-sample', '6')));
const OUT = argValue('--out', 'docs/PILOT_REHEARSAL_RESULTS.md');
const TEMPLATE_IDS = [
  'paper-helicopter',
  'pendulum',
  'friction-car',
  'solubility',
  'plant-growth',
  'bulb-brightness',
  'paper-bridge',
];

const timings = new Map();
const errors = [];
let teacherToken = '';

function record(label, ms) {
  const list = timings.get(label) ?? [];
  list.push(Math.round(ms));
  timings.set(label, list);
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1))];
}

function ms(value) {
  return `${value.toLocaleString('ko-KR')}ms`;
}

async function call(pathname, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.student) headers['x-student-token'] = options.student;
  if (options.teacher) headers['x-teacher-token'] = options.teacher;
  const startedAt = performance.now();
  let response;
  try {
    response = await fetch(`${BASE}/api${pathname}`, {
      method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(options.timeoutMs ?? 120_000),
    });
  } catch (error) {
    const elapsed = performance.now() - startedAt;
    record(pathname, elapsed);
    errors.push({ pathname, message: error instanceof Error ? error.message : String(error) });
    throw error;
  }
  const text = await response.text();
  const elapsed = performance.now() - startedAt;
  record(pathname, elapsed);
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    errors.push({ pathname, message: `non-json ${text.slice(0, 160)}` });
    throw new Error(`${pathname}: non-JSON response`);
  }
  return { status: response.status, data, elapsed };
}

async function expectOk(pathname, options, label) {
  const result = await call(pathname, options);
  if (result.status !== 200) {
    errors.push({
      pathname,
      label,
      message: result.data?.error?.message ?? `HTTP ${result.status}`,
    });
    throw new Error(`${label ?? pathname}: ${result.data?.error?.message ?? result.status}`);
  }
  return result;
}

async function inWaves(items, size, task) {
  const results = [];
  for (let index = 0; index < items.length; index += size) {
    const wave = items.slice(index, index + size);
    const settled = await Promise.allSettled(wave.map(task));
    results.push(...settled);
  }
  return results;
}

async function main() {
  const health = await call('/health');
  if (health.data?.mode !== 'server') {
    throw new Error('개발 서버가 서버 모드가 아니에요. npm run dev를 먼저 실행하세요.');
  }
  console.log(`health ok: ai=${health.data.ai?.mode}`);

  const reset = await call('/reset', { body: {} });
  if (reset.status !== 200) {
    throw new Error(`초기화 실패: ${reset.data?.error?.message ?? reset.status}`);
  }

  if (GEMINI_API_KEY && health.data.ai?.mode !== 'mock') {
    const keyLogin = await call('/teacherLogin', { body: { code: 'LUMI-TEACHER' } });
    teacherToken = keyLogin.data.token;
    await call('/teacher/ai-key', { method: 'DELETE', body: {}, teacher: teacherToken });
    const connected = await call('/teacher/ai-key', {
      body: { apiKey: GEMINI_API_KEY, classroomIds: ['LUMI-5-2'] },
      teacher: teacherToken,
    });
    if (connected.status !== 200) {
      throw new Error(`Gemini 키 연결 실패: ${connected.data?.error?.message ?? connected.status}`);
    }
  }

  const students = Array.from({ length: STUDENTS }, (_, index) => ({
    index: index + 1,
    name: `파일럿${String(index + 1).padStart(2, '0')}`,
    templateId: TEMPLATE_IDS[index % TEMPLATE_IDS.length],
    token: '',
    session: null,
  }));

  await inWaves(students, 10, async (student) => {
    const joined = await expectOk(
      '/joinClass',
      { body: { code: 'LUMI-5-2', name: student.name } },
      `${student.name} 입장`,
    );
    student.token = joined.data.token;
    return student;
  });
  console.log(`joined ${students.filter((student) => student.token).length}/${STUDENTS}`);

  await inWaves(students, 10, async (student) => {
    const started = await expectOk(
      '/design/start',
      { student: student.token, body: { templateId: student.templateId, useExample: true } },
      `${student.name} 설계 시작`,
    );
    student.session = started.data.session;
    await expectOk(
      '/design/save',
      {
        student: student.token,
        body: { sessionId: student.session.id, design: student.session.design },
      },
      `${student.name} 설계 저장`,
    );
    return student;
  });
  console.log(`saved ${students.filter((student) => student.session).length}/${STUDENTS}`);

  const samples = students.slice(0, AI_SAMPLE);
  await Promise.all(
    samples.map(async (student) => {
      const sessionId = student.session.id;
      await expectOk('/design/submit', { student: student.token, body: { sessionId } }, '검토 요청');
      await expectOk(
        '/design/review',
        { student: student.token, body: { sessionId }, timeoutMs: 120_000 },
        '설계 검토',
      );
      await expectOk(
        '/simulation/run',
        { student: student.token, body: { sessionId }, timeoutMs: 30_000 },
        '시뮬레이션',
      );
      await expectOk(
        '/analysis/review',
        {
          student: student.token,
          timeoutMs: 120_000,
          body: {
            sessionId,
            claim: `${student.name}은 조건이 커질수록 측정값도 커질 것이라고 생각했어요.`,
            evidence: '표에서 가장 작은 조건과 가장 큰 조건의 평균을 비교했어요.',
            reasoning: '조건이 달라지면 결과에 영향을 주는 힘이 달라지기 때문이에요.',
          },
        },
        '분석 피드백',
      );
      await expectOk(
        '/report/generate',
        {
          student: student.token,
          timeoutMs: 60_000,
          body: { sessionId, reflection: '다음에는 측정값을 더 꼼꼼히 기록해 보고 싶어요.' },
        },
        '보고서 완성',
      );
    }),
  );
  console.log(`completed full flow ${samples.length} students`);

  // Each student may only see their own session.
  const ownChecks = await Promise.all(
    students.slice(0, Math.min(5, STUDENTS)).map(async (student) => {
      const bootstrap = await call('/bootstrap', { student: student.token });
      return bootstrap.data.sessions?.every((session) => session.studentUid === student.session.studentUid);
    }),
  );

  // Student 1 tries to save student 2's session.
  const cross = await call('/design/save', {
    student: students[0].token,
    body: { sessionId: students[1].session.id, design: students[1].session.design },
  });

  const teacherLogin = await call('/teacherLogin', { body: { code: 'LUMI-TEACHER' } });
  teacherToken = teacherLogin.data.token;
  const teacherBootstrap = await expectOk('/bootstrap', { teacher: teacherToken });
  const roster = await expectOk('/teacher/roster', { teacher: teacherToken });
  const pilot = await expectOk('/teacher/pilot', { teacher: teacherToken });
  const audit = await expectOk('/teacher/audit', { teacher: teacherToken });

  let usageRows = [];
  try {
    const raw = JSON.parse(await fs.readFile(path.join(process.cwd(), '.data/studio.json'), 'utf8'));
    usageRows = Array.isArray(raw.aiUsage) ? raw.aiUsage : [];
  } catch {
    // ignore
  }
  const inputTokens = usageRows.reduce((sum, row) => sum + (row.inputTokens ?? 0), 0);
  const outputTokens = usageRows.reduce((sum, row) => sum + (row.outputTokens ?? 0), 0);
  const thoughtTokens = usageRows.reduce((sum, row) => sum + (row.thoughtTokens ?? 0), 0);
  const calls = usageRows.reduce((sum, row) => sum + (row.calls ?? 0), 0);
  const listCost = usageRows.reduce((sum, row) => sum + (row.listCostUsd ?? 0), 0);

  if (GEMINI_API_KEY && health.data.ai?.mode !== 'mock' && teacherToken) {
    await call('/teacher/ai-key', { method: 'DELETE', body: {}, teacher: teacherToken });
  }

  const checks = {
    joined: students.every((student) => Boolean(student.token)),
    sessionsCreated: students.every((student) => Boolean(student.session?.id)),
    fullFlow: samples.length,
    ownSessionsOnly: ownChecks.every(Boolean),
    crossStudentBlocked: cross.status === 403,
    teacherSeesAllSessions: (teacherBootstrap.data.sessions?.length ?? 0) >= STUDENTS,
    rosterCount: roster.data.roster?.length ?? 0,
    pilotStudents: pilot.data.metrics?.students ?? 0,
    pilotSessions: pilot.data.metrics?.totalSessions ?? 0,
    reports: pilot.data.metrics?.completionRate ?? 0,
    auditLogs: audit.data.auditLogs?.length ?? 0,
    errors: errors.length,
  };
  const passed =
    checks.joined &&
    checks.sessionsCreated &&
    checks.ownSessionsOnly &&
    checks.crossStudentBlocked &&
    checks.rosterCount === STUDENTS &&
    checks.pilotStudents === STUDENTS &&
    checks.pilotSessions >= STUDENTS &&
    checks.errors === 0;

  const labels = [
    '/joinClass',
    '/design/start',
    '/design/save',
    '/design/submit',
    '/design/review',
    '/simulation/run',
    '/analysis/review',
    '/report/generate',
    '/teacher/roster',
  ];
  const rows = labels
    .filter((label) => timings.has(label))
    .map((label) => {
      const values = timings.get(label);
      return {
        label,
        count: values.length,
        p50: percentile(values, 50),
        p95: percentile(values, 95),
        max: Math.max(...values),
      };
    });

  const now = new Date();
  const lines = [];
  lines.push('# 30명 파일럿 기술 리허설 결과');
  lines.push('');
  lines.push(`- 실행 시각: ${now.toISOString()}`);
  lines.push(`- 대상: ${BASE}`);
  lines.push(`- 학생: ${STUDENTS}명 (5학년 2반)`);
  lines.push(`- 전체 흐름 표본: ${AI_SAMPLE}명`);
  lines.push(
    `- AI 모드: ${
      health.data.ai?.mode === 'mock'
        ? 'mock'
        : GEMINI_API_KEY
          ? '교사 BYOK (Gemini 3.5 Flash Lite)'
          : '규칙 기반'
    }`,
  );
  lines.push(`- 판정: **${passed ? '통과' : '확인 필요'}**`);
  lines.push('');
  lines.push('## 확인 결과');
  lines.push('');
  lines.push(`- 30명 입장: ${checks.joined ? '통과' : '실패'}`);
  lines.push(`- 30개 세션 생성·저장: ${checks.sessionsCreated ? '통과' : '실패'}`);
  lines.push(`- 학생별 내 세션만 조회: ${checks.ownSessionsOnly ? '통과' : '실패'}`);
  lines.push(`- 다른 학생 세션 저장 차단: ${checks.crossStudentBlocked ? '403 통과' : '실패'}`);
  lines.push(`- 교사 화면 세션 수: ${checks.teacherSeesAllSessions ? `${teacherBootstrap.data.sessions.length}개` : '부족'}`);
  lines.push(`- 교사 명단: ${checks.rosterCount}명`);
  lines.push(`- 파일럿 지표 학생/세션: ${checks.pilotStudents}명 / ${checks.pilotSessions}개`);
  lines.push(`- 보고서 완성률: ${checks.reports}%`);
  lines.push(`- 감사 로그: ${checks.auditLogs}건`);
  lines.push(`- 오류: ${checks.errors}건`);
  lines.push('');
  lines.push('## 지연');
  lines.push('');
  lines.push('| API | 호출 수 | p50 | p95 | 최대 |');
  lines.push('|---|---|---|---|---|');
  for (const row of rows) {
    lines.push(`| ${row.label} | ${row.count} | ${ms(row.p50)} | ${ms(row.p95)} | ${ms(row.max)} |`);
  }
  lines.push('');
  lines.push('## AI 사용량');
  lines.push('');
  lines.push(`- 호출: ${calls}회`);
  lines.push(`- 입력 토큰: ${inputTokens.toLocaleString('ko-KR')}`);
  lines.push(`- 출력 토큰: ${outputTokens.toLocaleString('ko-KR')}`);
  if (thoughtTokens) lines.push(`- Thinking 토큰: ${thoughtTokens.toLocaleString('ko-KR')}`);
  lines.push(`- 추정 API 비용(목록 가격): $${listCost.toFixed(6)}`);
  lines.push('');
  lines.push('## 해석');
  lines.push('');
  lines.push('- 이 결과는 **기술 리허설**입니다. 실제 5~6학년 학생 30명 수업은 아닙니다.');
  lines.push('- 로컬 Vite API(JSON 저장소)에서 서버 로직·동시 입장·세션 소유권·교사 지표를 검증했습니다.');
  lines.push('- 배포 환경의 Firestore 컬렉션 분리는 별도로 Firebase 배포 후 확인합니다.');
  lines.push('- AI 표본은 교사 BYOK Gemini 키 또는 AI_MOCK으로 실행했습니다. 호출 수와 비용은 위 표와 같습니다.');
  lines.push('');
  lines.push('> 자동 생성 문서입니다. `node scripts/pilot-30.mjs`로 다시 실행할 수 있어요.');

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, `${lines.join('\n')}\n`, 'utf8');
  console.log(`\n결과 저장: ${OUT}`);
  console.log(`판정: ${passed ? '통과' : '확인 필요'}, 오류 ${errors.length}건`);
  if (!passed) {
    console.error(JSON.stringify({ checks, errors }, null, 2));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
