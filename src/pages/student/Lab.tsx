import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import type { DesignSession, ExperimentTemplate, SimulationRun } from '../../types';
import { ExperimentStage } from '../../components/lab/ExperimentStage';
import { DataTable } from '../../components/lab/DataTable';
import { GraphPanel } from '../../components/lab/GraphPanel';
import { StatusBadge } from '../../components/ui/Badges';
import { SIMULATION_KIND_LABEL } from '../../data/studio';
import { Button, buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { ReviewBubble } from '../../components/notebook/ReviewBubble';
import { describeModel } from '../../lib/simulation';
import { optionLabel } from '../../lib/template';
import { delay } from '../../lib/utils';

export default function LabPage() {
  const { id } = useParams();
  const { student, getSession, getTemplate } = useStudio();
  const session = id ? getSession(id) : undefined;
  const template = session ? getTemplate(session.templateId) : undefined;
  usePageTitle(template ? `${template.title} 실험실` : '실험실');

  if (!session || !template || session.studentUid !== student?.uid) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="flask" size={26} />
            </span>
            <h1>실험실을 찾을 수 없어요.</h1>
            <p>노트가 삭제되었거나 다른 연구원의 실험일 수 있어요.</p>
            <Link to="/student" className={buttonClass({ variant: 'primary' })}>
              실험 목록으로
            </Link>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  if (!['approved', 'analyzing', 'report'].includes(session.status)) {
    return <LabGate session={session} template={template} />;
  }

  return <LabView key={session.id} session={session} template={template} />;
}

function LabGate({ session, template }: { session: DesignSession; template: ExperimentTemplate }) {
  const isReviewing = session.status === 'reviewing';
  return (
    <div className="page">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container simple-main">
        <div className="review-gate">
          <Icon name="lock" size={34} />
          <span className="eyebrow">실험실 잠김</span>
          <h1>설계 검토를 먼저 통과해 주세요.</h1>
          <p>
            시뮬레이션은 승인된 설계만 실행할 수 있어요. 안전 수칙을 모두
            확인하고, 루미의 검토에서 승인 기준을 넘어야 합니다.
          </p>
          <div className="review-gate__status">
            <StatusBadge status={session.status} />
            <span>{template.title}</span>
          </div>
          <div className="review-gate__actions">
            <Link
              to={isReviewing ? `/student/review/${session.id}` : `/student/design/${session.id}`}
              className={buttonClass({ variant: 'primary', size: 'lg', pulse: true })}
            >
              {isReviewing ? '검토 결과 보기' : '설계 노트로 돌아가기'}
            </Link>
            <Link to="/student" className="btn btn--quiet">
              실험 목록
            </Link>
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}

function LabView({ session, template }: { session: DesignSession; template: ExperimentTemplate }) {
  const { runSimulation, notify, student } = useStudio();
  const navigate = useNavigate();
  const [running, setRunning] = useState(false);
  const [localRun, setLocalRun] = useState<SimulationRun | null>(null);
  const [focusValue, setFocusValue] = useState(() => {
    const values = session.design.variables.independent[0]?.values ?? [];
    return values[0] ?? template.simulation.independent.values[0];
  });
  const [runKey, setRunKey] = useState(session.runs.length);
  const [announcement, setAnnouncement] = useState('');

  const independent = session.design.variables.independent[0];
  const independentUnit = independent?.unit || template.simulation.independent.unit;
  const measureUnit = session.design.variables.dependent.unit || template.simulation.dependent.unit;
  const values = (independent?.values?.length ? independent.values : template.simulation.independent.values)
    .filter((value) => Number.isFinite(value))
    .slice()
    .sort((a, b) => a - b);
  const trials = Math.max(3, session.design.dataPlan.trials);
  const lastRun = session.runs[session.runs.length - 1];
  const currentRun = localRun ?? lastRun;
  const focusCondition = currentRun?.conditions.find((condition) => condition.value === focusValue);
  const previousRun = currentRun
    ? [...session.runs].filter((run) => run.id !== currentRun.id).slice(-1)[0]
    : undefined;
  const previousFocus = previousRun?.conditions.find((condition) => condition.value === focusValue);
  const independentLabels = independent?.labels ?? template.simulation.independent.labels;
  const focusLabel = `${optionLabel(independentLabels, focusValue, independentUnit)} 조건`;
  const measureLabel = template.simulation.dependent.name;

  async function handleRun() {
    if (running) return;
    setRunning(true);
    setAnnouncement('실험을 실행하고 있어요.');
    setRunKey((current) => current + 1);
    const run = await runSimulation(session.id);
    if (!run) {
      setRunning(false);
      setAnnouncement('실험을 실행하지 못했어요.');
      return;
    }
    await delay(1150);
    setLocalRun(run);
    setRunning(false);
    const runFocusAverage = run.conditions.find((condition) => condition.value === focusValue)?.average;
    setAnnouncement(
      `실험 완료. ${values.length}개 조건을 ${trials}번씩 측정했어요. ${focusLabel} 평균은 ${runFocusAverage ?? ''} ${measureUnit}이에요.`,
    );
    notify(`실험 완료! ${values.length}개 조건의 데이터를 표로 정리했어요.`);
  }

  function goAnalysis() {
    navigate(`/student/analysis/${session.id}`);
  }

  return (
    <div className="page page--lab">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container lab-main">
        <div className="design-topbar">
          <Link to={`/student/review/${session.id}`} className="back-link">
            <Icon name="arrow-left" size={16} /> 검토 결과
          </Link>
          <div className="design-topbar__meta">
            <span className="design-topbar__title">
              {template.title} · {SIMULATION_KIND_LABEL[template.simulation.kind]} 실험실
            </span>
            <StatusBadge status={session.status} />
          </div>
        </div>

        <header className="lab-hero">
          <div>
            <span className="eyebrow">
              <Icon name="beaker" size={14} /> 시뮬레이션 실험실
            </span>
            <h1>
              조건을 바꾸고,
              <br />
              데이터를 모아 볼까요?
            </h1>
            <p>
              설계한 독립변인 값과 통제변인을 그대로 사용해요. 실행할 때마다
              측정 오차가 새로 생기지만, 같은 실행 안에서는 같은 조건을 똑같이
              계산합니다.
            </p>
          </div>
          <div className="lab-hero__badges">
            <span className="sim-badge">
              <Icon name="flask" size={17} />
              <span>
                시뮬레이션 데이터
                <small>실제 측정값이 아니에요</small>
              </span>
            </span>
            <span className="sim-badge sim-badge--paper">
              <Icon name="refresh" size={17} />
              <span>
                결정론 모델
                <small>같은 입력 → 같은 계산</small>
              </span>
            </span>
          </div>
        </header>

        <div className="lab-top">
          <section className="lab-controls panel" aria-labelledby="conditions-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">실험 조건</span>
                <h2 id="conditions-title">{independent?.name ?? template.simulation.independent.name}</h2>
              </div>
              <span className="lab-controls__trials mono">{trials}회 반복</span>
            </div>
            <div className="condition-grid" role="group" aria-labelledby="conditions-title">
              {values.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`condition-btn ${focusValue === value ? 'is-selected' : ''}`}
                  aria-pressed={focusValue === value}
                  onClick={() => setFocusValue(value)}
                >
                  <span
                    className={`condition-btn__value ${independentLabels ? 'condition-btn__value--label' : 'mono'}`}
                  >
                    {optionLabel(independentLabels, value, independentUnit)}
                  </span>
                  {currentRun?.conditions.find((item) => item.value === value) && (
                    <span className="condition-btn__avg mono">
                      평균 {currentRun.conditions.find((item) => item.value === value)?.average}
                      {measureUnit}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <p className="lab-controls__help">
              <Icon name="info" size={14} /> 조건을 고르면 실험실의 타이머가 그 조건을
              보여줘요. 실행하면 모든 조건을 한 번에 측정해요.
            </p>

            <div className="controlled-panel">
              <h3>똑같이 유지하는 조건</h3>
              <ul>
                {template.simulation.controlled.map((item) => (
                  <li key={item.name}>
                    <Icon name="anchor" size={14} />
                    <span>
                      {item.name} <strong>{item.value}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lab-plan">
              <h3>데이터 계획</h3>
              <ul>
                <li>
                  <span>반복</span>
                  <strong>{trials}회</strong>
                </li>
                <li>
                  <span>기록 단위</span>
                  <strong>{measureUnit}</strong>
                </li>
                <li>
                  <span>그래프</span>
                  <strong>{session.design.dataPlan.graphType === 'line' ? '꺾은선' : '막대'}</strong>
                </li>
              </ul>
            </div>

            <div className="lab-model-note">
              <Icon name="refresh" size={16} />
              <p>{describeModel(template.simulation.kind)}</p>
            </div>
          </section>

          <section className="lab-stage-panel" aria-labelledby="stage-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">실험 장면</span>
                <h2 id="stage-title">{focusLabel}을 재는 중</h2>
              </div>
              {currentRun && (
                <span className="stage-run-badge mono">
                  {session.runs.length}회차 실험
                </span>
              )}
            </div>
            <ExperimentStage
              kind={template.simulation.kind}
              running={running}
              hasRun={!!currentRun}
              average={focusCondition?.average}
              unit={measureUnit}
              focusLabel={focusLabel}
              measureLabel={measureLabel}
              runKey={runKey}
            />
            <div className="lab-stage-actions">
              <Button
                size="lg"
                icon={running ? 'refresh' : 'play'}
                pulse={!currentRun && !running}
                aria-busy={running}
                onClick={handleRun}
                className={running ? 'is-busy' : undefined}
              >
                {running ? '실험 중…' : currentRun ? '다시 실행' : '실험 실행'}
              </Button>
              <span className="lab-stage-actions__note">
                {trials}회씩 · {values.length}개 조건 · 약 2초
              </span>
            </div>
            <p className="stage-caption">
              <Icon name="info" size={13} /> 실험 장면은 이해를 돕는 그림이에요.
              수치는 시뮬레이션이 계산합니다.
            </p>
            <div className="sr-only" role="status" aria-live="polite">
              {announcement}
            </div>
          </section>
        </div>

        <div className="lab-results">
          <div className="section-bar section-bar--compact">
            <div>
              <span className="eyebrow">실험 결과</span>
              <h2>{currentRun ? '데이터가 도착했어요.' : '실험을 실행하면 데이터가 쌓여요.'}</h2>
            </div>
            {currentRun && (
              <span className="result-meta mono">
                {session.runs.length}회차 · 시드 {currentRun.seed}
              </span>
            )}
          </div>

          {!currentRun ? (
            <div className="empty-state empty-state--lab">
              <span className="empty-state__icon">
                <Icon name="table" size={26} />
              </span>
              <h3>아직 데이터가 없어요.</h3>
              <p>실험 실행을 누르면 조건별 3회 측정값과 평균이 여기에 쌓여요.</p>
              <Button icon="play" onClick={handleRun}>
                실험 실행
              </Button>
            </div>
          ) : (
            <>
              {previousFocus && focusCondition && previousFocus.average !== focusCondition.average && (
                <div className="repeatability-note">
                  <span className="repeatability-note__icon">
                    <Icon name="refresh" size={18} />
                  </span>
                  <div>
                    <strong>같은 조건도 다시 재면 조금 달라져요.</strong>
                    <p>
                      {focusLabel} 평균이 이전 실행 {previousFocus.average}
                      {measureUnit}에서 이번 실행 {focusCondition.average}
                      {measureUnit}로 바뀌었어요. 그래서 여러 번 재고 평균을 내는 거예요.
                    </p>
                  </div>
                </div>
              )}
              <div className="lab-data-grid">
                <section className="panel lab-table-panel" aria-labelledby="lab-table-title">
                  <div className="panel__head">
                    <div>
                      <span className="eyebrow">데이터 표</span>
                      <h2 id="lab-table-title">조건별 측정값</h2>
                    </div>
                    <span className="panel__tag">
                      <Icon name="table" size={14} /> {trials}회 · 평균
                    </span>
                  </div>
                  <DataTable
                    conditions={currentRun.conditions}
                    unit={measureUnit}
                    caption={`${independent?.name ?? template.simulation.independent.name} 조건별 ${measureLabel} 측정값과 평균`}
                    highlightValue={focusValue}
                  />
                  <p className="lab-table-note">
                    <Icon name="info" size={14} /> 강조된 행은 지금 실험실에서 보고
                    있는 조건이에요.
                  </p>
                </section>

                <section className="panel lab-graph-panel">
                  <GraphPanel
                    conditions={currentRun.conditions}
                    unit={measureUnit}
                    graphType={session.design.dataPlan.graphType}
                    metricLabel={measureLabel}
                    title="조건별 평균"
                    caption={`${independent?.name ?? '조건'}에 따른 ${measureLabel}`}
                    highlightValue={focusValue}
                  />
                </section>
              </div>

              <div className="lab-analysis-cta">
                <div>
                  <span className="eyebrow">다음 단계</span>
                  <h2>데이터에서 어떤 경향이 보이나요?</h2>
                  <p>표와 그래프를 읽고, 주장-근거-추론으로 결론을 써 볼까요?</p>
                </div>
                <Button size="lg" variant="accent" pulse iconRight="arrow-right" onClick={goAnalysis}>
                  분석하기
                </Button>
              </div>
            </>
          )}
        </div>

        <div className="lab-side-note">
          <ReviewBubble mood="approve" compact>
            <p>
              {student?.name ?? '연구원'}님, 같은 조건을 여러 번 재는 이유를
              기억하나요? 우연을 줄이고, 결과를 더 믿을 수 있게 하기 위해서예요.
            </p>
          </ReviewBubble>
          <Link to="/student/archive" className="text-link">
            내 실험 기록 보기 <Icon name="arrow-right" size={15} />
          </Link>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}


