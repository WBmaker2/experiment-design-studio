import type { ExperimentTemplate } from '../types';

export function optionLabel(
  labels: Record<string, string> | undefined,
  value: number,
  unit = '',
): string {
  return labels?.[String(value)] ?? `${value}${unit ? ` ${unit}` : ''}`;
}

export function valuesLabel(
  values: number[],
  unit: string,
  labels?: Record<string, string>,
): string {
  return values.map((value) => optionLabel(labels, value, unit)).join(' · ');
}

export function templateIndependentLabel(template: ExperimentTemplate): string {
  return valuesLabel(
    template.simulation.independent.values,
    template.simulation.independent.unit,
    template.simulation.independent.labels,
  );
}
