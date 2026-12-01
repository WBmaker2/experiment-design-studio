import { GENERAL_SAFETY, RISK_RULES, STEPS, STEP_GUIDES } from '../data/studio';
import type {
  DesignReview,
  DesignScores,
  ExperimentDesign,
  ExperimentTemplate,
  ReviewIssue,
  RubricKey,
} from '../types';
import { nowIso, round, uid } from './utils';

export function createEmptyDesign(template: ExperimentTemplate): ExperimentDesign {
  const checklist = [...template.safety, ...GENERAL_SAFETY].map((item) => ({
    id: item.id,
    checked: false,
  }));
  return {
    templateId: template.id,
    question: '',
    hypothesis: {
      ifClause: '',
      thenClause: '',
      becauseClause: '',
      direction: '',
    },
    variables: {
      independent: [
        {
          id: 'ind-1',
          name: template.simulation.independent.name,
          values: [...template.simulation.independent.values],
          unit: template.simulation.independent.unit,
          labels: template.simulation.independent.labels
            ? { ...template.simulation.independent.labels }
            : undefined,
        },
      ],
      dependent: {
        name: template.simulation.dependent.name,
        unit: template.simulation.dependent.unit,
        howToMeasure: '',
      },
      controlled: [
        { id: 'con-1', name: '', howToKeep: '' },
        { id: 'con-2', name: '', howToKeep: '' },
      ],
    },
    materials: [],
    procedure: [
      { step: 1, text: '' },
      { step: 2, text: '' },
      { step: 3, text: '' },
    ],
    dataPlan: {
      trials: Math.max(3, template.simulation.dependent.trials),
      tableColumns: [],
      graphType: 'line',
      unit: template.simulation.dependent.unit,
    },
    safety: {
      checklist,
      note: '',
    },
  };
}

interface ExampleContent {
  question: string;
  ifClause: string;
  thenClause: string;
  becauseClause: string;
  direction: 'increase' | 'decrease' | 'difference';
  dependent: { name: string; unit: string; howToMeasure: string };
  controlled: { name: string; howToKeep: string }[];
  procedure: string[];
  note: string;
}

const EXTRA_EXAMPLES: Record<string, ExampleContent> = {
  'friction-car': {
    question: '자동차가 달리는 표면이 달라지면 이동 거리는 어떻게 달라질까?',
    ifClause: '자동차가 달리는 표면을 매끄럽게 하면',
    thenClause: '이동 거리는 길어질 것이다',
    becauseClause: '표면이 매끄러울수록 마찰이 작아지기 때문이다',
    direction: 'increase',
    dependent: {
      name: '이동 거리',
      unit: 'cm',
      howToMeasure: '자동차가 멈춘 위치까지 자로 잰다.',
    },
    controlled: [
      { name: '경사로 높이', howToKeep: '15cm로 같게 만든다.' },
      { name: '자동차 무게', howToKeep: '같은 자동차를 사용한다.' },
      { name: '출발 위치', howToKeep: '같은 출발선에서 놓는다.' },
    ],
    procedure: [
      '같은 경사로 높이 15cm를 만든다.',
      '바닥에 거친 천, 골판지, 매끄러운 판을 차례로 깐다.',
      '같은 출발선에서 자동차를 놓고 멈출 때까지의 거리를 자로 잰다.',
      '표면마다 3번 반복하고 평균을 낸다.',
    ],
    note: '경사로를 바닥에 단단히 고정하고, 자동차를 사람에게 날리지 않는다.',
  },
  solubility: {
    question: '물의 온도가 높아지면 설탕이 녹는 양은 어떻게 달라질까?',
    ifClause: '물의 온도를 높이면',
    thenClause: '녹는 설탕의 양은 많아질 것이다',
    becauseClause: '물 입자가 더 활발하게 움직여 설탕을 더 많이 둘러싸기 때문이다',
    direction: 'increase',
    dependent: {
      name: '녹는 설탕의 양',
      unit: 'g',
      howToMeasure: '더 이상 녹지 않을 때까지 넣은 설탕의 양을 저울로 잰다.',
    },
    controlled: [
      { name: '물의 양', howToKeep: '100mL로 같게 한다.' },
      { name: '설탕 종류', howToKeep: '같은 설탕을 사용한다.' },
      { name: '젓는 횟수', howToKeep: '10회로 같게 한다.' },
    ],
    procedure: [
      '같은 양의 물 100mL를 세 컵에 준비한다.',
      '물의 온도를 20℃, 40℃, 60℃로 맞춘다.',
      '설탕을 조금씩 넣고 10번씩 저으면서 더 이상 녹지 않을 때까지의 양을 잰다.',
      '온도마다 3번 반복하고 평균을 낸다.',
    ],
    note: '따뜻한 물은 교사가 준비하고, 물을 마시거나 맛보지 않는다.',
  },
  'plant-growth': {
    question: '식물에 비추는 빛의 색이 달라지면 14일 후 키는 어떻게 달라질까?',
    ifClause: '식물에 비추는 빛을 흰 빛으로 하면',
    thenClause: '14일 후 키가 더 클 것이다',
    becauseClause: '흰 빛은 여러 색을 함께 가지고 있어 식물이 빛을 더 많이 흡수하기 때문이다',
    direction: 'increase',
    dependent: {
      name: '14일 후 키',
      unit: 'cm',
      howToMeasure: '화분 흙에서부터 가장 높은 잎 끝까지 자로 잰다.',
    },
    controlled: [
      { name: '씨앗', howToKeep: '같은 콩 씨앗을 심는다.' },
      { name: '흙과 화분', howToKeep: '같은 흙과 같은 화분을 사용한다.' },
      { name: '물의 양', howToKeep: '매일 30mL씩 같은 양을 준다.' },
    ],
    procedure: [
      '같은 콩 씨앗을 같은 흙에 심는다.',
      '화분마다 빨간 빛, 파란 빛, 흰 빛을 비춘다.',
      '매일 같은 양의 물을 주고 14일 동안 관찰한다.',
      '14일 뒤 식물의 키를 자로 재고 3개체의 평균을 낸다.',
    ],
    note: '흙을 만진 뒤 손을 씻고, 식물을 먹거나 입에 대지 않는다.',
  },
  'bulb-brightness': {
    question: '전구에 연결하는 건전지 수가 늘어나면 전류는 어떻게 달라질까?',
    ifClause: '전구에 연결하는 건전지 수를 늘리면',
    thenClause: '전구에 흐르는 전류는 커질 것이다',
    becauseClause: '건전지를 직렬로 연결하면 전압이 커져 더 많은 전류가 흐르기 때문이다',
    direction: 'increase',
    dependent: {
      name: '전류',
      unit: 'mA',
      howToMeasure: '전류계를 회로에 연결하고 눈금을 읽는다.',
    },
    controlled: [
      { name: '전구', howToKeep: '같은 전구를 사용한다.' },
      { name: '전선', howToKeep: '같은 전선을 사용한다.' },
      { name: '건전지 종류', howToKeep: '같은 1.5V 건전지를 사용한다.' },
    ],
    procedure: [
      '같은 전구와 전선으로 회로를 만든다.',
      '건전지를 1개, 2개, 3개로 연결한다.',
      '각 조건에서 전류계의 값을 읽는다.',
      '조건마다 3번 반복하고 평균을 낸다.',
    ],
    note: '1.5V 건전지만 사용하고, 전구가 뜨거우면 연결을 끄고 만진다.',
  },
  'paper-bridge': {
    question: '종이 다리의 접는 방법이 달라지면 견디는 무게는 어떻게 달라질까?',
    ifClause: '종이 다리를 주름 모양으로 접으면',
    thenClause: '견디는 무게가 커질 것이다',
    becauseClause: '하중이 여러 방향으로 퍼져 종이가 더 무거운 것을 견디기 때문이다',
    direction: 'increase',
    dependent: {
      name: '견디는 무게',
      unit: 'g',
      howToMeasure: '다리가 무너질 때까지 올린 동전의 무게를 저울로 잰다.',
    },
    controlled: [
      { name: '종이', howToKeep: '같은 A4 종이를 사용한다.' },
      { name: '다리 길이', howToKeep: '20cm로 같게 만든다.' },
      { name: '받침대 거리', howToKeep: '15cm로 같게 한다.' },
    ],
    procedure: [
      '같은 A4 종이를 계단, 롤, 주름 모양으로 접는다.',
      '책 두 권을 15cm 간격으로 놓고 종이 다리를 올린다.',
      '동전을 하나씩 올려 다리가 무너질 때까지의 무게를 잰다.',
      '접는 방법마다 3번 반복하고 평균을 낸다.',
    ],
    note: '무게를 조금씩 올리고, 다리 위에 올라가지 않는다.',
  },
};

export function createExampleDesign(template: ExperimentTemplate): ExperimentDesign {
  const base = createEmptyDesign(template);
  base.safety.checklist = base.safety.checklist.map((item) => ({ ...item, checked: true }));

  const extra = EXTRA_EXAMPLES[template.id];
  if (extra) {
    base.question = extra.question;
    base.hypothesis = {
      ifClause: extra.ifClause,
      thenClause: extra.thenClause,
      becauseClause: extra.becauseClause,
      direction: extra.direction,
    };
    base.variables.dependent = extra.dependent;
    base.variables.controlled = extra.controlled.map((item, index) => ({
      id: `con-${index + 1}`,
      ...item,
    }));
    base.materials = [...template.materials];
    base.procedure = extra.procedure.map((text, index) => ({
      step: index + 1,
      text,
    }));
    base.safety.note = extra.note;
    base.dataPlan.graphType = template.simulation.kind === 'paper_bridge' ? 'bar' : 'line';
    return syncDesign(base);
  }

  if (template.simulation.kind === 'pendulum') {
    base.question = '진자의 실 길이가 길어지면 10회 왕복 시간은 어떻게 달라질까?';
    base.hypothesis = {
      ifClause: '진자의 실 길이를 길게 하면',
      thenClause: '10회 왕복 시간은 길어질 것이다',
      becauseClause: '실이 길수록 추가 움직이는 거리가 길어지기 때문이다',
      direction: 'increase',
    };
    base.variables.independent = [
      { id: 'ind-1', name: '실 길이', values: [20, 40, 60], unit: 'cm' },
    ];
    base.variables.dependent = {
      name: '10회 왕복 시간',
      unit: '초',
      howToMeasure: '추를 가만히 놓은 순간부터 10번 왕복이 끝날 때까지 스톱워치로 잰다.',
    };
    base.variables.controlled = [
      { id: 'con-1', name: '추의 무게', howToKeep: '같은 추 50g을 쓴다.' },
      { id: 'con-2', name: '처음 각도', howToKeep: '15°로 같게 잡고 가만히 놓는다.' },
      { id: 'con-3', name: '지지대', howToKeep: '같은 지지대를 테이프로 단단히 고정한다.' },
    ];
    base.materials = [...template.materials];
    base.procedure = [
      { step: 1, text: '실 길이를 20cm, 40cm, 60cm로 맞춘 진자를 만든다.' },
      { step: 2, text: '추를 15°로 잡고 가만히 놓는다.' },
      { step: 3, text: '10회 왕복하는 데 걸린 시간을 스톱워치로 잰다.' },
      { step: 4, text: '조건마다 3번 반복하고 평균을 낸다.' },
    ];
    base.safety.note = '흔들리는 추 가까이에 서지 않고, 지지대를 책상에 단단히 고정한다.';
  } else {
    base.question = '종이 헬리콥터의 날개 길이가 길어지면 낙하 시간은 어떻게 달라질까?';
    base.hypothesis = {
      ifClause: '종이 헬리콥터의 날개 길이를 길게 하면',
      thenClause: '낙하 시간은 길어질 것이다',
      becauseClause: '날개가 길수록 공기 저항을 더 많이 받기 때문이다',
      direction: 'increase',
    };
    base.variables.independent = [
      { id: 'ind-1', name: '날개 길이', values: [4, 6, 8], unit: 'cm' },
    ];
    base.variables.dependent = {
      name: '낙하 시간',
      unit: '초',
      howToMeasure: '손을 놓는 순간부터 바닥에 닿을 때까지 스톱워치로 잰다.',
    };
    base.variables.controlled = [
      { id: 'con-1', name: '떨어뜨리는 높이', howToKeep: '벽에 2m 표시를 하고 같은 높이에서 떨어뜨린다.' },
      { id: 'con-2', name: '종이 종류', howToKeep: '같은 A4 종이를 쓴다.' },
      { id: 'con-3', name: '클립 무게', howToKeep: '같은 클립을 하나씩 단다.' },
    ];
    base.materials = [...template.materials];
    base.procedure = [
      { step: 1, text: '같은 종이로 날개 길이 4cm, 6cm, 8cm 헬리콥터 3개를 만든다.' },
      { step: 2, text: '벽에 2m 높이를 표시하고, 그 높이에서 헬리콥터를 떨어뜨린다.' },
      { step: 3, text: '손을 놓는 순간부터 바닥에 닿을 때까지의 시간을 스톱워치로 잰다.' },
      { step: 4, text: '조건마다 3번 반복하고 평균을 낸다.' },
    ];
    base.safety.note = '가위는 책상에서 교사와 함께 사용하고, 떨어뜨릴 때 얼굴이 닿지 않게 물러선다.';
  }

  base.dataPlan.graphType = 'line';
  return syncDesign(base);
}

export function tableColumnsFor(design: ExperimentDesign): string[] {
  const independent = design.variables.independent[0];
  const name = independent?.name.trim() || '조건';
  const unit = independent?.unit.trim();
  const trials = Math.max(1, design.dataPlan?.trials ?? 3);
  return [
    `${name}${unit ? ` (${unit})` : ''}`,
    ...Array.from({ length: trials }, (_, index) => `${index + 1}차`),
    '평균',
  ];
}

export function syncDesign(design: ExperimentDesign): ExperimentDesign {
  const normalized: ExperimentDesign = {
    ...design,
    procedure: design.procedure.map((item, index) => ({ ...item, step: index + 1 })),
    dataPlan: {
      ...design.dataPlan,
      unit: design.dataPlan.unit || design.variables.dependent.unit,
      tableColumns: tableColumnsFor(design),
    },
    variables: {
      ...design.variables,
      independent: design.variables.independent.map((item) => ({
        ...item,
        values: item.values.filter((value) => Number.isFinite(value)),
      })),
    },
  };
  return normalized;
}

export function hypothesisText(design: ExperimentDesign): string {
  const { ifClause, thenClause, becauseClause } = design.hypothesis;
  if (!ifClause.trim() && !thenClause.trim() && !becauseClause.trim()) return '';
  const strip = (value: string) => value.trim().replace(/[.。!?]+$/, '');
  const ifPart = strip(ifClause) || '…';
  const thenPart = strip(thenClause) || '…';
  const becausePart = strip(becauseClause) || '…';
  return `만약 ${ifPart}, ${thenPart}. 왜냐하면 ${becausePart}.`;
}

const COMPARISON =
  /(달라|어떻게|비교|영향|클수록|작을수록|길수록|짧을수록|많을수록|적을수록|높을수록|낮을수록|무거울수록|가벼울수록|빠를수록|느릴수록|얼마나|차이)/;

const BAD_QUESTION = /(좋을까|잘\s*날|재미|예쁘|멋있|잘\s*되|최고|행복)/;

const MEASURE_WORDS = /(재|측정|기록|스톱워치|타이머|자로|초|cm|평균|관찰)/;
const REPEAT_WORDS = /(반복|3번|세\s*번|3회|평균|여러\s*번)/;

export interface StepState {
  complete: boolean;
  missing: string[];
}

export function getStepState(design: ExperimentDesign, step: number): StepState {
  const missing: string[] = [];
  switch (step) {
    case 1: {
      const question = design.question.trim();
      if (question.length < 10) missing.push('질문을 10자 이상 써 주세요.');
      if (!COMPARISON.test(question)) missing.push('“어떻게 달라질까”처럼 비교하는 말을 넣어 주세요.');
      if (BAD_QUESTION.test(question)) missing.push('“좋을까” 대신 잴 수 있는 질문으로 바꿔 주세요.');
      break;
    }
    case 2: {
      const { ifClause, thenClause, becauseClause, direction } = design.hypothesis;
      if (ifClause.trim().length < 4) missing.push('“만약” 뒤에 바꿀 조건을 써 주세요.');
      if (thenClause.trim().length < 4) missing.push('“그러면” 뒤에 예상 결과를 써 주세요.');
      if (!direction) missing.push('결과가 늘어날지, 줄어들지, 차이만 있을지 골라 주세요.');
      if (becauseClause.trim().length < 10) missing.push('“왜냐하면” 뒤에 과학적 이유를 10자 이상 써 주세요.');
      break;
    }
    case 3: {
      const independents = design.variables.independent.filter((item) => item.name.trim());
      if (independents.length !== 1) {
        missing.push('바꾸는 변인은 딱 하나만 남겨 주세요.');
      } else {
        if (!independents[0].unit.trim() && !independents[0].labels) {
          missing.push('독립변인의 단위를 써 주세요.');
        }
        if (independents[0].values.length < 2) missing.push('독립변인 값을 2개 이상 정해 주세요.');
      }
      const dependent = design.variables.dependent;
      if (!dependent.name.trim()) missing.push('재는 변인(종속변인)의 이름을 써 주세요.');
      if (!dependent.unit.trim()) missing.push('종속변인의 단위를 골라 주세요.');
      if (dependent.howToMeasure.trim().length < 5) missing.push('종속변인을 어떻게 잴지 써 주세요.');
      const controlled = design.variables.controlled.filter(
        (item) => item.name.trim() && item.howToKeep.trim(),
      );
      if (controlled.length < 2) missing.push('똑같이 유지할 통제변인을 2개 이상, 유지 방법까지 써 주세요.');
      break;
    }
    case 4: {
      if (design.materials.filter((item) => item.trim()).length < 3) {
        missing.push('재료를 3개 이상 적어 주세요.');
      }
      const steps = design.procedure.filter((item) => item.text.trim().length >= 8);
      if (steps.length < 3) missing.push('따라 할 수 있는 절차를 3단계 이상 써 주세요.');
      if (!MEASURE_WORDS.test(design.procedure.map((item) => item.text).join(' '))) {
        missing.push('무엇을 어떻게 잴지 절차에 넣어 주세요.');
      }
      break;
    }
    case 5: {
      if (design.dataPlan.trials < 3) missing.push('반복 횟수를 3회 이상으로 정해 주세요.');
      if (!design.dataPlan.unit.trim()) missing.push('측정 단위를 써 주세요.');
      break;
    }
    case 6: {
      const unchecked = design.safety.checklist.filter((item) => !item.checked);
      if (unchecked.length > 0) missing.push('안전 수칙을 모두 확인해 주세요.');
      if (design.safety.note.trim().length < 5) missing.push('안전을 위해 조심할 점을 한 문장 써 주세요.');
      break;
    }
    default:
      break;
  }
  return { complete: missing.length === 0, missing };
}

export function completionCount(design: ExperimentDesign): number {
  return STEPS.filter((step) => getStepState(design, step.n).complete).length;
}

export function firstIncompleteStep(design: ExperimentDesign): number {
  const found = STEPS.find((step) => !getStepState(design, step.n).complete);
  return found?.n ?? 6;
}

export function designIsComplete(design: ExperimentDesign): boolean {
  return STEPS.every((step) => getStepState(design, step.n).complete);
}

function isNegated(text: string, index: number, length: number): boolean {
  const before = text.slice(Math.max(0, index - 16), index);
  const after = text.slice(index + length, index + length + 20);
  return /(안\s|않|금지|말고|하지|없이|피하|말아|말자)/.test(before + after);
}

export function detectSafetyRisks(texts: string[]): string[] {
  const joined = texts.join('\n');
  const found = new Set<string>();
  for (const rule of RISK_RULES) {
    const match = rule.pattern.exec(joined);
    if (match && !isNegated(joined, match.index, match[0].length)) {
      found.add(rule.label);
    }
  }
  return [...found];
}

export function collectDesignText(design: ExperimentDesign): string[] {
  return [
    design.question,
    design.hypothesis.ifClause,
    design.hypothesis.thenClause,
    design.hypothesis.becauseClause,
    ...design.variables.independent.map((item) => item.name),
    design.variables.dependent.name,
    design.variables.dependent.howToMeasure,
    ...design.variables.controlled.flatMap((item) => [item.name, item.howToKeep]),
    ...design.materials,
    ...design.procedure.map((item) => item.text),
    design.safety.note,
  ].filter(Boolean);
}

export function getHint(templateId: string, step: number, index: number): string {
  const guide = STEP_GUIDES[templateId]?.[step];
  if (!guide) return '한 번 더 천천히 읽고, 무엇을 바꾸고 무엇을 재는지 찾아보세요.';
  return guide.hints[index % guide.hints.length];
}

function issue(
  id: string,
  rubricItem: RubricKey,
  severity: ReviewIssue['severity'],
  step: number,
  title: string,
  evidence: string,
  question: string,
  example?: string,
): ReviewIssue {
  return { id, rubricItem, severity, title, evidence, question, example, step };
}

export interface Evaluation {
  review: DesignReview;
  safetyFlags: string[];
}

export function evaluateDesign(
  design: ExperimentDesign,
  template: ExperimentTemplate,
): Evaluation {
  const issues: ReviewIssue[] = [];
  const strengths: string[] = [];
  const q = design.question.trim();
  const hypothesis = design.hypothesis;
  const independents = design.variables.independent.filter((item) => item.name.trim());
  const independent = independents[0];
  const dependent = design.variables.dependent;
  const controlled = design.variables.controlled.filter((item) => item.name.trim());
  const controlledComplete = controlled.filter((item) => item.howToKeep.trim());
  const steps = design.procedure.filter((item) => item.text.trim().length >= 8);
  const materials = design.materials.filter((item) => item.trim());
  const procedureText = design.procedure.map((item) => item.text).join(' ');
  const checked = design.safety.checklist.filter((item) => item.checked);
  const risks = detectSafetyRisks(collectDesignText(design));
  const unchecked = design.safety.checklist.length - checked.length;

  const hasComparison = COMPARISON.test(q) && !BAD_QUESTION.test(q);
  const independentNameParts = (independent?.name ?? template.simulation.independent.name)
    .split(' ')
    .filter((part) => part.length > 1);
  const mentionsIndependent =
    !!independent &&
    (q.includes(independent.name.trim()) ||
      q.includes(template.simulation.independent.name) ||
      independentNameParts.some((part) => q.includes(part)));
  const mentionsDependent =
    q.includes(dependent.name.trim()) || q.includes(template.simulation.dependent.name);

  // ---- Question ----
  let questionScore = 0;
  if (q.length >= 10) questionScore += 5;
  if (hasComparison) questionScore += 3;
  if (q.includes('?')) questionScore += 3;
  if (mentionsIndependent) questionScore += 2;
  if (mentionsDependent) questionScore += 2;
  if (BAD_QUESTION.test(q)) questionScore = Math.max(0, questionScore - 4);
  questionScore = Math.min(15, questionScore);

  if (q.length < 10) {
    issues.push(
      issue(
        'q1',
        'question',
        'major',
        1,
        '질문이 조금 짧아요',
        q ? `“${q}”` : '질문이 비어 있어요.',
        '이 질문만 읽고 무엇을 바꾸고 무엇을 잴지 알 수 있을까요?',
        '“~하면 ~는 어떻게 달라질까?” 틀로 시작해 보세요.',
      ),
    );
  } else if (!hasComparison) {
    issues.push(
      issue(
        'q2',
        'question',
        'major',
        1,
        '질문에 비교하는 말이 없어요',
        `“${q}”`,
        '무엇과 무엇이 어떻게 달라지는지 잴 수 있는 말을 넣어 볼까요?',
        '“날개 길이가 길어지면 낙하 시간은 어떻게 달라질까?”처럼 써 보세요.',
      ),
    );
  } else {
    strengths.push('질문에 측정 가능한 비교가 들어 있어요.');
  }

  // ---- Hypothesis ----
  let hypothesisScore = 0;
  if (hypothesis.ifClause.trim().length >= 4) hypothesisScore += 5;
  if (hypothesis.thenClause.trim().length >= 4) hypothesisScore += 5;
  if (hypothesis.direction) hypothesisScore += 4;
  if (hypothesis.becauseClause.trim().length >= 10) hypothesisScore += 4;
  if (hypothesis.becauseClause.trim().length >= 20) hypothesisScore += 2;
  hypothesisScore = Math.min(20, hypothesisScore);

  if (hypothesis.becauseClause.trim().length < 10) {
    issues.push(
      issue(
        'h1',
        'hypothesis',
        'major',
        2,
        '가설에 과학적 이유가 부족해요',
        hypothesis.becauseClause.trim()
          ? `“왜냐하면 ${hypothesis.becauseClause.trim()}”`
          : '“왜냐하면” 뒤가 비어 있어요.',
        '왜 그런 결과가 나올 것 같나요? 내가 아는 과학 개념으로 설명해 볼까요?',
        '공기 저항, 중력, 길이, 무게 같은 과학 개념을 한 문장에 넣어 보세요.',
      ),
    );
  } else {
    strengths.push('가설에 과학적 이유가 있어요.');
  }
  if (!hypothesis.direction) {
    issues.push(
      issue(
        'h2',
        'hypothesis',
        'major',
        2,
        '결과의 방향을 정하지 않았어요',
        '예상 결과의 방향이 비어 있어요.',
        '낙하 시간이 길어질까요, 짧아질까요, 아니면 차이만 있을까요?',
        '방향 카드에서 하나를 골라 보세요.',
      ),
    );
  }
  if (hypothesis.ifClause.trim().length < 4 || hypothesis.thenClause.trim().length < 4) {
    issues.push(
      issue(
        'h3',
        'hypothesis',
        'major',
        2,
        '가설 문장이 완성되지 않았어요',
        '“만약” 또는 “그러면” 부분이 비어 있어요.',
        '어떤 조건을 바꾸면 어떤 결과가 나올지 문장으로 이어 볼까요?',
      ),
    );
  }
  if (hypothesis.direction && hypothesis.becauseClause.trim().length >= 10) {
    strengths.push('가설에 방향과 이유가 모두 있어요.');
  }

  // ---- Variables ----
  let variablesScore = 0;
  if (independents.length === 1) {
    const item = independents[0];
    if (item.values.length >= 2 && (item.unit.trim() || item.labels)) variablesScore += 10;
    else if (item.values.length >= 2) variablesScore += 7;
    else variablesScore += 5;
  } else if (independents.length > 1) {
    variablesScore += 3;
    issues.push(
      issue(
        'v1',
        'variables',
        'critical',
        3,
        '독립변인이 두 개예요',
        `바꾸는 변인이 ${independents.length}개 있어요: ${independents.map((item) => item.name).join(', ')}`,
        '두 가지를 동시에 바꾸면 무엇 때문에 결과가 달라졌는지 알 수 있을까요?',
        '하나는 통제변인으로 옮기고, 꼭 하나만 바꿔 보세요.',
      ),
    );
  } else {
    issues.push(
      issue(
        'v2',
        'variables',
        'critical',
        3,
        '독립변인을 정하지 않았어요',
        '내가 일부러 바꾸는 변인이 없어요.',
        '이 실험에서 일부러 바꿔 볼 것은 무엇인가요?',
        '템플릿의 변인 카드에서 하나를 골라 보세요.',
      ),
    );
  }

  if (independents.length === 1) {
    const item = independents[0];
    if (item.values.length < 2) {
      issues.push(
        issue(
          'v3',
          'variables',
          'major',
          3,
          '비교할 값이 하나뿐이에요',
          item.values.length
            ? `${item.name}: ${item.values.join(', ')} ${item.unit}`
            : `${item.name}의 값이 비어 있어요.`,
          '값이 하나면 무엇과 무엇을 비교할 수 있을까요?',
          '4cm, 6cm, 8cm처럼 2개 이상의 값을 정해 보세요.',
        ),
      );
    }
    if (!item.unit.trim() && !item.labels) {
      issues.push(
        issue(
          'v4',
          'variables',
          'major',
          3,
          '독립변인에 단위가 없어요',
          `“${item.name}”의 단위가 비어 있어요.`,
          '숫자만 있으면 4가 4cm인지 4초인지 알 수 없어요. 단위를 붙여 볼까요?',
        ),
      );
    }
  }

  if (!dependent.name.trim() || !dependent.unit.trim()) {
    variablesScore += dependent.name.trim() ? 3 : 0;
    issues.push(
      issue(
        'v5',
        'variables',
        'critical',
        3,
        '종속변인을 잴 수 없어요',
        !dependent.name.trim()
          ? '재는 변인(종속변인)이 비어 있어요.'
          : `“${dependent.name}”에는 단위가 없어요.`,
        '무엇을, 어떤 단위로 잴 건가요?',
        '예: 낙하 시간을 초 단위로 잰다.',
      ),
    );
  } else if (dependent.howToMeasure.trim().length < 5) {
    variablesScore += 5;
    issues.push(
      issue(
        'v6',
        'variables',
        'major',
        3,
        '재는 방법이 부족해요',
        `종속변인 “${dependent.name}”의 측정 방법이 짧아요.`,
        '언제 재기 시작하고 언제 멈추나요? 타이머는 무엇을 쓰나요?',
        '“손을 놓는 순간부터 바닥에 닿을 때까지 스톱워치로 잰다.”처럼 써 보세요.',
      ),
    );
  } else {
    variablesScore += 9;
  }

  if (controlledComplete.length >= 3) variablesScore += 6;
  else if (controlledComplete.length === 2) variablesScore += 5;
  else if (controlledComplete.length === 1) variablesScore += 3;
  if (controlledComplete.length < 2) {
    issues.push(
      issue(
        'v7',
        'variables',
        'major',
        3,
        '통제변인이 부족해요',
        `이름과 유지 방법이 모두 적힌 통제변인이 ${controlledComplete.length}개예요.`,
        '결과에 영향을 줄 수 있는 다른 조건은 무엇이 있을까요?',
        template.variablesGuide.controlledHints.slice(0, 3).join(', ') + ' 중에서 골라 보세요.',
      ),
    );
  } else {
    strengths.push('통제변인을 2개 이상 정했어요.');
  }
  if (controlled.some((item) => item.name.trim() && !item.howToKeep.trim())) {
    issues.push(
      issue(
        'v8',
        'variables',
        'minor',
        3,
        '통제변인을 어떻게 유지할지 써 주세요',
        '통제변인 이름은 있지만 유지 방법이 비어 있어요.',
        '그 조건을 똑같이 유지하려면 구체적으로 무엇을 해야 할까요?',
      ),
    );
  }
  variablesScore = Math.min(25, variablesScore);

  // ---- Procedure ----
  let procedureScore = 0;
  if (materials.length >= 3) procedureScore += 4;
  else if (materials.length > 0) procedureScore += 2;
  if (steps.length >= 3) procedureScore += 8;
  else if (steps.length === 2) procedureScore += 5;
  else if (steps.length === 1) procedureScore += 2;
  if (MEASURE_WORDS.test(procedureText)) procedureScore += 4;
  if (REPEAT_WORDS.test(procedureText)) procedureScore += 4;

  if (steps.length < 3) {
    issues.push(
      issue(
        'p1',
        'procedure',
        'major',
        4,
        '절차가 3단계보다 적어요',
        `따라 할 수 있는 절차가 ${steps.length}단계예요.`,
        '다른 친구가 그대로 따라 하려면 어떤 순서가 더 필요할까요?',
        template.procedureHints.slice(0, 3).join(' → '),
      ),
    );
  } else {
    strengths.push('절차가 순서대로 3단계 이상 있어요.');
  }
  if (materials.length < 3) {
    issues.push(
      issue(
        'p2',
        'procedure',
        'minor',
        4,
        '재료가 부족해요',
        `재료를 ${materials.length}개 적었어요.`,
        '실험을 시작하려면 무엇이 더 필요할까요?',
        template.materials.join(', '),
      ),
    );
  }
  if (!MEASURE_WORDS.test(procedureText)) {
    issues.push(
      issue(
        'p3',
        'procedure',
        'major',
        4,
        '절차에 측정 방법이 없어요',
        '절차에 무엇을 어떻게 잴지 나오지 않아요.',
        '시간을 잴 때 스톱워치의 시작과 끝은 언제인가요?',
        '“손을 놓는 순간부터 바닥에 닿을 때까지 스톱워치로 잰다.”를 절차에 넣어 보세요.',
      ),
    );
  } else {
    strengths.push('절차에 측정 방법이 들어 있어요.');
  }
  if (!REPEAT_WORDS.test(procedureText)) {
    issues.push(
      issue(
        'p4',
        'procedure',
        'minor',
        4,
        '절차에 반복이 보이지 않아요',
        '절차에 반복 횟수가 적혀 있지 않아요.',
        '같은 조건을 몇 번 반복할지 절차에도 써 볼까요?',
      ),
    );
  }
  procedureScore = Math.min(20, procedureScore);

  // ---- Data plan ----
  let dataScore = 0;
  if (design.dataPlan.trials >= 3) dataScore += 4;
  else if (design.dataPlan.trials === 2) dataScore += 2;
  if (design.dataPlan.unit.trim()) dataScore += 3;
  if (design.dataPlan.graphType) dataScore += 1;
  if (design.dataPlan.tableColumns.length >= design.dataPlan.trials + 2) dataScore += 2;
  dataScore = Math.min(10, dataScore);

  if (design.dataPlan.trials < 3) {
    issues.push(
      issue(
        'd1',
        'dataPlan',
        'major',
        5,
        '반복 횟수가 부족해요',
        `반복이 ${design.dataPlan.trials}회로 정해져 있어요.`,
        '한 번만 재면 우연인지 아닌지 알 수 있을까요?',
        '같은 조건을 3번 이상 재고 평균을 내 보세요.',
      ),
    );
  } else {
    strengths.push('같은 조건을 3번 이상 반복해요.');
  }
  if (!design.dataPlan.unit.trim()) {
    issues.push(
      issue(
        'd2',
        'dataPlan',
        'major',
        5,
        '데이터 단위가 없어요',
        '측정 단위가 비어 있어요.',
        '무엇을 어떤 단위로 기록할 건가요?',
      ),
    );
  } else {
    strengths.push('데이터에 측정 단위가 있어요.');
  }

  // ---- Safety ----
  let safetyScore = 0;
  const safetyRatio = design.safety.checklist.length
    ? checked.length / design.safety.checklist.length
    : 0;
  safetyScore += Math.round(safetyRatio * 7);
  if (design.safety.note.trim().length >= 10) safetyScore += 2;
  else if (design.safety.note.trim().length >= 4) safetyScore += 1;
  if (risks.length === 0) safetyScore += 1;
  safetyScore = Math.min(10, safetyScore);

  if (unchecked > 0) {
    issues.push(
      issue(
        'sf1',
        'safety',
        'critical',
        6,
        '안전 수칙을 모두 확인하지 않았어요',
        `${unchecked}개의 안전 수칙이 아직 확인되지 않았어요.`,
        '실험을 시작하기 전에 어떤 위험이 있을지 모두 확인해 볼까요?',
      ),
    );
  } else {
    strengths.push('안전 수칙을 모두 확인했어요.');
  }
  if (risks.length > 0) {
    issues.push(
      issue(
        'sf2',
        'safety',
        'critical',
        6,
        '위험한 실험 요소가 보여요',
        `설계에서 “${risks.join(', ')}” 관련 내용을 찾았어요.`,
        '이 실험은 교실에서 안전하게 할 수 있을까요? 위험한 부분을 빼거나 바꿔 볼까요?',
        '화학 약품, 불, 전기 콘센트, 동물·사람 대상 실험은 이 스튜디오에서 다루지 않아요.',
      ),
    );
  } else if (unchecked === 0) {
    strengths.push('설계에서 위험한 실험 요소가 발견되지 않았어요.');
  }
  if (design.safety.note.trim().length < 10) {
    issues.push(
      issue(
        'sf3',
        'safety',
        'minor',
        6,
        '안전을 위한 메모가 짧아요',
        design.safety.note.trim() || '안전 메모가 비어 있어요.',
        '실험 중에 특히 조심해야 할 점은 무엇인가요?',
        '가위, 높은 곳, 떨어지는 물체에서 조심할 점을 한 문장으로 써 보세요.',
      ),
    );
  }

  const severityRank: Record<ReviewIssue['severity'], number> = {
    critical: 0,
    major: 1,
    minor: 2,
  };
  issues.sort(
    (a, b) =>
      severityRank[a.severity] - severityRank[b.severity] ||
      a.step - b.step ||
      a.id.localeCompare(b.id),
  );

  const scores: DesignScores = {
    question: Math.round(questionScore),
    hypothesis: Math.round(hypothesisScore),
    variables: Math.round(variablesScore),
    procedure: Math.round(procedureScore),
    dataPlan: Math.round(dataScore),
    safety: Math.round(safetyScore),
  };

  const total = Math.min(
    100,
    scores.question +
      scores.hypothesis +
      scores.variables +
      scores.procedure +
      scores.dataPlan +
      scores.safety,
  );

  const criticalCount = issues.filter((item) => item.severity === 'critical').length;
  const canRunSimulation = criticalCount === 0 && total >= 80;
  const firstIssue = issues.find((item) => item.severity === 'critical') ?? issues[0];
  const firstStep = firstIssue?.step ?? 1;

  if (strengths.length === 0) {
    strengths.push('설계 노트를 끝까지 채웠어요. 이제 하나씩 다듬어 볼까요?');
  }

  const review: DesignReview = {
    id: uid('rev_'),
    reviewer: 'ai',
    status: canRunSimulation ? 'ready' : 'needs_revision',
    scores,
    total,
    issues,
    strengths,
    nextAction: canRunSimulation
      ? '시뮬레이션 승인 기준을 통과했어요. 실험을 실행하고 데이터를 확인해 보세요.'
      : criticalCount > 0
        ? `${firstStep}단계의 문제를 먼저 고쳐 보세요. 고친 뒤 다시 검토를 받을 수 있어요.`
        : '80점까지 조금만 더! 질문과 절차를 조금 더 구체적으로 써 보세요.',
    promptVersion: 'lumi-rules-v1',
    createdAt: nowIso(),
  };

  const safetyFlags = [
    ...risks,
    ...(unchecked > 0 ? ['안전 수칙 미확인'] : []),
  ];

  return { review, safetyFlags };
}

export function rubricLabel(key: RubricKey): string {
  const map: Record<RubricKey, string> = {
    question: '질문',
    hypothesis: '가설',
    variables: '변인',
    procedure: '절차',
    dataPlan: '데이터 계획',
    safety: '안전',
  };
  return map[key];
}

export function stepForRubric(key: RubricKey): number {
  const found = STEPS.find((step) => step.key === key);
  return found?.n ?? 1;
}

export function scoreToRank(score: number):
  | '신입 연구원'
  | '연구원'
  | '선임 연구원'
  | '수석 연구원' {
  if (score >= 90) return '수석 연구원';
  if (score >= 75) return '선임 연구원';
  if (score >= 60) return '연구원';
  return '신입 연구원';
}

export function roundedAverage(values: number[], decimals = 2): number {
  if (!values.length) return 0;
  return round(values.reduce((sum, item) => sum + item, 0) / values.length, decimals);
}
