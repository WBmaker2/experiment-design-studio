import type { SimulationCondition, SimulationKind, SimulationRun } from '../types';
import { average, nowIso, round, uid } from './utils';

/** xmur3 string hash → 32-bit unsigned int. */
export function hash32(input: string): number {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

/** mulberry32 seeded pseudo-random generator. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic physical-ish models.
 * The same seed always produces the same trial values.
 */
export function simulateTrial(kind: SimulationKind, value: number, seed: number): number {
  const rng = seededRandom(seed);
  switch (kind) {
    case 'pendulum': {
      const lengthM = Math.max(0.05, value / 100);
      const tenSwings = 10 * 2 * Math.PI * Math.sqrt(lengthM / 9.8);
      const noise = (rng() - 0.5) * tenSwings * 0.035;
      return round(Math.max(0.1, tenSwings + noise), 2);
    }
    case 'friction_car': {
      const friction = value === 1 ? 0.45 : value === 2 ? 0.25 : 0.08;
      const distance = 42 + (1 - friction) * 240;
      const noise = (rng() - 0.5) * 12;
      return round(Math.max(10, distance + noise), 1);
    }
    case 'solubility': {
      const amount = 55 + 1.6 * Math.max(0, value - 20);
      const noise = (rng() - 0.5) * 6;
      return round(Math.max(5, amount + noise), 1);
    }
    case 'plant_growth': {
      const height = value === 1 ? 9.5 : value === 2 ? 11.2 : 13.1;
      const noise = (rng() - 0.5) * 1.2;
      return round(Math.max(1, height + noise), 1);
    }
    case 'bulb_brightness': {
      const current = 60 + 45 * Math.max(0, value - 1);
      const noise = (rng() - 0.5) * 8;
      return round(Math.max(5, current + noise), 1);
    }
    case 'paper_bridge': {
      const weight = value === 1 ? 260 : value === 2 ? 390 : 520;
      const noise = (rng() - 0.5) * 36;
      return round(Math.max(20, weight + noise), 1);
    }
    default: {
      // Paper helicopter: taller wings catch more air, so fall time grows.
      const base = 0.8 + 0.12 * Math.max(1, value);
      const noise = (rng() - 0.5) * 0.2;
      return round(Math.max(0.3, base + noise), 2);
    }
  }
}

export interface SimulationRequest {
  sessionId: string;
  templateId: string;
  runIndex: number;
  kind: SimulationKind;
  values: number[];
  unit: string;
  trials: number;
  decimals?: number;
  labels?: Record<string, string>;
}

export function simulateExperiment(request: SimulationRequest): SimulationRun {
  const { sessionId, templateId, runIndex, kind, values, unit, trials, decimals = 2, labels } = request;
  const runSeed = hash32(`${sessionId}|${templateId}|${runIndex}`);
  const conditions: SimulationCondition[] = values.map((value, conditionIndex) => {
    const trialValues = Array.from({ length: Math.max(1, trials) }, (_, trialIndex) => {
      const seed = hash32(`${runSeed}|${conditionIndex}|${trialIndex}|${value}`);
      return simulateTrial(kind, value, seed);
    });
    return {
      condition: labels?.[String(value)]?.trim() || `${value} ${unit}`.trim(),
      value,
      trials: trialValues,
      average: round(average(trialValues), decimals),
    };
  });

  return {
    id: uid('run_'),
    templateId,
    input: {
      independentValue: values.join(', '),
      trials,
    },
    seed: runSeed,
    unit,
    conditions,
    createdAt: nowIso(),
  };
}

export function describeModel(kind: SimulationKind): string {
  switch (kind) {
    case 'pendulum':
      return '진자 주기 공식 T = 2π√(L/g)를 바탕으로 계산해요. 실 길이만 결과에 영향을 줘요.';
    case 'friction_car':
      return '표면의 마찰 계수에 따라 이동 거리가 달라지는 모델이에요. 표면 코드는 수업용으로 미리 정한 값이에요.';
    case 'solubility':
      return '물의 온도가 높을수록 설탕이 더 많이 녹는 경향을 단순화한 모델이에요.';
    case 'plant_growth':
      return '빛의 색에 따라 14일 동안 자란 키를 비교하는 결정론 모델이에요. 실제 식물은 더 많은 변인의 영향을 받아요.';
    case 'bulb_brightness':
      return '건전지 수가 늘어날수록 전압과 전류가 커지는 전기 모델이에요. 저전압 건전지만 사용해요.';
    case 'paper_bridge':
      return '접는 방법에 따라 하중이 퍼지는 정도가 달라지는 구조 모델이에요.';
    default:
      return '날개가 길수록 공기 저항이 커지는 관계를 바탕으로 계산해요. 같은 입력이면 같은 결과가 나와요.';
  }
}
