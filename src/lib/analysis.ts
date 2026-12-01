import type {
  AnalysisFeedback,
  DesignSession,
  ExperimentTemplate,
  SimulationRun,
} from '../types';
import { nowIso } from './utils';
import { scoreToRank } from './design';

export interface AnalysisInput {
  claim: string;
  evidence: string;
  reasoning: string;
}

export function analysisSnapshot(input: AnalysisInput): string {
  return [input.claim, input.evidence, input.reasoning]
    .map((value) => value.trim().replace(/\s+/g, ' '))
    .join('\u0000');
}

function countNumbers(text: string): number {
  return (text.match(/\d+(\.\d+)?/g) ?? []).length;
}

function containsValue(text: string, value: number): boolean {
  const normalized = text.replace(/\s/g, '');
  return normalized.includes(String(value));
}

export function evaluateAnalysis(
  input: AnalysisInput,
  template: ExperimentTemplate,
  run: SimulationRun | undefined,
  designScore: number | undefined,
): AnalysisFeedback {
  const claim = input.claim.trim();
  const evidence = input.evidence.trim();
  const reasoning = input.reasoning.trim();
  const all = `${claim} ${evidence} ${reasoning}`;
  const independent = template.simulation.independent.name;
  const dependent = template.simulation.dependent.name;
  const unit = template.simulation.dependent.unit;
  const scienceWords =
    template.simulation.kind === 'pendulum'
      ? /(중력|실|길이|원호|거리|주기|왕복|무게|진자)/
      : /(공기\s*저항|저항|공기|면적|날개|중력|무게|낙하)/;
  const causal = /(왜냐하면|때문|므로|라서|로\s*인해|수록|기\s*때문|해서|하여)/;
  const trend = /(수록|길어|짧아|늘어|줄어|증가|감소|많아|적어|높아|낮아|커지|작아|차이|비례|반비례)/;

  // Claim — 30
  let claimScore = claim.length >= 8 ? 6 : claim.length > 0 ? 3 : 0;
  if (trend.test(claim)) claimScore += 7;
  if (claim.includes(independent) || independent.split(' ').some((part) => part && claim.includes(part))) {
    claimScore += 5;
  }
  if (claim.includes(dependent) || dependent.split(' ').some((part) => part && claim.includes(part))) {
    claimScore += 5;
  }
  if (run && run.conditions.filter((condition) => containsValue(claim, condition.value)).length >= 2) {
    claimScore += 4;
  } else if (/(조건|비교|차이)/.test(claim)) {
    claimScore += 2;
  }
  if (claim.length >= 15) claimScore += 3;
  claimScore = Math.min(30, claimScore);

  // Evidence — 30
  const numbers = countNumbers(evidence);
  const usedConditions = run
    ? run.conditions.filter((condition) => containsValue(evidence, condition.value)).length
    : 0;
  let evidenceScore = evidence.length >= 10 ? 6 : evidence.length > 0 ? 3 : 0;
  if (numbers >= 2) evidenceScore += 10;
  else if (numbers === 1) evidenceScore += 6;
  if (evidence.includes(unit)) evidenceScore += 5;
  if (usedConditions >= 2) evidenceScore += 5;
  else if (usedConditions === 1) evidenceScore += 3;
  if (/평균/.test(evidence)) evidenceScore += 2;
  if (evidence.length >= 25) evidenceScore += 2;
  evidenceScore = Math.min(30, evidenceScore);

  // Reasoning — 30
  let reasoningScore = reasoning.length >= 10 ? 5 : reasoning.length > 0 ? 2 : 0;
  if (scienceWords.test(reasoning)) reasoningScore += 10;
  if (causal.test(reasoning)) reasoningScore += 7;
  if (
    reasoning.includes(independent) ||
    reasoning.includes(dependent) ||
    independent.split(' ').some((part) => part.length > 1 && reasoning.includes(part))
  ) {
    reasoningScore += 5;
  }
  if (reasoning.length >= 20) reasoningScore += 3;
  reasoningScore = Math.min(30, reasoningScore);

  // Clarity — 10
  let clarityScore = 0;
  if (claim.length >= 5 && evidence.length >= 5 && reasoning.length >= 5) clarityScore += 4;
  const totalLength = claim.length + evidence.length + reasoning.length;
  if (totalLength >= 30 && totalLength <= 450) clarityScore += 3;
  const sentenceEndings = (all.match(/(다|요|음|임|였다|한다|된다)(\.|\s|$)/g) ?? []).length;
  if (sentenceEndings >= 2) clarityScore += 3;
  clarityScore = Math.min(10, clarityScore);

  const analysisScore = Math.min(
    100,
    claimScore + evidenceScore + reasoningScore + clarityScore,
  );

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (trend.test(claim)) strengths.push('주장에 데이터의 경향이 드러나 있어요.');
  else improvements.push('주장에 “길수록”, “줄어들었다”처럼 경향을 한 단어로 넣어 보세요.');
  if (numbers >= 2) strengths.push('근거에 실제 측정값을 두 개 이상 인용했어요.');
  else improvements.push('근거에 표에서 찾은 실제 평균값을 숫자로 넣어 보세요.');
  if (evidence.includes(unit)) strengths.push(`근거에 단위(${unit})를 함께 썼어요.`);
  else improvements.push(`근거의 숫자 뒤에 단위(${unit})를 붙여 보세요.`);
  if (scienceWords.test(reasoning)) strengths.push('추론에서 과학 개념을 사용했어요.');
  else improvements.push('추론에 공기 저항, 중력, 실 길이 같은 과학 개념을 넣어 보세요.');
  if (causal.test(reasoning)) strengths.push('추론에서 원인과 결과를 연결했어요.');
  else improvements.push('추론에 “왜냐하면”이나 “~때문에”를 넣어 이유를 이어 보세요.');
  if (clarityScore >= 7) strengths.push('세 문장이 읽기 쉽게 정리되어 있어요.');
  if (!strengths.length) strengths.push('주장-근거-추론을 끝까지 써 보았어요. 이제 내용을 다듬어 볼까요?');
  if (!improvements.length) improvements.push('다음에는 오차가 생긴 이유도 한 문장 더 생각해 보세요.');

  const finalScore =
    designScore === undefined
      ? undefined
      : Math.round(0.6 * designScore + 0.4 * analysisScore);
  const rank = finalScore === undefined ? undefined : scoreToRank(finalScore);

  const feedback =
    improvements.length > 0
      ? `${strengths[0]} ${improvements[0]}`
      : `${strengths[0]} 주장, 근거, 추론이 잘 연결됐어요. 이번 실험에서 가장 놀라운 점은 무엇이었나요?`;

  return {
    analysisScore,
    strengths,
    improvements,
    feedback,
    finalScore,
    rank,
    createdAt: nowIso(),
  };
}

export function rankDescription(rank: string): string {
  switch (rank) {
    case '수석 연구원':
      return '실험 승인서에 금장 도장을 찍을 수 있어요.';
    case '선임 연구원':
      return '변인을 정확히 다루고 데이터로 설명했어요.';
    case '연구원':
      return '설계와 분석의 기본을 잘 갖췄어요.';
    default:
      return '첫 실험 노트를 완성했어요. 다음 실험에서 더 자라요.';
  }
}

export function sessionAverage(session: DesignSession): number {
  const conditions = session.runs[session.runs.length - 1]?.conditions ?? [];
  if (!conditions.length) return 0;
  return (
    conditions.reduce((sum, condition) => sum + condition.average, 0) / conditions.length
  );
}
