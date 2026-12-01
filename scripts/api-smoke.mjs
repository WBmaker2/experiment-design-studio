/**
 * API smoke test for the dev/preview server.
 *
 * Usage:
 *   npm run dev
 *   node scripts/api-smoke.mjs
 *
 * Optional:
 *   API_BASE=http://127.0.0.1:5173 node scripts/api-smoke.mjs
 */

const base = process.env.API_BASE ?? 'http://127.0.0.1:5173';

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function call(path, options = {}, tokens = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (tokens.student) headers['x-student-token'] = tokens.student;
  if (tokens.teacher) headers['x-teacher-token'] = tokens.teacher;
  const response = await fetch(`${base}/api${path}`, {
    method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Invalid JSON from ${path}: ${text.slice(0, 120)}`);
  }
  if (!response.ok) {
    throw new Error(`${path} failed with ${response.status}: ${data?.error?.message ?? text}`);
  }
  return data;
}

async function main() {
  console.log(`[api-smoke] base=${base}`);
  const health = await call('/health');
  assert(health.ok === true, 'health.ok');
  assert(health.mode === 'server', 'server mode');
  console.log(`[api-smoke] health ok, ai=${health.ai.mode}`);

  const suffix = Math.random().toString(36).slice(2, 6);
  const join = await call('/joinClass', {
    body: { code: 'LUMI-5-2', name: `스모크${suffix}` },
  });
  assert(join.token, 'student token');
  const student = { student: join.token };
  console.log('[api-smoke] student joined');

  const start = await call('/design/start', {
    body: { templateId: 'paper-helicopter', useExample: true },
  }, student);
  const sessionId = start.session.id;
  assert(start.session.design.question.length > 10, 'example design');
  console.log(`[api-smoke] session ${sessionId} created`);

  await call('/design/submit', { body: { sessionId } }, student);
  const review = await call('/design/review', { body: { sessionId } }, student);
  assert(typeof review.review.total === 'number', 'design score');
  assert(review.review.status === 'ready', 'example design approved');
  console.log(`[api-smoke] design review ${review.review.total}, status=${review.review.status}`);

  const sim = await call('/simulation/run', { body: { sessionId } }, student);
  assert(sim.run.conditions.length >= 2, 'simulation conditions');
  assert(sim.run.conditions.some((condition) => condition.trials.length >= 3), 'trials');
  console.log(`[api-smoke] simulation ${sim.run.conditions.length} conditions, seed=${sim.run.seed}`);

  const claim = '날개가 길수록 낙하 시간이 길어졌다.';
  const evidence = `4cm는 평균 ${sim.run.conditions[0].average}초, 8cm는 평균 ${sim.run.conditions[sim.run.conditions.length - 1].average}초였다.`;
  const reasoning = '날개가 길수록 공기 저항이 커져 천천히 떨어지기 때문이다.';
  const analysis = await call('/analysis/review', {
    body: { sessionId, claim, evidence, reasoning },
  }, student);
  assert(analysis.feedback.analysisScore > 0, 'analysis score');
  assert(analysis.feedback.rank, 'analysis rank');
  console.log(`[api-smoke] analysis ${analysis.feedback.analysisScore}, rank=${analysis.feedback.rank}`);

  await call('/report/generate', { body: { sessionId, reflection: '스모크 테스트' } }, student);
  await call('/teacher/request', { body: { sessionId } }, student);
  console.log('[api-smoke] report completed and teacher approval requested');

  let teacherUnauthorized = false;
  try {
    await call('/teacher/approve', { body: { sessionId, approved: true, note: '' } }, student);
  } catch {
    teacherUnauthorized = true;
  }
  assert(teacherUnauthorized, 'student cannot approve');
  console.log('[api-smoke] student approval is blocked');

  let actualDataBlocked = false;
  try {
    await call('/actual-data', {
      body: {
        sessionId,
        conditions: sim.run.conditions.map((condition) => ({
          value: condition.value,
          trials: condition.trials,
        })),
        note: '승인 전 입력',
      },
    }, student);
  } catch {
    actualDataBlocked = true;
  }
  assert(actualDataBlocked, 'actual data requires teacher approval');
  console.log('[api-smoke] actual data is blocked before teacher approval');

  let wrongTeacherCode = false;
  try {
    await call('/teacherLogin', { body: { code: 'WRONG-CODE' } });
  } catch {
    wrongTeacherCode = true;
  }
  assert(wrongTeacherCode, 'teacher code is required');
  console.log('[api-smoke] wrong teacher code is rejected');

  const teacherLogin = await call('/teacherLogin', {
    body: { code: process.env.STUDIO_TEACHER_CODE ?? 'LUMI-TEACHER' },
  });
  const teacher = { teacher: teacherLogin.token };
  const bootstrap = await call('/bootstrap', {}, teacher);
  assert(bootstrap.teacher === true, 'teacher bootstrap');
  assert(bootstrap.sessions.some((session) => session.id === sessionId), 'teacher sees session');
  console.log('[api-smoke] teacher sees student session');

  await call('/teacher/approve', {
    body: { sessionId, approved: true, note: '스모크 승인' },
  }, teacher);
  const actual = await call('/actual-data', {
    body: {
      sessionId,
      conditions: sim.run.conditions.map((condition) => ({
        value: condition.value,
        trials: condition.trials,
      })),
      note: '스모크 실제 측정',
    },
  }, student);
  assert(actual.actualData.conditions.length === sim.run.conditions.length, 'actual conditions');
  console.log('[api-smoke] teacher approved and actual data saved');

  const pilot = await call('/teacher/pilot', {}, teacher);
  assert(pilot.metrics.totalSessions >= 1, 'pilot metrics');
  assert(pilot.sessions.some((session) => session.id === sessionId), 'pilot source rows');
  const audit = await call('/teacher/audit', {}, teacher);
  assert(audit.auditLogs.some((log) => log.sessionId === sessionId), 'audit log');
  const retention = await call('/teacher/retention', {
    body: { days: 30, apply: false },
  }, teacher);
  assert(retention.retentionDays === 30, 'retention setting');
  console.log('[api-smoke] pilot metrics, audit log and retention ok');

  console.log('[api-smoke] PASS');
}

main().catch((error) => {
  console.error('[api-smoke] FAIL', error);
  process.exitCode = 1;
});
