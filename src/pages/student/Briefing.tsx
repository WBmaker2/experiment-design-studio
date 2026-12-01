import { Link, useNavigate, useParams } from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { GENERAL_SAFETY, GRADE_LABEL } from '../../data/studio';
import { DifficultyBadge, Tag } from '../../components/ui/Badges';
import { Button, buttonClass } from '../../components/ui/Button';
import { ReadAloudButton } from '../../components/ui/ReadAloudButton';
import { Icon } from '../../components/Icon';
import { Lumi } from '../../components/Lumi';
import { PaperHelicopterArt, PendulumArt } from '../../components/lab/ExperimentStage';
import { ExperimentIcon } from '../../components/ExperimentIcon';
import { templateIndependentLabel } from '../../lib/template';

export default function Briefing() {
  const { templateId } = useParams();
  const { getTemplate, createSession, notify } = useStudio();
  const navigate = useNavigate();
  const template = templateId ? getTemplate(templateId) : undefined;
  usePageTitle(template?.title ?? '실험 브리핑');

  if (!template) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="flask" size={26} />
            </span>
            <h1>실험을 찾을 수 없어요.</h1>
            <p>템플릿이 숨겨졌거나 주소가 바뀌었을 수 있어요.</p>
            <Link to="/student" className={buttonClass({ variant: 'primary' })}>
              실험 목록으로 돌아가기
            </Link>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  async function start(useExample = false) {
    if (!template) return;
    const session = await createSession(template.id, useExample);
    if (!session) {
      notify('실험을 시작하지 못했어요. 다시 시도해 주세요.', 'caution');
      return;
    }
    notify(
      useExample
        ? '예시가 채워진 설계 노트를 열었어요. 그대로 검토해 보거나 고쳐 보세요.'
        : '설계 노트를 열었어요. 첫 질문부터 시작해 볼까요?',
      useExample ? 'info' : 'success',
    );
    navigate(`/student/design/${session.id}`);
  }

  return (
    <div className="page page--briefing">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container briefing-main">
        <Link to="/student" className="back-link">
          <Icon name="arrow-left" size={16} /> 실험 목록으로
        </Link>

        <header className="briefing-hero">
          <span className="briefing-hero__tape" aria-hidden="true" />
          <div className="briefing-hero__copy">
            <span className="eyebrow">
              실험 브리핑 · {GRADE_LABEL[template.gradeBand]} 과학
            </span>
            <h1>{template.title}</h1>
            <p className="briefing-hero__summary">{template.summary}</p>
            <div className="briefing-hero__tags">
              <DifficultyBadge difficulty={template.difficulty} />
              <Tag tone="paper" icon="clock">
                {template.durationMinutes}분 수업
              </Tag>
              <Tag tone="teal" icon="shield">
                안전 {template.safety.length + GENERAL_SAFETY.length}항목
              </Tag>
            </div>

            <div className="question-prompt">
              <span className="question-prompt__label">이런 질문으로 시작해요</span>
              <p>{template.questionExample}</p>
            </div>

            <div className="briefing-hero__actions">
              <Button size="lg" pulse icon="pencil" onClick={() => start(false)}>
                설계 시작
              </Button>
              <Button variant="quiet" size="md" onClick={() => start(true)}>
                예시 설계로 둘러보기
              </Button>
              <ReadAloudButton
                label="브리핑 읽어 주기"
                text={[
                  template.title,
                  template.summary,
                  `이런 질문으로 시작해요. ${template.questionExample}`,
                  `안전 수칙. ${template.safety.map((item) => item.text).join(' ')}`,
                ].join(' ')}
              />
            </div>
            <p className="briefing-hero__note">
              <Icon name="info" size={15} />
              예시는 답이 아니라 출발점이에요. 검토를 받으면 고칠 점을 알려줘요.
            </p>
          </div>

          <div className="briefing-hero__art" aria-hidden="true">
            <div className="briefing-visual">
              <span className="briefing-visual__grid" />
              {template.simulation.kind === 'paper_helicopter' && (
                <span className="briefing-visual__ruler">
                  <span>2m</span>
                  <span>1m</span>
                  <span>0</span>
                </span>
              )}
              <div className="briefing-visual__object">
                {template.simulation.kind === 'pendulum' ? (
                  <PendulumArt />
                ) : template.simulation.kind === 'paper_helicopter' ? (
                  <PaperHelicopterArt />
                ) : (
                  <ExperimentIcon kind={template.simulation.kind} size={170} />
                )}
              </div>
              <div className="briefing-visual__card">
                <span className="mono">실험 조건</span>
                <strong>
                  {template.simulation.independent.name} {templateIndependentLabel(template)}
                </strong>
              </div>
            </div>
            <div className="briefing-hero__lumi">
              <Lumi mood="curious" size={128} />
              <div className="briefing-bubble">
                무엇을 바꾸고, 무엇을 재고, 무엇을 똑같이 유지할지 함께 정해
                봐요.
              </div>
            </div>
          </div>
        </header>

        <div className="briefing-grid">
          <section className="panel briefing-panel" aria-labelledby="brief-vars">
            <div className="panel__head">
              <div>
                <span className="eyebrow">변인 미리 보기</span>
                <h2 id="brief-vars">이 실험의 세 가지 변인</h2>
              </div>
              <span className="panel__stamp">
                <Icon name="split" size={16} /> 변인 3장
              </span>
            </div>
            <div className="briefing-vars">
              <div className="briefing-var briefing-var--ind">
                <span className="briefing-var__icon">
                  <Icon name="split" size={19} />
                </span>
                <div>
                  <span>독립변인</span>
                  <strong>
                    {template.simulation.independent.name} {templateIndependentLabel(template)}
                  </strong>
                  <p>{template.variablesGuide.independentHint}</p>
                </div>
              </div>
              <div className="briefing-var briefing-var--dep">
                <span className="briefing-var__icon">
                  <Icon name="ruler" size={19} />
                </span>
                <div>
                  <span>종속변인</span>
                  <strong>
                    {template.simulation.dependent.name} ({template.simulation.dependent.unit})
                  </strong>
                  <p>{template.variablesGuide.dependentHint}</p>
                </div>
              </div>
              <div className="briefing-var briefing-var--con">
                <span className="briefing-var__icon">
                  <Icon name="anchor" size={19} />
                </span>
                <div>
                  <span>통제변인</span>
                  <strong>
                    {template.simulation.controlled.map((item) => item.name).join(' · ')}
                  </strong>
                  <p>실험하는 동안 똑같이 유지해야 하는 조건이에요.</p>
                </div>
              </div>
            </div>
          </section>

          <section className="panel briefing-panel" aria-labelledby="brief-materials">
            <div className="panel__head">
              <div>
                <span className="eyebrow">준비물</span>
                <h2 id="brief-materials">실험 재료</h2>
              </div>
            </div>
            <ul className="material-chips">
              {template.materials.map((material) => (
                <li key={material}>
                  <Icon name="check" size={14} /> {material}
                </li>
              ))}
            </ul>
            <div className="briefing-hint">
              <Icon name="hint" size={17} />
              <p>
                재료는 설계 노트에서 직접 고르고, 왜 필요한지도 생각해 보세요.
              </p>
            </div>
          </section>

          <section className="panel briefing-panel briefing-panel--safety" aria-labelledby="brief-safety">
            <div className="panel__head">
              <div>
                <span className="eyebrow">안전 안내</span>
                <h2 id="brief-safety">시작 전에 꼭 확인해요</h2>
              </div>
              <span className="briefing-safety__icon">
                <Icon name="shield" size={24} />
              </span>
            </div>
            <ul className="safety-list">
              {[...template.safety, ...GENERAL_SAFETY].map((item) => (
                <li key={item.id}>
                  <span className="safety-list__check" aria-hidden="true">
                    <Icon name="check" size={13} />
                  </span>
                  {item.text}
                </li>
              ))}
            </ul>
            <p className="briefing-safety__note">
              이 실험은 시뮬레이션으로 연습해요. 실제 실험은 선생님이 안전을
              확인한 뒤 승인합니다.
            </p>
          </section>

          <section className="panel briefing-panel" aria-labelledby="brief-learning">
            <div className="panel__head">
              <div>
                <span className="eyebrow">배우는 것</span>
                <h2 id="brief-learning">이번 실험의 목표</h2>
              </div>
            </div>
            <ul className="learning-list">
              <li>
                <span className="learning-list__num mono">01</span>
                <div>
                  <strong>측정 가능한 질문 만들기</strong>
                  <p>바꾸는 것과 재는 것이 질문 안에 드러나게 써요.</p>
                </div>
              </li>
              <li>
                <span className="learning-list__num mono">02</span>
                <div>
                  <strong>변인을 하나만 바꾸기</strong>
                  <p>나머지 조건은 똑같이 유지해야 결과를 믿을 수 있어요.</p>
                </div>
              </li>
              <li>
                <span className="learning-list__num mono">03</span>
                <div>
                  <strong>데이터로 결론 쓰기</strong>
                  <p>표와 그래프의 실제 수치를 근거로 인용해요.</p>
                </div>
              </li>
            </ul>
          </section>
        </div>

        <div className="briefing-cta">
          <div>
            <span className="eyebrow">준비됐나요?</span>
            <h2>첫 질문을 적으면 설계가 시작돼요.</h2>
          </div>
          <div className="briefing-cta__actions">
            <Button size="lg" pulse icon="pencil" onClick={() => start(false)}>
              설계 시작
            </Button>
            <Button variant="quiet" size="md" onClick={() => start(true)}>
              예시로 둘러보기
            </Button>
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
