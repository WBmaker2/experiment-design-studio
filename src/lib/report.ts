import type {
  AnalysisNote,
  ExperimentDesign,
  ExperimentTemplate,
  LabReport,
  SimulationRun,
} from '../types';
import { hypothesisText } from './design';
import { nowIso } from './utils';
import { valuesLabel } from './template';

export function buildReport(
  design: ExperimentDesign,
  template: ExperimentTemplate,
  run: SimulationRun | undefined,
  analysis: AnalysisNote,
  reflection: string,
): LabReport {
  const independent = design.variables.independent[0];
  return {
    title: template.title,
    question: design.question,
    hypothesis: hypothesisText(design),
    variables: {
      independent: independent
        ? `${independent.name} (${valuesLabel(independent.values, independent.unit, independent.labels)})`
        : '',
      dependent: `${design.variables.dependent.name} (${design.variables.dependent.unit})`,
      controlled: design.variables.controlled
        .filter((item) => item.name.trim())
        .map((item) => (item.howToKeep.trim() ? `${item.name}: ${item.howToKeep}` : item.name)),
    },
    materials: design.materials.filter(Boolean),
    procedure: design.procedure.map((item) => item.text).filter(Boolean),
    data: run?.conditions ?? [],
    unit: design.variables.dependent.unit,
    graphType: design.dataPlan.graphType,
    claim: analysis.claim,
    evidence: analysis.evidence,
    reasoning: analysis.reasoning,
    reflection,
    createdAt: nowIso(),
  };
}

export function reportRank(
  designScore: number | undefined,
  analysisScore: number | undefined,
): number | undefined {
  if (designScore === undefined) return undefined;
  if (analysisScore === undefined) return Math.round(designScore);
  return Math.round(0.6 * designScore + 0.4 * analysisScore);
}

export function reportRows(report: LabReport): { condition: string; trials: string; average: string }[] {
  return report.data.map((condition) => ({
    condition: condition.condition,
    trials: condition.trials.join(' · '),
    average: `${condition.average} ${report.unit}`,
  }));
}
