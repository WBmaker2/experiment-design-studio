import { Link } from 'react-router-dom';
import { PublicHeader } from '../components/ui/Shell';
import { AppFooter } from '../components/ui/Footer';
import { UpdateLogButton } from '../components/ui/UpdateLogButton';
import { buttonClass } from '../components/ui/Button';
import { Icon } from '../components/Icon';
import { Lumi } from '../components/Lumi';
import { ReviewBubble } from '../components/notebook/ReviewBubble';
import { PaperHelicopterArt } from '../components/lab/ExperimentStage';
import { usePageTitle } from '../components/usePageTitle';
import { average, round } from '../lib/utils';
import { hash32, simulateTrial } from '../lib/simulation';

const DEMO_VALUES = [4, 6, 8];
const DEMO_DATA = DEMO_VALUES.map((value) => {
  const trials = [0, 1, 2].map((trial) =>
    simulateTrial('paper_helicopter', value, hash32(`landing|${value}|${trial}`)),
  );
  return { value, average: round(average(trials), 2) };
});

const MINI_WIDTH = 190;
const MINI_HEIGHT = 84;
const MINI_POINTS = DEMO_DATA.map((item, index) => ({
  x: 24 + index * 71,
  y: 66 - ((item.average - 1.1) / 0.8) * 44,
  ...item,
}));
const MINI_PATH = MINI_POINTS.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');

const TRUST = [
  'AI는 설계를 대신하지 않아요',
  '시뮬레이션은 코드가 계산해요',
  '실제 실험은 교사가 승인해요',
];

const FLOW = [
  {
    icon: 'pencil' as const,
    kicker: '01 · 설계',
    title: '질문에서 변인까지, 손으로',
    body: '측정할 수 있는 질문을 만들고, 독립·종속·통제변인을 카드로 정리해요. AI 멘토 루미는 답 대신 질문을 건네요.',
    bullets: ['6단계 실험 노트', '가설 문장 틀', '변인 카드 3종'],
    accent: 'teal',
  },
  {
    icon: 'play' as const,
    kicker: '02 · 실험',
    title: '같은 입력이면 같은 결과',
    body: '승인된 설계를 결정론적 시뮬레이션으로 실행해요. 조건을 바꾸면 결과가 어떻게 달라지는지 표와 그래프로 바로 확인해요.',
    bullets: ['종이 헬리콥터', '진자', '3회 반복과 평균'],
    accent: 'orange',
  },
  {
    icon: 'chart' as const,
    kicker: '03 · 분석',
    title: '데이터로 말하는 결론',
    body: '주장-근거-추론으로 결론을 쓰고, 실제 수치를 인용해요. 루미의 피드백을 거쳐 인쇄할 수 있는 보고서를 완성해요.',
    bullets: ['CER 작성', '분석 피드백', '실험 보고서'],
    accent: 'blue',
  },
];

const SAFETY = [
  {
    icon: 'stamp' as const,
    title: 'AI는 실제 실험을 승인하지 않아요',
    body: '루미는 위험 요소를 찾아 질문만 해요. 실제 실험 여부는 교사가 안전 체크와 준비물을 확인한 뒤 결정해요.',
  },
  {
    icon: 'flask' as const,
    title: '시뮬레이션은 AI가 아니라 코드가 해요',
    body: '같은 입력과 시드에는 같은 결과가 나와요. 교사가 결과를 다시 실행해 검증할 수 있도록 모델을 분리했어요.',
  },
  {
    icon: 'shield' as const,
    title: '위험한 실험은 처음부터 다루지 않아요',
    body: '화학 약품, 불, 전기 콘센트, 동물·사람 대상 실험은 템플릿에서 제외해요. 안전 수칙을 모두 확인해야 다음 단계로 갈 수 있어요.',
  },
];

export default function Landing() {
  usePageTitle('좋은 실험은 설계에서 시작됩니다');
  const lastAverage = DEMO_DATA[DEMO_DATA.length - 1].average;

  return (
    <div className="landing">
      <PublicHeader landing />
      <main id="main" tabIndex={-1}>
        <section className="hero">
          <div className="container hero__inner">
            <div className="hero__copy">
              <span className="eyebrow eyebrow--tape">초등 5~6학년 과학 · 실험 설계 수업</span>
              <h1 className="hero__title">
                좋은 실험은
                <br />
                <span className="marker-underline">설계</span>에서 시작됩니다.
              </h1>
              <p className="hero__lede">
                질문을 만들고, 변인을 통제하고, 데이터로 증명해 보세요.
                <br />
                루미와 함께 설계 노트를 채우면, 실험 보고서까지 이어집니다.
              </p>
              <div className="hero__actions">
                <Link to="/login" className={buttonClass({ variant: 'primary', size: 'lg', pulse: true })}>
                  우리 반 실험실 만들기
                  <Icon name="arrow-right" size={19} />
                </Link>
                <Link to="/join" className={buttonClass({ variant: 'ghost', size: 'lg' })}>
                  학급 코드로 입장
                </Link>
              </div>
              <ul className="trust-list">
                {TRUST.map((item) => (
                  <li key={item}>
                    <span className="trust-list__check" aria-hidden="true">
                      <Icon name="check" size={13} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
              <dl className="hero__facts">
                <div>
                  <dt>설계 단계</dt>
                  <dd>6단계</dd>
                </div>
                <div>
                  <dt>기본 실험</dt>
                  <dd>7개</dd>
                </div>
                <div>
                  <dt>수업 길이</dt>
                  <dd>40분</dd>
                </div>
              </dl>
            </div>

            <div className="hero__art" aria-hidden="true">
              <div className="hero__art-bg" />
              <div className="scene-sheet scene-sheet--back">
                <span className="tape tape--top" />
                <div className="scene-back__head">
                  <span className="mono">실험 노트 02</span>
                  <span className="scene-back__dot" />
                </div>
                <div className="scene-back__graph">
                  <svg viewBox={`0 0 ${MINI_WIDTH} ${MINI_HEIGHT}`} role="presentation">
                    <path d="M18 70H178M18 70V10" stroke="var(--line)" strokeWidth="1.5" />
                    {[0, 1, 2].map((line) => (
                      <line key={line} x1="18" x2="178" y1={18 + line * 20} y2={18 + line * 20} stroke="var(--grid)" strokeDasharray="3 5" />
                    ))}
                    <path d={MINI_PATH} fill="none" stroke="var(--teal)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    {MINI_POINTS.map((point) => (
                      <g key={point.value}>
                        <circle cx={point.x} cy={point.y} r="4.5" fill="var(--paper-3)" stroke="var(--teal)" strokeWidth="2.5" />
                        <text x={point.x} y={point.y - 10} textAnchor="middle" fontSize="9" fill="var(--ink)" fontFamily="var(--font-mono)">
                          {point.average}
                        </text>
                        <text x={point.x} y={80} textAnchor="middle" fontSize="9" fill="var(--ink-soft)" fontFamily="var(--font-mono)">
                          {point.value}cm
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
                <p className="scene-back__caption">날개 길이에 따른 낙하 시간</p>
                <span className="scene-back__scribble">3회 평균</span>
              </div>

              <div className="scene-sheet scene-sheet--front">
                <span className="tape tape--left" />
                <div className="scene-sheet__head">
                  <span>실험 노트</span>
                  <span className="mono">NO. 05</span>
                </div>
                <h3 className="scene-sheet__title">
                  날개가 길수록
                  <br />
                  오래 떨어질까?
                </h3>
                <ul className="scene-vars">
                  <li>
                    <span className="scene-var scene-var--ind">
                      <Icon name="split" size={15} />
                      바꾸는 것
                    </span>
                    <strong>날개 길이</strong>
                    <span className="scene-vals mono">4 · 6 · 8 cm</span>
                  </li>
                  <li>
                    <span className="scene-var scene-var--dep">
                      <Icon name="ruler" size={15} />
                      재는 것
                    </span>
                    <strong>낙하 시간</strong>
                    <span className="scene-vals mono">초 · 평균</span>
                  </li>
                  <li>
                    <span className="scene-var scene-var--con">
                      <Icon name="anchor" size={15} />
                      유지하는 것
                    </span>
                    <strong>높이 · 종이 · 클립</strong>
                    <span className="scene-vals">2m · A4</span>
                  </li>
                </ul>
                <div className="scene-sheet__checks">
                  <span>
                    <Icon name="check" size={13} /> 변인 3장
                  </span>
                  <span>
                    <Icon name="check" size={13} /> 3회 반복
                  </span>
                </div>
                <div className="scene-stamp">
                  <span>시뮬레이션</span>
                  <strong>승인</strong>
                </div>
              </div>

              <div className="scene-heli">
                <PaperHelicopterArt />
              </div>
              <div className="scene-timer">
                <span className="scene-timer__value mono">{lastAverage}</span>
                <span className="scene-timer__unit">초</span>
                <span className="scene-timer__label">8cm 평균</span>
              </div>
              <div className="scene-bubble">두 가지를 동시에 바꾸면?</div>
              <div className="scene-lumi">
                <Lumi mood="curious" size={132} />
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="flow">
          <div className="container">
            <div className="section-head section-head--split">
              <div>
                <span className="eyebrow">수업 흐름</span>
                <h2>설계하고, 실행하고, 설명합니다.</h2>
              </div>
              <p>
                한 차시 40분 안에서 설계부터 보고서까지. 학생은 연구원의 방식으로
                생각하고, 교사는 결과가 아니라 사고 과정을 봅니다.
              </p>
            </div>
            <ol className="flow-grid">
              {FLOW.map((item, index) => (
                <li className={`flow-card flow-card--${item.accent}`} key={item.title}>
                  <div className="flow-card__top">
                    <span className="flow-card__icon">
                      <Icon name={item.icon} size={22} />
                    </span>
                    <span className="flow-card__kicker mono">{item.kicker}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                  <ul className="flow-card__list">
                    {item.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                  {index < FLOW.length - 1 && <span className="flow-card__connector" aria-hidden="true" />}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section section--tint" id="variables">
          <div className="container variables-layout">
            <div className="variables-copy">
              <span className="eyebrow eyebrow--orange">변인 수업</span>
              <h2>변인은 손으로 만지는 카드가 됩니다.</h2>
              <p>
                “무엇을 바꾸고, 무엇을 재고, 무엇을 똑같이 유지할까?” 이 질문을
                카드 세 장으로 나눠요. 학생이 두 가지를 동시에 바꾸면, 루미가
                결과를 해석할 수 있는지 되묻습니다.
              </p>
              <ReviewBubble mood="careful" compact>
                <p>
                  두 가지를 동시에 바꾸면 무엇 때문에 결과가 달라졌는지 알 수
                  있을까요?
                </p>
              </ReviewBubble>
              <ul className="check-list">
                <li>
                  <Icon name="check" size={16} /> 독립변인은 한 번에 하나만
                </li>
                <li>
                  <Icon name="check" size={16} /> 종속변인에는 잴 수 있는 단위
                </li>
                <li>
                  <Icon name="check" size={16} /> 통제변인은 2개 이상
                </li>
              </ul>
            </div>
            <div className="demo-variables">
              <div className="demo-var demo-var--ind">
                <div className="demo-var__head">
                  <span className="demo-var__icon">
                    <Icon name="split" size={20} />
                  </span>
                  <div>
                    <span className="demo-var__label">독립변인</span>
                    <strong>내가 일부러 바꾸는 것</strong>
                  </div>
                </div>
                <div className="demo-var__body">
                  <h3>날개 길이</h3>
                  <div className="demo-var__chips">
                    <span>4cm</span>
                    <span>6cm</span>
                    <span>8cm</span>
                  </div>
                </div>
                <p className="demo-var__note">딱 하나만 바꿔요. 나머지는 그대로.</p>
              </div>
              <div className="demo-var demo-var--dep">
                <div className="demo-var__head">
                  <span className="demo-var__icon">
                    <Icon name="ruler" size={20} />
                  </span>
                  <div>
                    <span className="demo-var__label">종속변인</span>
                    <strong>내가 재는 것</strong>
                  </div>
                </div>
                <div className="demo-var__body">
                  <h3>낙하 시간</h3>
                  <div className="demo-var__fields">
                    <span>단위 <strong>초</strong></span>
                    <span>방법 <strong>스톱워치</strong></span>
                  </div>
                </div>
                <p className="demo-var__note">숫자와 단위가 없으면 잴 수 없어요.</p>
              </div>
              <div className="demo-var demo-var--con">
                <div className="demo-var__head">
                  <span className="demo-var__icon">
                    <Icon name="anchor" size={20} />
                  </span>
                  <div>
                    <span className="demo-var__label">통제변인</span>
                    <strong>똑같이 유지하는 것</strong>
                  </div>
                </div>
                <div className="demo-var__body">
                  <div className="demo-var__tags">
                    <span>높이 2m</span>
                    <span>같은 A4</span>
                    <span>같은 클립</span>
                  </div>
                </div>
                <p className="demo-var__note">2개 이상, 구체적으로.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="teachers">
          <div className="container">
            <div className="teacher-band">
              <div className="teacher-band__copy">
                <span className="eyebrow eyebrow--light">교사를 위한 도구</span>
                <h2>학생의 설계를 한눈에,<br />실제 실험은 안전하게.</h2>
                <p>
                  학급 코드로 학생을 초대하고, 설계 검토와 실제 실험 승인을 한
                  곳에서 관리해요. 자주 막히는 변인 개념도 바로 확인할 수
                  있어요.
                </p>
                <ul className="teacher-band__list">
                  <li>
                    <Icon name="users" size={18} /> 학급 코드와 익명 별명으로 입장
                  </li>
                  <li>
                    <Icon name="notebook" size={18} /> 루미 검토 + 규칙 채점 결과 확인
                  </li>
                  <li>
                    <Icon name="shield" size={18} /> 실제 실험 승인·반려와 교사 메모
                  </li>
                  <li>
                    <Icon name="download" size={18} /> 학급 보고서와 CSV 내려받기
                  </li>
                </ul>
                <div className="teacher-band__actions">
                  <Link to="/login" className={buttonClass({ variant: 'accent', size: 'lg', pulse: true })}>
                    교사로 시작하기
                    <Icon name="arrow-right" size={19} />
                  </Link>
                  <Link to="/join" className="teacher-band__student-link">
                    학생이신가요? 학급 코드로 입장
                  </Link>
                </div>
              </div>
              <div className="teacher-band__panel" aria-hidden="true">
                <div className="teacher-preview">
                  <div className="teacher-preview__head">
                    <span className="mono">실제 실험 승인 전</span>
                    <span className="teacher-preview__badge">
                      <Icon name="shield" size={13} /> 교사 확인
                    </span>
                  </div>
                  <div className="teacher-preview__checks">
                    <div className="teacher-preview__check-row">
                      <span className="teacher-preview__box">
                        <Icon name="check" size={13} />
                      </span>
                      <span>
                        <strong>안전 체크리스트 확인</strong>
                        <small>가위, 높은 곳, 떨어지는 물체</small>
                      </span>
                    </div>
                    <div className="teacher-preview__check-row">
                      <span className="teacher-preview__box">
                        <Icon name="check" size={13} />
                      </span>
                      <span>
                        <strong>준비물과 학급 상황 확인</strong>
                        <small>실제 실험은 교실 여건에 맞게</small>
                      </span>
                    </div>
                    <div className="teacher-preview__check-row">
                      <span className="teacher-preview__box teacher-preview__box--open">
                        <Icon name="pencil" size={13} />
                      </span>
                      <span>
                        <strong>교사 메모 남기기</strong>
                        <small>승인·반려 이유를 학생과 공유</small>
                      </span>
                    </div>
                  </div>
                  <div className="teacher-preview__approve">
                    <span>
                      <Icon name="stamp" size={17} /> 실제 실험 승인은 교사만
                    </span>
                    <span className="teacher-preview__stamp">승인 권한</span>
                  </div>
                  <p className="teacher-preview__note">
                    AI는 안전을 “승인”하지 않고, 위험 요소만 찾아 질문해요.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="safety">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">안전 원칙</span>
              <h2>AI가 해도 되는 일과, 하면 안 되는 일.</h2>
              <p>
                실험 설계는 연습이지만, 안전은 연습이 아니에요. 스튜디오의
                규칙을 코드와 화면에 함께 새겼습니다.
              </p>
            </div>
            <ul className="principle-grid">
              {SAFETY.map((item) => (
                <li className="principle-card" key={item.title}>
                  <span className="principle-card__icon">
                    <Icon name={item.icon} size={24} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </li>
              ))}
            </ul>
            <div className="safety-note">
              <Icon name="info" size={18} />
              <p>
                이 앱은 설계 연습과 시뮬레이션을 위한 도구예요. 실제 실험은 학교
                안전 지침과 교사의 확인을 따라야 합니다.
              </p>
            </div>
          </div>
        </section>

        <section className="section section--updatelog">
          <div className="container">
            <div className="updatelog-band">
              <div>
                <span className="eyebrow">함께 자라는 노트</span>
                <h2>만들어진 날부터 지금까지.</h2>
                <p>
                  어떤 점이 바뀌었는지 날짜별로 기록해 두었어요. 새 기능과
                  고친 점을 업데이트 내역에서 확인할 수 있어요.
                </p>
              </div>
              <UpdateLogButton size="md" />
            </div>
          </div>
        </section>
      </main>
      <AppFooter />
    </div>
  );
}
