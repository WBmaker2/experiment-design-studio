import type { ActualData, ExperimentDesign, ExperimentTemplate } from '../types';
import { average, nowIso, round } from './utils';

export interface ActualConditionInput {
  value: number;
  trials: number[];
}

export function buildActualData(
  design: ExperimentDesign,
  template: ExperimentTemplate,
  input: ActualConditionInput[],
  note: string,
): { ok: true; data: ActualData } | { ok: false; message: string } {
  const independent = design.variables.independent[0];
  const values = (
    independent?.values?.length ? independent.values : template.simulation.independent.values
  )
    .filter((value) => Number.isFinite(value))
    .slice()
    .sort((a, b) => a - b);
  if (!Array.isArray(input) || input.length !== values.length) {
    return { ok: false, message: '모든 실험 조건의 측정값을 입력해 주세요.' };
  }
  const requiredTrials = Math.max(3, design.dataPlan.trials);
  const conditions = [];
  for (const value of values) {
    const row = input.find((item) => Number(item.value) === value);
    if (!row) return { ok: false, message: '빠진 조건이 있어요.' };
    const trials = row.trials.map(Number).filter((trial) => Number.isFinite(trial) && trial >= 0);
    if (trials.length !== requiredTrials) {
      return { ok: false, message: `측정값을 ${requiredTrials}회 모두 입력해 주세요.` };
    }
    if (trials.some((trial) => trial > 10_000)) {
      return { ok: false, message: '측정값이 너무 커요. 단위를 확인해 주세요.' };
    }
    conditions.push({
      condition:
        independent?.labels?.[String(value)] ??
        `${value}${independent?.unit ? ` ${independent.unit}` : ''}`,
      value,
      trials,
      average: round(average(trials), 2),
    });
  }
  if (!conditions.length) return { ok: false, message: '측정값이 비어 있어요.' };
  return {
    ok: true,
    data: {
      conditions,
      unit: design.variables.dependent.unit,
      note: note.trim().slice(0, 500),
      enteredAt: nowIso(),
    },
  };
}
