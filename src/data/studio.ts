import type {
  Classroom,
  Difficulty,
  ExperimentTemplate,
  GradeBand,
  RubricKey,
  SafetyItem,
  SimulationKind,
} from '../types';

const CREATED = '2026-12-01T00:00:00.000Z';

export const CLASSROOMS: Classroom[] = [
  { id: 'LUMI-5-2', name: '5학년 2반', grade: '5', teacherLabel: '담임 선생님' },
  { id: 'LUMI-6-1', name: '6학년 1반', grade: '6', teacherLabel: '담임 선생님' },
  { id: 'LUMI-4-3', name: '4학년 3반', grade: '4', teacherLabel: '담임 선생님' },
];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  rookie: '신입 연구원',
  researcher: '연구원',
  senior: '선임 연구원',
};

export const DIFFICULTY_DESCRIPTION: Record<Difficulty, string> = {
  rookie: '변인 카드 3장으로 시작해요',
  researcher: '변인과 데이터 계획까지 설계해요',
  senior: '오차와 추가 실험까지 생각해요',
};

const HELICOPTER_SAFETY: SafetyItem[] = [
  { id: 's1', text: '가위는 책상에서 교사와 함께 사용하고, 날을 손에서 떼어 놓아요.' },
  { id: 's2', text: '의자나 책상 위에 올라가지 않고, 바닥에 서서 팔을 뻗어 떨어뜨려요.' },
  { id: 's3', text: '떨어지는 헬리콥터가 얼굴에 닿지 않도록 한 걸음 물러서요.' },
];

const PENDULUM_SAFETY: SafetyItem[] = [
  { id: 's1', text: '추가 흔들리는 범위 안에 아무도 서 있지 않게 해요.' },
  { id: 's2', text: '지지대를 책상에 단단히 고정하고, 흔들어도 넘어지지 않는지 확인해요.' },
  { id: 's3', text: '의자 위에 올라가지 않고, 앉거나 서서 실 길이를 조절해요.' },
];

export const BUILTIN_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'paper-helicopter',
    classroomId: 'public',
    teacherId: 'system',
    title: '종이 헬리콥터의 낙하 시간',
    subject: 'science',
    gradeBand: '5',
    difficulty: 'researcher',
    summary: '날개 길이를 바꾸면 떨어지는 시간은 어떻게 달라질까요?',
    durationMinutes: 40,
    questionExample: '종이 헬리콥터의 날개 길이가 길어지면 낙하 시간은 어떻게 달라질까?',
    simulation: {
      kind: 'paper_helicopter',
      independent: {
        name: '날개 길이',
        values: [4, 6, 8],
        unit: 'cm',
        sliderLabel: '한쪽 날개 길이',
      },
      dependent: { name: '낙하 시간', unit: '초', trials: 3, decimals: 2 },
      controlled: [
        { name: '떨어뜨리는 높이', value: '2m' },
        { name: '종이 종류', value: '같은 A4' },
        { name: '클립 무게', value: '같은 클립' },
      ],
    },
    safety: HELICOPTER_SAFETY,
    variablesGuide: {
      independentHint: '내가 일부러 바꾸는 것. 날개 한쪽 길이를 4·6·8cm로 바꿔요.',
      dependentHint: '내가 재는 것. 바닥에 닿을 때까지 걸린 시간을 초 단위로 재요.',
      controlledHints: ['떨어뜨리는 높이', '종이 종류', '클립 무게', '방 안의 바람'],
    },
    materials: ['A4 종이', '가위', '자', '클립', '스톱워치', '연필'],
    procedureHints: [
      '같은 종이로 날개 길이만 다르게 헬리콥터 3개를 만든다.',
      '2m 높이를 벽에 테이프로 표시한다.',
      '손을 놓는 순간부터 바닥에 닿을 때까지의 시간을 스톱워치로 잰다.',
      '조건마다 3번 반복하고 평균을 낸다.',
    ],
    scienceNote:
      '날개가 길수록 공기가 밀어내는 면이 넓어져 공기 저항이 커져요. 그래서 더 천천히 떨어져요.',
    status: 'published',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  {
    id: 'pendulum',
    classroomId: 'public',
    teacherId: 'system',
    title: '진자의 실 길이와 주기',
    subject: 'science',
    gradeBand: '6',
    difficulty: 'senior',
    summary: '실 길이가 달라지면 진자가 한 번 왕복하는 시간도 달라질까요?',
    durationMinutes: 40,
    questionExample: '진자의 실 길이가 길어지면 10회 왕복 시간은 어떻게 달라질까?',
    simulation: {
      kind: 'pendulum',
      independent: {
        name: '실 길이',
        values: [20, 40, 60],
        unit: 'cm',
        sliderLabel: '매다는 실 길이',
      },
      dependent: { name: '10회 왕복 시간', unit: '초', trials: 3, decimals: 2 },
      controlled: [
        { name: '추의 무게', value: '같은 추 50g' },
        { name: '처음 각도', value: '15°' },
        { name: '지지대', value: '같은 지지대' },
      ],
    },
    safety: PENDULUM_SAFETY,
    variablesGuide: {
      independentHint: '실 길이를 20·40·60cm로 바꿔요. 추의 무게는 그대로!',
      dependentHint: '10번 왕복하는 데 걸린 시간을 초 단위로 재요.',
      controlledHints: ['추의 무게', '처음 각도', '지지대', '놓는 사람'],
    },
    materials: ['실', '추', '자', '스톱워치', '지지대', '테이프'],
    procedureHints: [
      '같은 추를 사용해 실 길이만 20·40·60cm로 바꾼다.',
      '처음 각도를 15°로 같게 잡고 가만히 놓는다.',
      '10번 왕복하는 데 걸린 시간을 스톱워치로 잰다.',
      '조건마다 3번 반복하고 평균을 낸다.',
    ],
    scienceNote:
      '실이 길수록 추가 움직이는 원호가 길어져 한 번 왕복하는 데 더 오래 걸려요. 추의 무게는 주기에 거의 영향을 주지 않아요.',
    status: 'published',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  {
    id: 'friction-car',
    classroomId: 'public',
    teacherId: 'system',
    title: '마찰 자동차의 이동 거리',
    subject: 'science',
    gradeBand: '4',
    difficulty: 'rookie',
    summary: '표면이 달라지면 자동차가 멈출 때까지 얼마나 갈까요?',
    durationMinutes: 40,
    questionExample: '자동차가 달리는 표면이 달라지면 이동 거리는 어떻게 달라질까?',
    simulation: {
      kind: 'friction_car',
      independent: {
        name: '표면 종류',
        values: [1, 2, 3],
        unit: '',
        sliderLabel: '달리는 표면',
        labels: { '1': '거친 판', '2': '골판지', '3': '매끄러운 판' },
      },
      dependent: { name: '이동 거리', unit: 'cm', trials: 3, decimals: 1 },
      controlled: [
        { name: '경사로 높이', value: '15cm' },
        { name: '자동차 무게', value: '같은 자동차' },
        { name: '출발 위치', value: '같은 출발선' },
      ],
    },
    safety: [
      { id: 's1', text: '경사로는 15cm로 낮게 만들고 바닥에 단단히 고정해요.' },
      { id: 's2', text: '책상 끝에서 떨어진 바닥에서 실험하고, 자동차를 사람에게 날리지 않아요.' },
      { id: 's3', text: '의자에 올라가지 않고 서서 자동차를 놓아요.' },
    ],
    variablesGuide: {
      independentHint: '표면을 3종류로 바꿔요. 숫자 대신 표면 이름으로 보여요.',
      dependentHint: '자동차가 멈출 때까지 이동한 거리를 자로 재요.',
      controlledHints: ['경사로 높이', '자동차 무게', '출발 위치', '바닥 재질'],
    },
    materials: ['장난감 자동차', '나무판', '거친 천', '골판지', '매끄러운 판', '자', '테이프'],
    procedureHints: [
      '같은 경사로 높이 15cm를 만든다.',
      '바닥에 거친 천, 골판지, 매끄러운 판을 차례로 깐다.',
      '같은 출발선에서 자동차를 놓고 멈출 때까지의 거리를 잰다.',
      '표면마다 3번 반복해 평균을 낸다.',
    ],
    scienceNote:
      '표면이 매끄러울수록 마찰이 작아 자동차가 더 멀리 가요. 거친 표면은 자동차의 움직임을 더 많이 막아요.',
    status: 'published',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  {
    id: 'solubility',
    classroomId: 'public',
    teacherId: 'system',
    title: '물의 온도와 설탕 용해량',
    subject: 'science',
    gradeBand: '5',
    difficulty: 'researcher',
    summary: '물이 따뜻할수록 설탕이 더 많이 녹을까요?',
    durationMinutes: 40,
    questionExample: '물의 온도가 높아지면 설탕이 녹는 양은 어떻게 달라질까?',
    simulation: {
      kind: 'solubility',
      independent: {
        name: '물의 온도',
        values: [20, 40, 60],
        unit: '℃',
        sliderLabel: '물의 온도',
      },
      dependent: { name: '녹는 설탕의 양', unit: 'g', trials: 3, decimals: 1 },
      controlled: [
        { name: '물의 양', value: '100mL' },
        { name: '설탕 종류', value: '같은 설탕' },
        { name: '젓는 횟수', value: '10회' },
      ],
    },
    safety: [
      { id: 's1', text: '따뜻한 물은 교사가 준비하고, 60℃를 넘기지 않아요.' },
      { id: 's2', text: '물을 마시거나 맛보지 않고, 실험 후 손을 씻어요.' },
      { id: 's3', text: '금이 간 유리컵은 사용하지 않고 교사에게 알려요.' },
    ],
    variablesGuide: {
      independentHint: '물의 온도를 20·40·60℃로 바꿔요. 따뜻한 물은 교사가 준비해요.',
      dependentHint: '물에 녹은 설탕의 양을 g 단위로 재요.',
      controlledHints: ['물의 양', '설탕 종류', '젓는 횟수', '컵의 크기'],
    },
    materials: ['설탕', '따뜻한 물', '비커 3개', '온도계', '저울', '숟가락'],
    procedureHints: [
      '같은 양의 물 100mL를 세 컵에 준비한다.',
      '물의 온도를 20℃, 40℃, 60℃로 맞춘다.',
      '설탕을 조금씩 넣고 10번씩 저으면서 더 이상 녹지 않을 때까지의 양을 잰다.',
      '온도마다 3번 반복해 평균을 낸다.',
    ],
    scienceNote:
      '물의 온도가 높을수록 물 입자가 더 활발하게 움직여 설탕이 더 많이 녹아요.',
    status: 'published',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  {
    id: 'plant-growth',
    classroomId: 'public',
    teacherId: 'system',
    title: '빛의 색과 식물 성장',
    subject: 'science',
    gradeBand: '5',
    difficulty: 'researcher',
    summary: '빛의 색이 다르면 14일 뒤 식물 키도 달라질까요?',
    durationMinutes: 40,
    questionExample: '식물에 비추는 빛의 색이 달라지면 14일 후 키는 어떻게 달라질까?',
    simulation: {
      kind: 'plant_growth',
      independent: {
        name: '빛의 색',
        values: [1, 2, 3],
        unit: '',
        sliderLabel: '비추는 빛',
        labels: { '1': '빨간 빛', '2': '파란 빛', '3': '흰 빛' },
      },
      dependent: { name: '14일 후 키', unit: 'cm', trials: 3, decimals: 1 },
      controlled: [
        { name: '씨앗', value: '같은 콩 씨앗' },
        { name: '흙과 화분', value: '같은 흙' },
        { name: '물의 양', value: '매일 30mL' },
      ],
    },
    safety: [
      { id: 's1', text: '흙을 만진 뒤에는 비누로 손을 씻어요.' },
      { id: 's2', text: '식물을 먹거나 입에 대지 않아요.' },
      { id: 's3', text: '곰팡이나 벌레가 생기면 교사에게 알려요.' },
    ],
    variablesGuide: {
      independentHint: '빛의 색을 빨강·파랑·흰색으로 바꿔요.',
      dependentHint: '14일 뒤 식물의 키를 자로 재요.',
      controlledHints: ['씨앗', '흙과 화분', '물의 양', '실내 온도'],
    },
    materials: ['콩 씨앗', '작은 화분 3개', '같은 흙', '물', '색 셀로판지', '자'],
    procedureHints: [
      '같은 콩 씨앗을 같은 흙에 심는다.',
      '화분마다 빨간 빛, 파란 빛, 흰 빛을 비춘다.',
      '매일 같은 양의 물을 주고 14일 동안 관찰한다.',
      '14일 뒤 식물의 키를 자로 재고 평균을 낸다.',
    ],
    scienceNote:
      '식물은 빛을 이용해 양분을 만들어요. 흰 빛은 여러 색을 함께 가지고 있어 식물이 빛을 더 많이 흡수할 수 있어요.',
    status: 'published',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  {
    id: 'bulb-brightness',
    classroomId: 'public',
    teacherId: 'system',
    title: '건전지 수와 전구 밝기',
    subject: 'science',
    gradeBand: '6',
    difficulty: 'senior',
    summary: '건전지를 많이 연결하면 전구에 흐르는 전류도 커질까요?',
    durationMinutes: 40,
    questionExample: '전구에 연결하는 건전지 수가 늘어나면 전류는 어떻게 달라질까?',
    simulation: {
      kind: 'bulb_brightness',
      independent: {
        name: '건전지 수',
        values: [1, 2, 3],
        unit: '개',
        sliderLabel: '연결한 건전지 수',
      },
      dependent: { name: '전류', unit: 'mA', trials: 3, decimals: 1 },
      controlled: [
        { name: '전구', value: '같은 전구' },
        { name: '전선', value: '같은 전선' },
        { name: '건전지 종류', value: '같은 건전지' },
      ],
    },
    safety: [
      { id: 's1', text: '1.5V 건전지만 사용하고 콘센트 전기는 사용하지 않아요.' },
      { id: 's2', text: '전선 피복을 벗기거나 건전지를 입에 대지 않아요.' },
      { id: 's3', text: '전구가 뜨거워질 수 있으니 연결을 끄고 만져요.' },
    ],
    variablesGuide: {
      independentHint: '건전지를 1개·2개·3개로 연결해요.',
      dependentHint: '전구에 흐르는 전류를 mA 단위로 재요.',
      controlledHints: ['전구', '전선', '건전지 종류', '연결 순서'],
    },
    materials: ['건전지', '건전지 홀더', '전구', '전선', '전류계', '테이프'],
    procedureHints: [
      '같은 전구와 전선으로 회로를 만든다.',
      '건전지를 1개, 2개, 3개로 연결한다.',
      '각 조건에서 전류계의 값을 읽는다.',
      '조건마다 3번 반복해 평균을 낸다.',
    ],
    scienceNote:
      '건전지를 직렬로 많이 연결할수록 전압이 커져 전구에 더 많은 전류가 흘러요.',
    status: 'published',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  {
    id: 'paper-bridge',
    classroomId: 'public',
    teacherId: 'system',
    title: '종이 다리의 접는 방법',
    subject: 'science',
    gradeBand: '6',
    difficulty: 'senior',
    summary: '접는 방법을 바꾸면 종이 다리가 견디는 무게가 달라질까요?',
    durationMinutes: 40,
    questionExample: '종이 다리의 접는 방법이 달라지면 견디는 무게는 어떻게 달라질까?',
    simulation: {
      kind: 'paper_bridge',
      independent: {
        name: '접는 방법',
        values: [1, 2, 3],
        unit: '',
        sliderLabel: '다리 접는 방법',
        labels: { '1': '계단 접기', '2': '롤 접기', '3': '주름 접기' },
      },
      dependent: { name: '견디는 무게', unit: 'g', trials: 3, decimals: 1 },
      controlled: [
        { name: '종이', value: '같은 A4' },
        { name: '다리 길이', value: '20cm' },
        { name: '받침대 거리', value: '15cm' },
      ],
    },
    safety: [
      { id: 's1', text: '무게는 동전이나 작은 책처럼 가벼운 물건으로 조금씩 올려요.' },
      { id: 's2', text: '다리 위에 올라가거나 무거운 물건을 갑자기 올리지 않아요.' },
      { id: 's3', text: '실험하는 사람의 발이 책상 아래에 있지 않게 해요.' },
    ],
    variablesGuide: {
      independentHint: '종이를 계단·롤·주름 모양으로 접어요.',
      dependentHint: '다리가 견디는 무게를 g 단위로 재요.',
      controlledHints: ['종이', '다리 길이', '받침대 거리', '무게추'],
    },
    materials: ['A4 종이', '책 2권', '동전', '자', '테이프'],
    procedureHints: [
      '같은 A4 종이를 계단, 롤, 주름 모양으로 접는다.',
      '책 두 권을 15cm 간격으로 놓고 종이 다리를 올린다.',
      '동전을 하나씩 올려 다리가 무너질 때까지의 무게를 잰다.',
      '접는 방법마다 3번 반복해 평균을 낸다.',
    ],
    scienceNote:
      '접는 방법이 많을수록 하중이 여러 방향으로 퍼져 종이가 더 무거운 것을 견뎌요.',
    status: 'published',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
];

export interface StepMeta {
  n: number;
  key: RubricKey;
  short: string;
  title: string;
  prompt: string;
  helper: string;
  nextLabel: string;
}

export const STEPS: StepMeta[] = [
  {
    n: 1,
    key: 'question',
    short: '질문',
    title: '질문 만들기',
    prompt: '무엇을 알아보고 싶나요?',
    helper: '두 가지를 비교해서 잴 수 있는 질문이 좋아요. “하면”과 “어떻게 달라질까”를 넣어 보세요.',
    nextLabel: '가설 쓰기',
  },
  {
    n: 2,
    key: 'hypothesis',
    short: '가설',
    title: '가설 세우기',
    prompt: '어떻게 될 것 같나요?',
    helper: '“만약 ~라면, ~일 것이다. 왜냐하면 ~” 세 부분을 모두 채워요. 이유는 루미가 대신 써 주지 않아요.',
    nextLabel: '변인 정하기',
  },
  {
    n: 3,
    key: 'variables',
    short: '변인',
    title: '변인 정하기',
    prompt: '무엇을 바꾸고, 재고, 유지하나요?',
    helper: '한 번에 바꾸는 것은 하나! 나머지는 똑같이 유지해야 결과를 믿을 수 있어요.',
    nextLabel: '절차 쓰기',
  },
  {
    n: 4,
    key: 'procedure',
    short: '절차',
    title: '절차 쓰기',
    prompt: '어떻게 실험하나요?',
    helper: '다른 반 친구가 읽고 그대로 따라 할 수 있을 만큼 자세히 써요. 재료와 순서, 재는 방법을 넣어요.',
    nextLabel: '데이터 계획',
  },
  {
    n: 5,
    key: 'dataPlan',
    short: '데이터',
    title: '데이터 계획',
    prompt: '무엇을 어떻게 기록하나요?',
    helper: '단위를 정하고, 같은 조건을 3번 이상 반복해요. 한 번만 재면 우연인지 알 수 없어요.',
    nextLabel: '안전 점검',
  },
  {
    n: 6,
    key: 'safety',
    short: '안전',
    title: '안전 점검',
    prompt: '위험한 점은 없나요?',
    helper: '모든 안전 수칙을 확인해야 실험을 시작할 수 있어요. 실제 실험은 선생님이 마지막으로 확인해요.',
    nextLabel: '검토 받기',
  },
];

export const RUBRIC: { key: RubricKey; label: string; max: number; description: string }[] = [
  { key: 'question', label: '질문', max: 15, description: '측정 가능한 비교인가요?' },
  { key: 'hypothesis', label: '가설', max: 20, description: '방향과 과학적 이유가 있나요?' },
  { key: 'variables', label: '변인', max: 25, description: '독립 1개, 종속 1개, 통제 2개 이상인가요?' },
  { key: 'procedure', label: '절차', max: 20, description: '다른 친구가 따라 할 수 있나요?' },
  { key: 'dataPlan', label: '데이터 계획', max: 10, description: '단위와 반복이 있나요?' },
  { key: 'safety', label: '안전', max: 10, description: '위험 요소를 모두 확인했나요?' },
];

export interface StepGuide {
  placeholder: string;
  example: string;
  hints: string[];
}

export const STEP_GUIDES: Record<string, Record<number, StepGuide>> = {
  'paper-helicopter': {
    1: {
      placeholder: '예: 종이 헬리콥터의 날개 길이가 길어지면 낙하 시간은 어떻게 달라질까?',
      example: '종이 헬리콥터의 날개 길이가 길어지면 낙하 시간은 어떻게 달라질까?',
      hints: [
        '“무엇을” 바꾸고 “무엇을” 잴지 질문 안에 넣어 보세요.',
        '좋은 질문은 숫자로 잴 수 있는 비교를 담고 있어요.',
        '“오래 날 수 있을까?”는 재는 방법이 없어요. 시간을 잴 수 있게 바꿔 보세요.',
      ],
    },
    2: {
      placeholder: '이유에는 공기, 무게, 힘 같은 과학 개념을 넣어 보세요.',
      example:
        '만약 종이 헬리콥터의 날개 길이를 길게 하면, 낙하 시간은 길어질 것이다. 왜냐하면 날개가 길수록 공기 저항을 더 많이 받기 때문이다.',
      hints: [
        '날개가 길어지면 공기와 닿는 면은 어떻게 될까요?',
        '“왜냐하면” 뒤에는 내가 아는 과학 개념을 써요.',
        '방향을 먼저 정하고, 그 방향이 왜 나올지 생각해 보세요.',
      ],
    },
    3: {
      placeholder: '바꾸는 것 하나, 재는 것 하나, 똑같이 유지할 것 두 개 이상!',
      example: '독립: 날개 길이 4·6·8cm / 종속: 낙하 시간(초) / 통제: 높이 2m, 같은 종이, 같은 클립',
      hints: [
        '두 가지를 동시에 바꾸면 무엇 때문에 결과가 달라졌는지 알 수 없어요.',
        '떨어뜨리는 높이가 다르면 낙하 시간도 달라질 수 있어요. 통제변인 카드에 넣었나요?',
        '종속변인에는 반드시 잴 수 있는 단위가 있어야 해요.',
      ],
    },
    4: {
      placeholder: '재료를 먼저 적고, 순서대로 한 문장씩 써 보세요.',
      example:
        '1. 같은 종이로 날개 길이 4·6·8cm 헬리콥터를 만든다. 2. 2m 표시에서 떨어뜨린다. 3. 바닥에 닿을 때까지 시간을 잰다. 4. 3번 반복한다.',
      hints: [
        '2m 높이를 어떻게 확인할지도 절차에 써야 해요.',
        '“떨어뜨려 본다” 대신 언제부터 언제까지 시간을 재는지 써 보세요.',
        '조건마다 몇 번 반복하는지 절차에 넣었나요?',
      ],
    },
    5: {
      placeholder: '단위, 반복 횟수, 표의 열을 확인하세요.',
      example: '낙하 시간을 초 단위로, 조건마다 3번 반복하고 평균을 낸다.',
      hints: [
        '한 번만 재면 우연일 수 있어요. 3번 이상 반복해 볼까요?',
        '평균을 내려면 표에 시도별 값을 기록해야 해요.',
        '단위가 없으면 “1.2”가 1.2초인지 1.2cm인지 알 수 없어요.',
      ],
    },
    6: {
      placeholder: '가위, 높은 곳, 떨어지는 물체에서 조심할 점을 적어 보세요.',
      example: '가위는 책상에서 교사와 함께 사용한다. 의자 위에 올라가지 않는다.',
      hints: [
        '가위를 쓸 때 손은 어디에 있어야 할까요?',
        '2m 높이에서 떨어뜨릴 때 얼굴을 어디에 두어야 할까요?',
        '안전 수칙을 하나라도 확인하지 않으면 실험을 시작할 수 없어요.',
      ],
    },
  },
  pendulum: {
    1: {
      placeholder: '예: 진자의 실 길이가 길어지면 10회 왕복 시간은 어떻게 달라질까?',
      example: '진자의 실 길이가 길어지면 10회 왕복 시간은 어떻게 달라질까?',
      hints: [
        '바꾸는 것(실 길이)과 재는 것(왕복 시간)을 질문에 넣어 보세요.',
        '“빨리 흔들릴까?”보다 “시간이 어떻게 달라질까?”가 재기 쉬워요.',
        '왕복 횟수를 정하면 측정이 더 정확해져요. 10회로 정해 볼까요?',
      ],
    },
    2: {
      placeholder: '실이 길어지면 왜 더 오래 걸릴지 생각해 보세요.',
      example:
        '만약 진자의 실 길이를 길게 하면, 10회 왕복 시간은 길어질 것이다. 왜냐하면 실이 길수록 추가 움직이는 거리가 길어지기 때문이다.',
      hints: [
        '실이 길면 추가 지나가는 거리는 어떻게 될까요?',
        '추의 무게가 달라져도 주기는 거의 그대로예요. 내 가설은 어떤가요?',
        '“왜냐하면” 뒤에 ‘거리’나 ‘중력’을 넣어 설명해 보세요.',
      ],
    },
    3: {
      placeholder: '실 길이만 바꾸고, 추의 무게와 처음 각도는 그대로!',
      example: '독립: 실 길이 20·40·60cm / 종속: 10회 왕복 시간(초) / 통제: 추 무게, 각도 15°, 같은 지지대',
      hints: [
        '추의 무게를 바꾸면 실 길이의 효과와 섞여 버려요.',
        '처음 놓는 각도가 다르면 진자의 움직임도 달라져요.',
        '지지대가 흔들리면 측정값이 흔들려요. 통제변인으로 넣어 보세요.',
      ],
    },
    4: {
      placeholder: '실 길이를 어떻게 재고, 몇 번 왕복하는지 순서대로 쓰세요.',
      example:
        '1. 실 길이를 20cm로 맞춘다. 2. 추를 15°로 잡고 가만히 놓는다. 3. 10회 왕복 시간을 잰다. 4. 3번 반복한다.',
      hints: [
        '실 길이는 어디부터 어디까지 잴까요? 매다는 점부터 추의 중심까지예요.',
        '10회를 셀 때 시작과 끝을 정해야 해요.',
        '눈으로 세면 놓칠 수 있어요. 어떻게 기록할지도 절차에 써 보세요.',
      ],
    },
    5: {
      placeholder: '10회 왕복 시간을 초 단위로, 3번 반복해 평균을 내요.',
      example: '10회 왕복 시간을 초 단위로 재고, 조건마다 3번 반복해 평균을 낸다.',
      hints: [
        '스톱워치를 언제 시작하고 언제 멈출지 정했나요?',
        '반복 횟수가 3회 이상인가요?',
        '표의 열에 조건, 1차, 2차, 3차, 평균이 모두 있나요?',
      ],
    },
    6: {
      placeholder: '흔들리는 추, 지지대, 실 길이를 조절할 때의 안전을 적어 보세요.',
      example: '추가 흔들리는 범위에 아무도 서 있지 않게 한다. 지지대를 단단히 고정한다.',
      hints: [
        '흔들리는 추 옆에 친구가 서 있으면 어떻게 될까요?',
        '지지대가 넘어지지 않게 하려면 어떻게 해야 할까요?',
        '실 길이를 조절할 때 의자 위에 올라가면 안 돼요.',
      ],
    },
  },
};

Object.assign(STEP_GUIDES, {
  'friction-car': {
    1: {
      placeholder: '예: 자동차가 달리는 표면이 달라지면 이동 거리는 어떻게 달라질까?',
      example: '자동차가 달리는 표면이 달라지면 이동 거리는 어떻게 달라질까?',
      hints: [
        '바꾸는 것(표면)과 재는 것(이동 거리)을 질문에 넣어 보세요.',
        '“잘 갈까?”보다 “얼마나 멀리 갈까?”가 재기 쉬워요.',
        '같은 자동차로 표면만 바꿔야 공정한 비교가 돼요.',
      ],
    },
    2: {
      placeholder: '표면이 매끄러우면 자동차가 어떻게 될지 생각해 보세요.',
      example:
        '만약 자동차가 달리는 표면을 매끄럽게 하면, 이동 거리는 길어질 것이다. 왜냐하면 표면이 매끄러울수록 마찰이 작아지기 때문이다.',
      hints: [
        '거친 표면과 매끄러운 표면에서 자동차의 움직임은 어떻게 다를까요?',
        '“마찰”이라는 과학 개념을 이유에 넣어 보세요.',
        '이동 거리가 늘어날지 줄어들지 방향을 골라요.',
      ],
    },
    3: {
      placeholder: '표면만 바꾸고 경사로 높이와 자동차는 그대로!',
      example: '독립: 표면 종류 / 종속: 이동 거리(cm) / 통제: 경사로 15cm, 같은 자동차, 같은 출발선',
      hints: [
        '경사로 높이가 다르면 자동차의 속도도 달라져요.',
        '자동차 무게가 다르면 마찰의 영향이 섞여요.',
        '표면 이름을 학생용 카드로 확인해 보세요.',
      ],
    },
    4: {
      placeholder: '경사로를 만들고 표면을 바꾸는 순서를 써 보세요.',
      example:
        '1. 같은 경사로 15cm를 만든다. 2. 세 가지 표면을 차례로 깐다. 3. 같은 출발선에서 놓고 멈출 때까지 거리를 잰다. 4. 3번 반복한다.',
      hints: [
        '자동차를 어디에서 놓을지 정했나요?',
        '이동 거리를 어디부터 어디까지 잴지 정했나요?',
        '표면을 바꿀 때 경사로는 그대로 두어야 해요.',
      ],
    },
    5: {
      placeholder: '이동 거리를 cm 단위로, 표면마다 3번 반복해요.',
      example: '이동 거리를 cm로 재고, 표면마다 3번 반복해 평균을 낸다.',
      hints: [
        '자동차가 멈춘 위치를 어떻게 표시할까요?',
        '한 번만 재면 표면의 차이인지 우연인지 알 수 없어요.',
        '표의 열에 조건, 1차, 2차, 3차, 평균이 있나요?',
      ],
    },
    6: {
      placeholder: '자동차, 경사로, 바닥에서 조심할 점을 적어 보세요.',
      example: '경사로를 바닥에 단단히 고정하고, 자동차를 사람에게 날리지 않는다.',
      hints: [
        '경사로가 넘어지지 않게 하려면 어떻게 해야 할까요?',
        '자동차가 책상 아래로 떨어지면 어떻게 될까요?',
        '의자에 올라가지 않고 서서 실험해요.',
      ],
    },
  },
  solubility: {
    1: {
      placeholder: '예: 물의 온도가 높아지면 설탕이 녹는 양은 어떻게 달라질까?',
      example: '물의 온도가 높아지면 설탕이 녹는 양은 어떻게 달라질까?',
      hints: [
        '물의 온도와 녹는 양을 질문에 넣어 보세요.',
        '“더 잘 녹을까?” 대신 “녹는 양이 어떻게 달라질까?”로 바꿔 보세요.',
        '온도는 숫자와 ℃ 단위로 잴 수 있어요.',
      ],
    },
    2: {
      placeholder: '따뜻한 물에서 설탕 입자가 어떻게 움직일지 생각해 보세요.',
      example:
        '만약 물의 온도를 높이면, 녹는 설탕의 양은 많아질 것이다. 왜냐하면 물 입자가 더 활발하게 움직여 설탕을 더 많이 둘러싸기 때문이다.',
      hints: [
        '물 입자의 움직임과 온도의 관계를 생각해 보세요.',
        '녹는 양이 늘어날지 줄어들지 방향을 써요.',
        '“녹는다”와 “녹는 양”을 구분해요.',
      ],
    },
    3: {
      placeholder: '온도만 바꾸고 물의 양과 설탕은 그대로!',
      example: '독립: 물의 온도 20·40·60℃ / 종속: 녹는 설탕의 양(g) / 통제: 물 100mL, 같은 설탕, 10회 젓기',
      hints: [
        '물의 양이 다르면 공정한 비교가 아니에요.',
        '젓는 횟수가 다르면 녹는 양도 달라질 수 있어요.',
        '종속변인에는 g 단위가 필요해요.',
      ],
    },
    4: {
      placeholder: '물의 온도를 맞추고 설탕을 넣는 순서를 써 보세요.',
      example:
        '1. 같은 양의 물 100mL를 준비한다. 2. 온도를 20·40·60℃로 맞춘다. 3. 설탕을 조금씩 넣고 10번씩 젓는다. 4. 더 이상 녹지 않을 때까지의 양을 잰다.',
      hints: [
        '따뜻한 물은 누가 준비할까요?',
        '설탕을 한 번에 다 넣으면 녹는 양을 어떻게 알 수 있을까요?',
        '저울로 언제 잴지 순서에 넣어 보세요.',
      ],
    },
    5: {
      placeholder: '녹는 설탕의 양을 g 단위로, 온도마다 3번 반복해요.',
      example: '녹는 설탕의 양을 g로 재고, 온도마다 3번 반복해 평균을 낸다.',
      hints: [
        '설탕을 더 이상 넣을 수 없을 때의 양을 재요.',
        '물의 양을 매번 똑같이 맞춰요.',
        '표의 열과 단위를 확인해요.',
      ],
    },
    6: {
      placeholder: '따뜻한 물과 유리컵에서 조심할 점을 적어 보세요.',
      example: '따뜻한 물은 교사가 준비하고, 물을 마시거나 맛보지 않는다.',
      hints: [
        '60℃의 물은 어디까지 안전할까요?',
        '금이 간 유리컵을 쓰면 어떻게 될까요?',
        '실험 후 손을 씻어야 하는 이유는 무엇일까요?',
      ],
    },
  },
  'plant-growth': {
    1: {
      placeholder: '예: 빛의 색이 달라지면 14일 후 식물 키는 어떻게 달라질까?',
      example: '빛의 색이 달라지면 14일 후 식물 키는 어떻게 달라질까?',
      hints: [
        '빛의 색과 식물 키를 질문에 넣어 보세요.',
        '“잘 자랄까?”보다 “키가 어떻게 달라질까?”가 측정하기 쉬워요.',
        '14일이라는 관찰 기간을 질문에 넣어도 좋아요.',
      ],
    },
    2: {
      placeholder: '빛의 색에 따라 식물이 어떻게 자랄지 생각해 보세요.',
      example:
        '만약 식물에 비추는 빛을 흰 빛으로 바꾸면, 14일 후 키가 더 클 것이다. 왜냐하면 흰 빛은 여러 색을 함께 가지고 있어 식물이 빛을 더 많이 흡수하기 때문이다.',
      hints: [
        '식물이 빛을 이용해 무엇을 만드는지 생각해 보세요.',
        '빨간 빛과 파란 빛, 흰 빛의 차이는 무엇일까요?',
        '키가 클지 작을지 방향을 정해요.',
      ],
    },
    3: {
      placeholder: '빛의 색만 바꾸고 씨앗, 흙, 물은 그대로!',
      example: '독립: 빛의 색 / 종속: 14일 후 키(cm) / 통제: 같은 씨앗, 같은 흙, 같은 물의 양',
      hints: [
        '씨앗의 종류가 다르면 키를 비교할 수 없어요.',
        '물의 양이 다르면 빛의 효과와 섞여요.',
        '화분의 위치와 온도도 통제해 보세요.',
      ],
    },
    4: {
      placeholder: '화분을 준비하고 빛을 비추는 순서를 써 보세요.',
      example:
        '1. 같은 콩 씨앗을 같은 흙에 심는다. 2. 화분마다 다른 색 빛을 비춘다. 3. 매일 같은 양의 물을 준다. 4. 14일 뒤 키를 잰다.',
      hints: [
        '빛은 하루에 몇 시간 비출지 정했나요?',
        '물을 주는 시간과 양을 같게 해야 해요.',
        '14일 동안 어떻게 관찰 기록을 남길까요?',
      ],
    },
    5: {
      placeholder: '14일 후 키를 cm로 재고, 조건마다 3개체씩 관찰해요.',
      example: '14일 후 식물 키를 cm로 재고, 조건마다 3개체를 관찰해 평균을 낸다.',
      hints: [
        '자로 어디부터 어디까지 잴까요?',
        '한 개체만 재면 우연일 수 있어요.',
        '관찰 날짜와 키를 표에 기록해요.',
      ],
    },
    6: {
      placeholder: '흙, 물, 식물을 다룰 때의 안전을 적어 보세요.',
      example: '흙을 만진 뒤 손을 씻고, 식물을 먹거나 입에 대지 않는다.',
      hints: [
        '곰팡이가 생기면 어떻게 해야 할까요?',
        '식물에 비료를 줄 때는 누구와 함께 해야 할까요?',
        '실험 후 손 씻기를 잊지 않아요.',
      ],
    },
  },
  'bulb-brightness': {
    1: {
      placeholder: '예: 건전지 수가 늘어나면 전구에 흐르는 전류는 어떻게 달라질까?',
      example: '건전지 수가 늘어나면 전구에 흐르는 전류는 어떻게 달라질까?',
      hints: [
        '바꾸는 것(건전지 수)과 재는 것(전류)을 질문에 넣어요.',
        '“밝아질까?”보다 “전류가 어떻게 달라질까?”가 측정하기 쉬워요.',
        '전류는 전류계로 잴 수 있어요.',
      ],
    },
    2: {
      placeholder: '건전지가 많아질 때 전압과 전류가 어떻게 될지 생각해 보세요.',
      example:
        '만약 건전지를 3개로 늘리면, 전구에 흐르는 전류는 커질 것이다. 왜냐하면 건전지를 직렬로 연결하면 전압이 커지기 때문이다.',
      hints: [
        '건전지를 직렬로 연결하면 전압은 어떻게 될까요?',
        '전압과 전류의 관계를 이유에 넣어 보세요.',
        '전구가 밝아지는 것과 전류가 커지는 것을 구분해요.',
      ],
    },
    3: {
      placeholder: '건전지 수만 바꾸고 전구와 전선은 그대로!',
      example: '독립: 건전지 수 1·2·3개 / 종속: 전류(mA) / 통제: 같은 전구, 같은 전선, 같은 건전지',
      hints: [
        '전구가 다르면 전류가 달라질 수 있어요.',
        '건전지 종류가 섞이면 전압이 달라져요.',
        '전류계의 단위를 확인해요.',
      ],
    },
    4: {
      placeholder: '회로를 만들고 건전지를 바꾸는 순서를 써 보세요.',
      example:
        '1. 같은 전구와 전선으로 회로를 만든다. 2. 건전지를 1개, 2개, 3개로 연결한다. 3. 전류계의 값을 읽는다. 4. 3번 반복한다.',
      hints: [
        '전류계는 회로에 어떻게 연결할까요?',
        '건전지 방향을 맞춰야 할까요?',
        '전구가 뜨거워지면 잠시 쉬어요.',
      ],
    },
    5: {
      placeholder: '전류를 mA 단위로, 조건마다 3번 반복해요.',
      example: '전류를 mA로 재고, 건전지 수마다 3번 반복해 평균을 낸다.',
      hints: [
        '전류계의 눈금을 어느 단위로 읽을까요?',
        '전구가 뜨거워지면 값이 달라질 수 있어요.',
        '표의 열에 조건과 반복을 넣어요.',
      ],
    },
    6: {
      placeholder: '건전지와 전선, 전구에서 조심할 점을 적어 보세요.',
      example: '1.5V 건전지만 사용하고 콘센트 전기는 사용하지 않는다.',
      hints: [
        '콘센트 전기와 건전지 전기는 어떻게 다를까요?',
        '전선 피복을 벗기면 어떤 위험이 있을까요?',
        '전구가 뜨거울 때 만지면 어떻게 될까요?',
      ],
    },
  },
  'paper-bridge': {
    1: {
      placeholder: '예: 종이 다리의 접는 방법이 달라지면 견디는 무게는 어떻게 달라질까?',
      example: '종이 다리의 접는 방법이 달라지면 견디는 무게는 어떻게 달라질까?',
      hints: [
        '접는 방법과 견디는 무게를 질문에 넣어 보세요.',
        '“튼튼할까?”보다 “무게가 어떻게 달라질까?”가 측정하기 쉬워요.',
        '무게는 g 단위로 잴 수 있어요.',
      ],
    },
    2: {
      placeholder: '접는 모양이 하중을 어떻게 퍼뜨릴지 생각해 보세요.',
      example:
        '만약 종이 다리를 주름 모양으로 접으면, 견디는 무게가 커질 것이다. 왜냐하면 하중이 여러 방향으로 퍼지기 때문이다.',
      hints: [
        '평평한 종이와 접은 종이는 힘을 받는 방식이 어떻게 다를까요?',
        '“하중”이나 “힘의 분산”을 이유에 넣어 보세요.',
        '무게가 늘어날지 줄어들지 방향을 정해요.',
      ],
    },
    3: {
      placeholder: '접는 방법만 바꾸고 종이, 길이, 받침대는 그대로!',
      example: '독립: 접는 방법 / 종속: 견디는 무게(g) / 통제: 같은 A4, 다리 20cm, 받침대 15cm',
      hints: [
        '종이 길이가 다르면 공정한 비교가 아니에요.',
        '받침대 거리가 달라지면 무게를 견디는 정도도 달라져요.',
        '같은 무게추를 사용해요.',
      ],
    },
    4: {
      placeholder: '다리를 만들고 무게를 올리는 순서를 써 보세요.',
      example:
        '1. 같은 종이를 세 가지 방법으로 접는다. 2. 책 두 권을 15cm 간격으로 놓는다. 3. 동전을 하나씩 올려 무너질 때까지의 무게를 잰다. 4. 3번 반복한다.',
      hints: [
        '받침대 사이 거리를 어떻게 맞출까요?',
        '무게를 한 번에 올리면 정확히 잴 수 있을까요?',
        '다리가 무너질 때의 무게를 어떻게 기록할까요?',
      ],
    },
    5: {
      placeholder: '견디는 무게를 g 단위로, 조건마다 3번 반복해요.',
      example: '견디는 무게를 g로 재고, 접는 방법마다 3번 반복해 평균을 낸다.',
      hints: [
        '동전 하나의 무게를 미리 재 두면 편해요.',
        '무너지기 직전까지의 무게를 재요.',
        '표에 조건과 평균을 기록해요.',
      ],
    },
    6: {
      placeholder: '무게를 올릴 때와 다리 주변에서 조심할 점을 적어 보세요.',
      example: '무게를 조금씩 올리고, 다리 위에 올라가지 않는다.',
      hints: [
        '무거운 책을 갑자기 올리면 어떻게 될까요?',
        '다리 아래에 발이 있으면 어떻게 될까요?',
        '실험 후 종이와 동전을 정리해요.',
      ],
    },
  },
});

export const GENERAL_SAFETY: SafetyItem[] = [
  { id: 'g1', text: '화학 약품, 불, 전기 콘센트를 사용하지 않아요.' },
  { id: 'g2', text: '동물이나 사람을 대상으로 하는 실험을 하지 않아요.' },
  { id: 'g3', text: '음식을 먹거나 맛을 보는 실험을 하지 않아요.' },
];

export const RISK_RULES: { label: string; pattern: RegExp }[] = [
  { label: '불이나 성냥', pattern: /(성냥|라이터|촛불|불꽃|불을\s*(붙|피|사용|켜)|모닥불|알코올램프|가스레인지)/ },
  { label: '화학 약품', pattern: /(화학\s*약품|염산|황산|질산|수산화|표백제|세제를\s*섞)/ },
  { label: '전기 콘센트', pattern: /(콘센트|220\s*V|전선을\s*자르|합선)/ },
  { label: '날카로운 칼', pattern: /(커터칼|메스|칼로\s*(자르|긋)|톱으로)/ },
  { label: '동물·사람 대상', pattern: /(동물\s*실험|사람을\s*대상|인체\s*실험|주사|먹여\s*보)/ },
  { label: '음식 섭취', pattern: /(먹어\s*보|맛을\s*보|시식|음식을\s*태)/ },
  { label: '높은 곳', pattern: /(옥상|창밖|난간|높은\s*곳에\s*올라가|책상\s*위에\s*올라가)/ },
];

export const SIMULATION_KIND_LABEL: Record<SimulationKind, string> = {
  paper_helicopter: '종이 헬리콥터',
  pendulum: '진자',
  friction_car: '마찰 자동차',
  solubility: '용해도',
  plant_growth: '식물 성장',
  bulb_brightness: '전구 밝기',
  paper_bridge: '종이 다리',
};

export const GRADE_LABEL: Record<GradeBand, string> = {
  '4': '4학년',
  '5': '5학년',
  '6': '6학년',
};
