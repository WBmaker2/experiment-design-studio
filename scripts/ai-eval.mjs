#!/usr/bin/env node
/**
 * 교사 BYOK Gemini 3.5 Flash Lite 키로 AI 품질·비용·지연을 측정한다.
 *
 * 사전 조건:
 *   npm run dev (http://localhost:5173)
 *   실제 측정: GEMINI_API_KEY=... 환경 변수
 *   연결 흐름만 검증: AI_MOCK=1로 개발 서버 실행
 *
 * 실행:
 *   GEMINI_API_KEY=... node scripts/ai-eval.mjs
 *   AI_MOCK=1 npm run dev  (다른 터미널)
 *   node scripts/ai-eval.mjs --out docs/AI_EVAL_RESULTS.md
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const BASE = argValue('--base', 'http://localhost:5173').replace(/\/$/, '');
const OUT = argValue('--out', 'docs/AI_EVAL_RESULTS.md');
const TEMPLATE_IDS = [
  'paper-helicopter',
  'pendulum',
  'friction-car',
  'solubility',
  'plant-growth',
  'bulb-brightness',
  'paper-bridge',
];
const PRICE = {
  inputPerMillion: 0.3,
  outputPerMillion: 2.5,
  cacheReadPerMillion: 0.03,
};

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || argValue('--api-key', '');
const TEACHER_CODE = process.env.STUDIO_TEACHER_CODE || 'LUMI-TEACHER';

let studentToken = '';
let teacherToken = '';
let connectedKey = false;

async function api(pathname, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (studentToken && !options.teacher) headers['x-student-token'] = studentToken;
  if (teacherToken) headers['x-teacher-token'] = teacherToken;
  const startedAt = performance.now();
  const response = await fetch(`${BASE}/api${pathname}`, {
    method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(options.timeoutMs ?? 120_000),
  });
  const text = await response.text();
  const elapsedMs = Math.round(performance.now() - startedAt);
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`${pathname} 응답이 JSON이 아니에요: ${text.slice(0, 200)}`);
  }
  if (!response.ok) {
    throw new Error(`${pathname} ${response.status}: ${data?.error?.message ?? text.slice(0, 200)}`);
  }
  return { data, elapsedMs };
}

function hangulRatio(value) {
  if (typeof value !== 'string' || !value.length) return 0;
  const letters = value.replace(/[\s\d\p{P}\p{S}]/gu, '');
  if (!letters.length) return 0;
  const hangul = letters.match(/[가-힣]/g)?.length ?? 0;
  return hangul / letters.length;
}

function percent(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function ms(value) {
  return `${value.toLocaleString('ko-KR')}ms`;
}

function usd(value) {
  return `$${value.toFixed(6)}`;
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

async function main() {
  const health = await api('/health');
  const mock = health.data.ai?.mode === 'mock';
  if (!mock && !GEMINI_API_KEY) {
    throw new Error(
      'GEMINI_API_KEY 환경 변수가 필요해요. 연결 흐름만 검증하려면 AI_MOCK=1로 개발 서버를 실행하세요.',
    );
  }
  await api('/reset', { body: {} });

  if (!mock) {
    const login = await api('/teacherLogin', { body: { code: TEACHER_CODE } });
    teacherToken = login.data.token;
    await api('/teacher/ai-key', { method: 'DELETE', body: {} }).catch(() => {});
    await api('/teacher/ai-key', {
      body: { apiKey: GEMINI_API_KEY, classroomIds: ['LUMI-5-2'] },
    });
    connectedKey = true;
  }

  const joined = await api('/joinClass', {
    body: { code: 'LUMI-5-2', name: 'AI평가' },
  });
  studentToken = joined.data.token;

  const reviews = [];
  for (const templateId of TEMPLATE_IDS) {
    const started = await api('/design/start', {
      body: { templateId, useExample: true },
    });
    const session = started.data.session;
    await api('/design/submit', { body: { sessionId: session.id } });
    const reviewed = await api('/design/review', { body: { sessionId: session.id } });
    const review = reviewed.data.review;
    const narrativeText = [
      ...(review.strengths ?? []),
      review.nextAction ?? '',
      ...(review.issues ?? []).map((issue) => `${issue.question ?? ''} ${issue.example ?? ''}`),
    ].join(' ');
    const aiMerged = String(review.promptVersion ?? '').includes('+rules');
    reviews.push({
      templateId,
      sessionId: session.id,
      latencyMs: reviewed.elapsedMs,
      total: review.total,
      status: review.status,
      aiMerged,
      issueCount: review.issues?.length ?? 0,
      hangulRatio: hangulRatio(narrativeText),
      sample: {
        strength: review.strengths?.[0] ?? '',
        nextAction: review.nextAction ?? '',
        firstQuestion: review.issues?.[0]?.question ?? '',
      },
    });
    console.log(
      `${templateId}: ${review.total}점 ${review.status} ${aiMerged ? 'AI' : 'rules'} ${ms(reviewed.elapsedMs)}`,
    );
  }

  const analysisSessionId = reviews[0].sessionId;
  await api('/simulation/run', { body: { sessionId: analysisSessionId } });
  const analysisInput = {
    claim: '조건이 커질수록 측정값도 커질 것이라고 생각해요.',
    evidence: '표에서 가장 작은 조건과 가장 큰 조건의 평균을 비교했어요.',
    reasoning: '독립변인이 달라지면 결과에 영향을 주는 힘이 달라지기 때문이에요.',
  };
  const analysis = await api('/analysis/review', {
    body: { sessionId: analysisSessionId, ...analysisInput },
  });
  const hint = await api('/design/hint', {
    body: { sessionId: reviews[1].sessionId, step: 3 },
  });

  let usageRows = [];
  try {
    const raw = JSON.parse(await fs.readFile(path.join(process.cwd(), '.data/studio.json'), 'utf8'));
    usageRows = Array.isArray(raw.aiUsage) ? raw.aiUsage : [];
  } catch {
    // The dev store may be unavailable if a custom store is used.
  }
  const inputTokens = usageRows.reduce((sum, row) => sum + (row.inputTokens ?? 0), 0);
  const outputTokens = usageRows.reduce((sum, row) => sum + (row.outputTokens ?? 0), 0);
  const calls = usageRows.reduce((sum, row) => sum + (row.calls ?? 0), 0);
  const reportedListCost = usageRows.reduce((sum, row) => sum + (row.listCostUsd ?? 0), 0);
  const now = new Date();
  const inputCost = (inputTokens / 1_000_000) * PRICE.inputPerMillion;
  const outputCost = (outputTokens / 1_000_000) * PRICE.outputPerMillion;
  const totalCost = reportedListCost > 0 ? reportedListCost : inputCost + outputCost;

  const latencies = reviews.map((item) => item.latencyMs);
  const quality = {
    liveReviews: reviews.filter((item) => item.aiMerged).length,
    koreanReviews: reviews.filter((item) => item.hangulRatio >= 0.3).length,
    analysisKorean: hangulRatio(analysis.data.feedback?.feedback ?? '') >= 0.3,
    hintKorean: hangulRatio(hint.data.hint ?? '') >= 0.3,
    scoresStable: reviews.every((item) => item.total > 0 && ['ready', 'needs_revision'].includes(item.status)),
    analysisScore: analysis.data.feedback?.analysisScore ?? null,
    hintLength: hint.data.hint?.length ?? 0,
  };
  const passed =
    quality.liveReviews === reviews.length &&
    quality.koreanReviews === reviews.length &&
    quality.analysisKorean &&
    quality.hintKorean &&
    quality.scoresStable;

  const lines = [];
  lines.push('# Gemini 3.5 Flash Lite BYOK 검증 결과');
  lines.push('');
  lines.push(`- 실행 시각: ${now.toISOString()}`);
  lines.push(`- 대상: ${BASE}`);
  lines.push(`- 모드: ${mock ? 'mock' : '교사 BYOK'}`);
  lines.push(`- 모델: ${health.data.ai.model}`);
  lines.push(`- 프롬프트: ${health.data.ai.promptVersion}`);
  lines.push(`- 호출: ${calls}회 (설계 검토 ${reviews.length}, 분석 1, 힌트 1)`);
  lines.push(`- 판정: **${passed ? '통과' : '확인 필요'}**`);
  lines.push('');
  lines.push('## 설계 검토');
  lines.push('');
  lines.push('| 템플릿 | 점수 | 상태 | AI 병합 | 지연 | 이슈 | 한글 비율 |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const item of reviews) {
    lines.push(
      `| ${item.templateId} | ${item.total} | ${item.status} | ${item.aiMerged ? '예' : '아니오'} | ${ms(item.latencyMs)} | ${item.issueCount} | ${percent(item.hangulRatio)} |`,
    );
  }
  lines.push('');
  lines.push('## 지연');
  lines.push('');
  lines.push(`- 설계 검토 평균: ${ms(Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length))}`);
  lines.push(`- 설계 검토 p50: ${ms(percentile(latencies, 50))}`);
  lines.push(`- 설계 검토 p95: ${ms(percentile(latencies, 95))}`);
  lines.push(`- 설계 검토 최대: ${ms(Math.max(...latencies))}`);
  lines.push(`- 분석 검토: ${ms(analysis.elapsedMs)}`);
  lines.push(`- 힌트: ${ms(hint.elapsedMs)}`);
  lines.push('');
  lines.push('## 토큰과 비용');
  lines.push('');
  lines.push(`- 입력 토큰: ${inputTokens.toLocaleString('ko-KR')}`);
  lines.push(`- 출력 토큰: ${outputTokens.toLocaleString('ko-KR')}`);
  lines.push(`- 단가: 입력 $${PRICE.inputPerMillion}/1M, 출력 $${PRICE.outputPerMillion}/1M`);
  if (reportedListCost > 0) {
    lines.push(`- Gemini API 추정 비용(목록 가격): ${usd(reportedListCost)}`);
  }
  lines.push(`- 이번 평가 비용: ${usd(totalCost)}`);
  lines.push(`- 학생 1명 1회 설계 검토 평균: ${usd(totalCost / Math.max(1, reviews.length))}`);
  lines.push(`- 30명 1회 설계 검토 추정: ${usd((totalCost / Math.max(1, reviews.length)) * 30)}`);
  lines.push('');
  lines.push('## 품질 확인');
  lines.push('');
  lines.push(`- AI가 서술을 보강한 검토: ${quality.liveReviews}/${reviews.length}`);
  lines.push(`- 한국어 비율 30% 이상 검토: ${quality.koreanReviews}/${reviews.length}`);
  lines.push(`- 분석 피드백 한국어: ${quality.analysisKorean ? '예' : '아니오'}`);
  lines.push(`- 힌트 한국어: ${quality.hintKorean ? '예' : '아니오'} (${quality.hintLength}자)`);
  lines.push(`- 서버 점수 유지: ${quality.scoresStable ? '예' : '아니오'}`);
  lines.push(`- 분석 점수: ${quality.analysisScore ?? '-'}`);
  lines.push('');
  lines.push('## 샘플');
  lines.push('');
  lines.push(`- 강점: ${reviews[0].sample.strength || '-'}`);
  lines.push(`- 다음 행동: ${reviews[0].sample.nextAction || '-'}`);
  lines.push(`- 질문: ${reviews[0].sample.firstQuestion || '-'}`);
  lines.push(`- 분석 피드백: ${analysis.data.feedback?.feedback || '-'}`);
  lines.push(`- 힌트: ${hint.data.hint || '-'}`);
  lines.push('');
  lines.push('> 자동 생성 문서입니다. `node scripts/ai-eval.mjs`로 다시 측정할 수 있어요.');

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, `${lines.join('\n')}\n`, 'utf8');
  if (connectedKey && teacherToken) {
    await api('/teacher/ai-key', { method: 'DELETE', body: {} }).catch(() => {});
    connectedKey = false;
  }
  console.log(`\n결과 저장: ${OUT}`);
  console.log(`판정: ${passed ? '통과' : '확인 필요'}, 비용 ${usd(totalCost)}, p95 ${ms(percentile(latencies, 95))}`);
  if (!passed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
