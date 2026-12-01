import { describe, expect, it, afterEach } from 'vitest';
import { BUILTIN_TEMPLATES } from '../src/data/studio';
import {
  createExampleDesign,
  detectSafetyRisks,
  evaluateDesign,
  getStepState,
} from '../src/lib/design';
import { buildActualData } from '../src/lib/actual';
import { simulateExperiment } from '../src/lib/simulation';
import { evaluateAnalysis } from '../src/lib/analysis';
import { buildReport } from '../src/lib/report';
import { computePilotMetrics } from '../src/lib/pilot';
import type { DesignSession } from '../src/types';
import { parseJsonObject, maskPersonalInfo, generateDesignNarrative } from '../server/ai';

function makeSession(overrides: Partial<DesignSession> = {}): DesignSession {
  const template = BUILTIN_TEMPLATES[0];
  const design = createExampleDesign(template);
  const now = new Date().toISOString();
  return {
    id: 'ses_test',
    templateId: template.id,
    classroomId: 'LUMI-5-2',
    studentUid: 'stu_test',
    studentLabel: '테스트',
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
    ...overrides,
  };
}

describe('all built-in simulations', () => {
  it.each(BUILTIN_TEMPLATES.map((template) => [template.id, template] as const))(
    'makes a complete example design for %s',
    (_id, template) => {
      const design = createExampleDesign(template);
      expect(getStepState(design, 1).complete).toBe(true);
      expect(getStepState(design, 3).complete).toBe(true);
      expect(getStepState(design, 6).complete).toBe(true);
      const evaluation = evaluateDesign(design, template);
      expect(evaluation.review.total).toBeGreaterThanOrEqual(80);
      expect(evaluation.review.status).toBe('ready');
      expect(evaluation.review.issues.filter((issue) => issue.severity === 'critical')).toHaveLength(0);
    },
  );

  it('returns identical values for the same seed and labels conditions', () => {
    for (const template of BUILTIN_TEMPLATES) {
      const request = {
        sessionId: 'ses_same',
        templateId: template.id,
        runIndex: 2,
        kind: template.simulation.kind,
        values: template.simulation.independent.values,
        unit: template.simulation.independent.unit,
        trials: 3,
        decimals: template.simulation.dependent.decimals,
        labels: template.simulation.independent.labels,
      };
      const first = simulateExperiment(request);
      const second = simulateExperiment(request);
      expect(first.conditions).toEqual(second.conditions);
      expect(first.conditions[0].condition.length).toBeGreaterThan(0);
      if (template.simulation.independent.labels) {
        expect(first.conditions[0].condition).toBe(
          template.simulation.independent.labels[String(template.simulation.independent.values[0])],
        );
      }
    }
  });
});

describe('safety and categorical variables', () => {
  it('allows a labelled categorical independent variable without a unit', () => {
    const template = BUILTIN_TEMPLATES.find((item) => item.id === 'friction-car')!;
    const design = createExampleDesign(template);
    expect(design.variables.independent[0].unit).toBe('');
    expect(design.variables.independent[0].labels).toBeTruthy();
    expect(getStepState(design, 3).complete).toBe(true);
    expect(evaluateDesign(design, template).review.scores.variables).toBeGreaterThanOrEqual(20);
  });

  it('flags fire and chemical risks as critical', () => {
    expect(detectSafetyRisks(['불을 사용한다.'])).toContain('불이나 성냥');
    expect(detectSafetyRisks(['불을 사용하지 않는다.'])).not.toContain('불이나 성냥');
    expect(detectSafetyRisks(['염산을 섞는다.'])).toContain('화학 약품');
    expect(detectSafetyRisks(['염산을 사용하지 않는다.'])).not.toContain('화학 약품');
    const template = BUILTIN_TEMPLATES[0];
    const design = createExampleDesign(template);
    design.safety.note = '불을 사용한다.';
    const evaluation = evaluateDesign(design, template);
    expect(evaluation.review.issues.some((issue) => issue.severity === 'critical')).toBe(true);
    expect(evaluation.safetyFlags).toContain('불이나 성냥');
  });

  it('never approves when the safety checklist is incomplete', () => {
    const template = BUILTIN_TEMPLATES[0];
    const design = createExampleDesign(template);
    design.safety.checklist = design.safety.checklist.map((item) => ({ ...item, checked: false }));
    const evaluation = evaluateDesign(design, template);
    expect(evaluation.review.status).toBe('needs_revision');
    expect(evaluation.review.issues.some((issue) => issue.severity === 'critical')).toBe(true);
  });
});

describe('actual data and reporting', () => {
  it('validates actual measurements and computes truthful averages', () => {
    const template = BUILTIN_TEMPLATES.find((item) => item.id === 'friction-car')!;
    const design = createExampleDesign(template);
    const values = design.variables.independent[0].values;
    const input = values.map((value) => ({ value, trials: [100, 110, 120] }));
    const result = buildActualData(design, template, input, '실제 측정');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.conditions[0].condition).toBe('거친 판');
      expect(result.data.conditions[0].average).toBe(110);
    }
    const missing = values.slice(0, -1).map((value) => ({ value, trials: [100, 110, 120] }));
    expect(buildActualData(design, template, missing, '').ok).toBe(false);
  });

  it('builds a report with labelled conditions', () => {
    const template = BUILTIN_TEMPLATES.find((item) => item.id === 'solubility')!;
    const design = createExampleDesign(template);
    const run = simulateExperiment({
      sessionId: 'ses_report',
      templateId: template.id,
      runIndex: 1,
      kind: template.simulation.kind,
      values: template.simulation.independent.values,
      unit: template.simulation.independent.unit,
      trials: 3,
    });
    const analysis = {
      claim: '물의 온도가 높을수록 설탕이 더 많이 녹았다.',
      evidence: '20℃는 55g, 60℃는 119g이었다.',
      reasoning: '물 입자가 더 활발하게 움직여 설탕을 더 많이 둘러싸기 때문이다.',
      updatedAt: new Date().toISOString(),
    };
    const feedback = evaluateAnalysis(analysis, template, run, 100);
    const report = buildReport(design, template, run, { ...analysis, feedback }, '');
    expect(report.variables.independent).toContain('물의 온도');
    expect(report.data.length).toBeGreaterThan(0);
    expect(feedback.analysisScore).toBeGreaterThan(0);
  });
});

describe('pilot metrics', () => {
  it('counts completion and safety from sessions', () => {
    const template = BUILTIN_TEMPLATES[0];
    const design = createExampleDesign(template);
    const review = evaluateDesign(design, template).review;
    const completed = makeSession({
      status: 'report',
      design,
      reviews: [review],
      designScore: review.total,
      analysisScore: 80,
      report: {
        title: '보고서',
        question: design.question,
        hypothesis: '',
        variables: { independent: '', dependent: '', controlled: [] },
        materials: [],
        procedure: [],
        data: [],
        unit: '초',
        graphType: 'line',
        claim: '',
        evidence: '',
        reasoning: '',
        reflection: '',
        createdAt: new Date().toISOString(),
      },
    });
    const safety = makeSession({
      studentUid: 'stu_safety',
      safetyFlags: ['불이나 성냥'],
    });
    const metrics = computePilotMetrics([completed, safety]);
    expect(metrics.totalSessions).toBe(2);
    expect(metrics.completionRate).toBe(50);
    expect(metrics.safetyFlags).toBe(1);
  });
});

describe('AI proxy contract with mock mode', () => {
  const originalMock = process.env.OPENCODE_MOCK;
  const originalKey = process.env.OPENCODE_API_KEY;

  afterEach(() => {
    if (originalMock === undefined) delete process.env.OPENCODE_MOCK;
    else process.env.OPENCODE_MOCK = originalMock;
    if (originalKey === undefined) delete process.env.OPENCODE_API_KEY;
    else process.env.OPENCODE_API_KEY = originalKey;
  });

  it('parses fenced JSON and sanitizes personal information', () => {
    expect(parseJsonObject('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(parseJsonObject('prefix {"ok":true} suffix')).toEqual({ ok: true });
    expect(parseJsonObject('not json')).toBeNull();
    expect(maskPersonalInfo('연락처 010-1234-5678, a@b.com')).toBe(
      '연락처 [전화번호], [이메일]',
    );
  });

  it('returns only existing issue ids and does not change rule scores', async () => {
    process.env.OPENCODE_MOCK = '1';
    delete process.env.OPENCODE_API_KEY;
    const template = BUILTIN_TEMPLATES[0];
    const design = createExampleDesign(template);
    design.hypothesis.becauseClause = '';
    design.safety.checklist = design.safety.checklist.map((item) => ({ ...item, checked: false }));
    const { review } = evaluateDesign(design, template);
    const totalBefore = review.total;
    const narrative = await generateDesignNarrative(design, template, review);
    expect(narrative.mode).toBe('mock');
    expect(narrative.data).not.toBeNull();
    expect(narrative.data?.strengths.length).toBeGreaterThan(0);
    if (narrative.data) {
      for (const id of Object.keys(narrative.data.issueQuestions)) {
        expect(review.issues.some((issue) => issue.id === id)).toBe(true);
      }
    }
    // The narrative never changes the rule score or approval status.
    expect(review.total).toBe(totalBefore);
    expect(review.status).toBe('needs_revision');
    expect(review.issues.some((issue) => issue.severity === 'critical')).toBe(true);
  });
});
