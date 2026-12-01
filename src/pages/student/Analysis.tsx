import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import type {
  AnalysisFeedback,
  DesignSession,
  ExperimentTemplate,
} from '../../types';
import { analysisSnapshot } from '../../lib/analysis';
import { GraphPanel } from '../../components/lab/GraphPanel';
import { ReviewBubble } from '../../components/notebook/ReviewBubble';
import { RankBadge, StatusBadge } from '../../components/ui/Badges';
import { Button, buttonClass } from '../../components/ui/Button';
import { ReadAloudButton } from '../../components/ui/ReadAloudButton';
import { Icon } from '../../components/Icon';
import { Notice } from '../../components/ui/Feedback';
import { Lumi } from '../../components/Lumi';
import { delay, formatNumber } from '../../lib/utils';
import { cn } from '../../lib/utils';

interface CerState {
  claim: string;
  evidence: string;
  reasoning: string;
}

export default function AnalysisPage() {
  const { id } = useParams();
  const { student, getSession, getTemplate } = useStudio();
  const session = id ? getSession(id) : undefined;
  const template = session ? getTemplate(session.templateId) : undefined;
  usePageTitle(template ? `${template.title} 분석` : '분석');

  if (!session || !template || session.studentUid !== student?.uid) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="chart" size={26} />
            </span>
            <h1>분석 노트를 찾을 수 없어요.</h1>
            <p>노트가 삭제되었거나 다른 연구원의 기록일 수 있어요.</p>
            <Link to="/student" className={buttonClass({ variant: 'primary' })}>
              실험 목록으로
            </Link>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  if (!session.runs.length) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="review-gate">
            <Icon name="chart" size={34} />
            <span className="eyebrow">분석 준비 전</span>
            <h1>데이터를 먼저 모아 주세요.</h1>
            <p>실험실에서 시뮬레이션을 실행하면 표와 그래프가 만들어진 뒤 분석할 수 있어요.</p>
            <div className="review-gate__status">
              <StatusBadge status={session.status} />
              <span>{template.title}</span>
            </div>
            <div className="review-gate__actions">
              <Link
                to={`/student/lab/${session.id}`}
                className={buttonClass({ variant: 'primary', size: 'lg', pulse: true })}
              >
                실험실로 가기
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

  return <AnalysisView key={session.id} session={session} template={template} />;
}

function AnalysisView({ session, template }: { session: DesignSession; template: ExperimentTemplate }) {
  const { saveAnalysisNote, reviewAnalysis, finalizeReport, beginAnalysis, notify } = useStudio();
  const navigate = useNavigate();
  const latestRun = session.runs[session.runs.length - 1];
  const initial = session.analysis;
  const completed = Boolean(session.report);
  const [cer, setCer] = useState<CerState>({
    claim: initial?.claim ?? '',
    evidence: initial?.evidence ?? '',
    reasoning: initial?.reasoning ?? '',
  });
  const [feedback, setFeedback] = useState<AnalysisFeedback | undefined>(initial?.feedback);
  const [reviewedSnapshot, setReviewedSnapshot] = useState(initial?.reviewedSnapshot ?? '');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof CerState, boolean>>>({});
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const cerRef = useRef(cer);
  const timerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const feedbackRef = useRef<HTMLDivElement>(null);

  const independent = session.design.variables.independent[0];
  const measureUnit = session.design.variables.dependent.unit || template.simulation.dependent.unit;
  const currentSnapshot = analysisSnapshot(cer);
  const feedbackCurrent = Boolean(feedback && reviewedSnapshot === currentSnapshot);
  const averages = latestRun.conditions.map((condition) => condition.average);
  const minAverage = Math.min(...averages);
  const maxAverage = Math.max(...averages);
  const range = Math.max(0, maxAverage - minAverage);

  useEffect(() => {
    cerRef.current = cer;
  }, [cer]);

  useEffect(() => {
    if (session.status === 'approved') beginAnalysis(session.id);
  }, [beginAnalysis, session.id, session.status]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
        if (dirtyRef.current) {
          const value = cerRef.current;
          saveAnalysisNote(session.id, value.claim, value.evidence, value.reasoning);
        }
      }
    };
  }, [saveAnalysisNote, session.id]);

  function scheduleSave(next: CerState) {
    if (completed) return;
    cerRef.current = next;
    setCer(next);
    dirtyRef.current = true;
    setSaveState('saving');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      saveAnalysisNote(session.id, next.claim, next.evidence, next.reasoning);
      timerRef.current = null;
      dirtyRef.current = false;
      setSaveState('saved');
    }, 650);
  }

  function updateField(field: keyof CerState, value: string) {
    const next = { ...cer, [field]: value };
    if (errors[field]) setErrors((current) => ({ ...current, [field]: false }));
    scheduleSave(next);
  }

  function appendEvidence(text: string) {
    if (completed) return;
    const nextEvidence = cer.evidence.trim() ? `${cer.evidence.trim()} ${text}` : text;
    const next = { ...cer, evidence: nextEvidence };
    scheduleSave(next);
  }

  async function handleFeedback() {
    if (busy) return;
    const nextErrors: Partial<Record<keyof CerState, boolean>> = {
      claim: cer.claim.trim().length < 8,
      evidence: cer.evidence.trim().length < 10,
      reasoning: cer.reasoning.trim().length < 10,
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      notify('주장, 근거, 추론을 조금 더 채워 주세요.', 'caution');
      return;
    }
    setBusy(true);
    await delay(700);
    const result = await reviewAnalysis(session.id, {
      claim: cer.claim,
      evidence: cer.evidence,
      reasoning: cer.reasoning,
    });
    setBusy(false);
    if (!result) {
      notify('피드백을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'caution');
      return;
    }
    setFeedback(result);
    setReviewedSnapshot(currentSnapshot);
    notify(`분석 피드백이 도착했어요. ${result.analysisScore}점이에요.`);
    window.setTimeout(() => {
      feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  }

  async function handleReport() {
    if (completed) {
      navigate(`/student/report/${session.id}`);
      return;
    }
    if (!feedback || !feedbackCurrent) {
      notify('내용을 고쳤다면 다시 피드백을 받은 뒤 보고서를 완성해 주세요.', 'caution');
      return;
    }
    const reportCompleted = await finalizeReport(session.id, '');
    if (!reportCompleted) return;
    notify('실험 보고서를 완성했어요. 인쇄하거나 다시 볼 수 있어요.');
    navigate(`/student/report/${session.id}`);
  }

  return (
    <div className="page page--analysis">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container analysis-main">
        <div className="design-topbar">
          <Link to={`/student/lab/${session.id}`} className="back-link">
            <Icon name="arrow-left" size={16} /> 실험실
          </Link>
          <div className="design-topbar__meta">
            <span className="design-topbar__title">{template.title} · 분석</span>
            <span className={`save-status ${saveState === 'saving' ? 'is-saving' : ''}`} role="status" aria-live="polite">
              <span className="save-status__dot" aria-hidden="true" />
              {saveState === 'saving' ? '저장 중…' : '자동 저장됨'}
            </span>
            <StatusBadge status={session.status} />
          </div>
        </div>

        <header className="analysis-hero">
          <div>
            <span className="eyebrow">데이터 해석</span>
            <h1>
              데이터가 말하는 것을
              <br />
              내 문장으로 써 봐요.
            </h1>
            <p>
              주장에는 경향을, 근거에는 실제 수치를, 추론에는 과학 개념을 담아요.
              표와 그래프를 먼저 천천히 읽어 보세요.
            </p>
          </div>
          <div className="analysis-hero__summary">
            <span className="analysis-hero__summary-label">조건별 평균</span>
            <div className="analysis-hero__stats">
              {latestRun.conditions.map((condition) => (
                <div key={condition.condition} className="analysis-stat">
                  <span className="mono">{condition.condition}</span>
                  <strong className="mono">
                    {condition.average}
                    <small>{measureUnit}</small>
                  </strong>
                </div>
              ))}
            </div>
            <p className="analysis-hero__range">
              <Icon name="chart" size={15} /> 가장 큰 평균과 작은 평균의 차이{' '}
              <strong className="mono">
                {formatNumber(range, 2)}
                {measureUnit}
              </strong>
            </p>
          </div>
        </header>

        {completed && (
          <Notice
            tone="success"
            title="이미 보고서를 완성했어요"
            icon={<Icon name="notebook" size={19} />}
            className="analysis-complete-notice"
          >
            <p>
              완성된 보고서는 다시 볼 수 있지만, 분석 내용은 더 이상 수정할 수
              없어요. 선생님이 실제 실험을 검토한 뒤 보고서를 확인합니다.
            </p>
            <Link to={`/student/report/${session.id}`} className="text-link">
              완성된 보고서 보기 <Icon name="arrow-right" size={15} />
            </Link>
          </Notice>
        )}

        <section className="analysis-data-panel panel" aria-labelledby="analysis-graph-title">
          <div className="panel__head">
            <div>
              <span className="eyebrow">실험 데이터</span>
              <h2 id="analysis-graph-title">{template.simulation.dependent.name} 그래프</h2>
            </div>
            <span className="panel__tag">
              <Icon name="refresh" size={14} /> {session.runs.length}회차 실행
            </span>
          </div>
          <GraphPanel
            conditions={latestRun.conditions}
            unit={measureUnit}
            graphType={session.design.dataPlan.graphType}
            metricLabel={template.simulation.dependent.name}
            title="조건별 평균"
            caption={`${independent?.name ?? '조건'}에 따른 ${template.simulation.dependent.name}`}
          />
        </section>

        <div className="analysis-layout">
          <div className="analysis-main">
            <section className="cer-editor" aria-labelledby="cer-title">
              <div className="cer-editor__head">
                <div>
                  <span className="eyebrow">결론 쓰기</span>
                  <h2 id="cer-title">주장 · 근거 · 추론</h2>
                </div>
                <span className="cer-editor__badge">CER</span>
              </div>

              <div className={cn('cer-field cer-field--claim', errors.claim && 'has-error')}>
                <div className="cer-field__head">
                  <span className="cer-field__num mono">01</span>
                  <div>
                    <h3>주장</h3>
                    <p>데이터가 말하는 경향을 한 문장으로.</p>
                  </div>
                  <span className="cer-field__count mono">{cer.claim.trim().length}자</span>
                </div>
                <label className="sr-only" htmlFor="cer-claim">
                  주장
                </label>
                <textarea
                  id="cer-claim"
                  className="textarea textarea--ruled"
                  rows={3}
                  value={cer.claim}
                  readOnly={completed}
                  onChange={(event) => updateField('claim', event.target.value)}
                  placeholder="예: 날개가 길수록 낙하 시간이 길어졌다."
                  aria-invalid={errors.claim || undefined}
                  aria-describedby="claim-help"
                />
                <p id="claim-help" className="cer-field__help">
                  {errors.claim
                    ? '8자 이상, 데이터의 경향이 드러나게 써 주세요.'
                    : '“~수록 ~했다”처럼 경향을 한눈에 알 수 있게 써요.'}
                </p>
              </div>

              <div className={cn('cer-field cer-field--evidence', errors.evidence && 'has-error')}>
                <div className="cer-field__head">
                  <span className="cer-field__num mono">02</span>
                  <div>
                    <h3>근거</h3>
                    <p>표와 그래프의 실제 수치를 인용해요.</p>
                  </div>
                  <span className="cer-field__count mono">{cer.evidence.trim().length}자</span>
                </div>
                <label className="sr-only" htmlFor="cer-evidence">
                  근거
                </label>
                <textarea
                  id="cer-evidence"
                  className="textarea textarea--ruled"
                  rows={3}
                  value={cer.evidence}
                  readOnly={completed}
                  onChange={(event) => updateField('evidence', event.target.value)}
                  placeholder="예: 4cm는 평균 1.28초, 8cm는 평균 1.74초였다."
                  aria-invalid={errors.evidence || undefined}
                  aria-describedby="evidence-help"
                />
                <div className="evidence-chips">
                  <span className="evidence-chips__label">
                    <Icon name="table" size={14} /> 표에서 인용하기
                  </span>
                  {latestRun.conditions.map((condition) => (
                    <button
                      key={condition.condition}
                      type="button"
                      className="chip chip--evidence"
                      disabled={completed}
                      onClick={() =>
                        appendEvidence(
                          `${condition.condition} 조건은 평균 ${condition.average}${measureUnit}였다.`,
                        )
                      }
                    >
                      <Icon name="plus" size={13} />
                      {condition.condition} · {condition.average}
                      {measureUnit}
                    </button>
                  ))}
                </div>
                <p id="evidence-help" className="cer-field__help">
                  {errors.evidence
                    ? '10자 이상, 숫자와 단위를 넣어 써 주세요.'
                    : '값을 인용하면 “평균”이라는 말도 함께 넣어요.'}
                </p>
              </div>

              <div className={cn('cer-field cer-field--reason', errors.reasoning && 'has-error')}>
                <div className="cer-field__head">
                  <span className="cer-field__num mono">03</span>
                  <div>
                    <h3>추론</h3>
                    <p>왜 그런 결과가 나왔는지 과학 개념으로 설명해요.</p>
                  </div>
                  <span className="cer-field__count mono">{cer.reasoning.trim().length}자</span>
                </div>
                <label className="sr-only" htmlFor="cer-reasoning">
                  추론
                </label>
                <textarea
                  id="cer-reasoning"
                  className="textarea textarea--ruled"
                  rows={4}
                  value={cer.reasoning}
                  readOnly={completed}
                  onChange={(event) => updateField('reasoning', event.target.value)}
                  placeholder="예: 날개가 길수록 공기와 닿는 면이 넓어져 공기 저항이 커지기 때문이다."
                  aria-invalid={errors.reasoning || undefined}
                  aria-describedby="reasoning-help"
                />
                <p id="reasoning-help" className="cer-field__help">
                  {errors.reasoning
                    ? '10자 이상, “왜냐하면”이나 “~때문에”로 이유를 이어 주세요.'
                    : '데이터를 다시 설명하는 데서 멈추지 말고, 왜 그런지 설명해요.'}
                </p>
                <details className="science-details">
                  <summary>
                    <Icon name="hint" size={15} /> 추론에 쓸 과학 개념 보기
                    <Icon name="chevron-down" size={15} />
                  </summary>
                  <p>{template.scienceNote}</p>
                </details>
              </div>
            </section>

          </div>

          <aside className="analysis-side">
            <div className="analysis-side__sticky" ref={feedbackRef}>
              {!feedback && !busy && (
                <section className="feedback-empty panel" aria-labelledby="feedback-empty-title">
                  <Lumi mood="curious" size={130} />
                  <span className="eyebrow">루미의 분석 피드백</span>
                  <h2 id="feedback-empty-title">다 쓰면 읽어 볼까요?</h2>
                  <p>
                    주장, 근거, 추론을 모두 쓰면 루미가 실제 수치를 인용했는지,
                    과학 개념으로 설명했는지 살펴봐요.
                  </p>
                  <ul className="feedback-checklist">
                    <li>
                      <Icon name="check" size={14} /> 주장에 데이터 경향
                    </li>
                    <li>
                      <Icon name="check" size={14} /> 근거에 실제 수치와 단위
                    </li>
                    <li>
                      <Icon name="check" size={14} /> 추론에 과학 개념
                    </li>
                  </ul>
                  <Button className="no-print" icon="refresh" pulse onClick={handleFeedback} disabled={completed}>
                    분석 피드백 받기
                  </Button>
                </section>
              )}

              {busy && (
                <section className="feedback-thinking panel" role="status" aria-live="polite">
                  <Lumi mood="thinking" size={120} />
                  <span className="eyebrow">루미가 읽는 중</span>
                  <h2>내 결론을 살펴보고 있어요.</h2>
                  <p>숫자와 단위, 과학 개념, 문장의 연결을 확인하는 중이에요.</p>
                  <div className="review-skeleton" aria-hidden="true">
                    {[90, 72, 82].map((width, index) => (
                      <span key={index} style={{ width: `${width}%` }} />
                    ))}
                  </div>
                </section>
              )}

              {feedback && !busy && (
                <section className={cn('feedback-card', !feedbackCurrent && 'is-stale')} aria-labelledby="feedback-title">
                  <div className="feedback-card__head">
                    <div>
                      <span className="eyebrow">루미의 분석 피드백</span>
                      <h2 id="feedback-title">분석 점수</h2>
                    </div>
                    <div className="feedback-score" aria-label={`분석 점수 ${feedback.analysisScore}점, 100점 만점`}>
                      <strong className="mono">{feedback.analysisScore}</strong>
                      <span>/100</span>
                    </div>
                  </div>

                  {!feedbackCurrent && (
                    <Notice tone="caution" title="내용이 바뀌었어요" className="feedback-stale-notice">
                      <p>수정한 내용을 반영하려면 다시 피드백을 받아 주세요.</p>
                    </Notice>
                  )}

                  <ReviewBubble mood="curious" compact>
                    <p>{feedback.feedback}</p>
                  </ReviewBubble>
                  <ReadAloudButton
                    label="분석 피드백 읽어 주기"
                    text={[
                      feedback.feedback,
                      ...feedback.strengths.map((item) => `잘한 점. ${item}`),
                      ...feedback.improvements.map((item) => `다음에 볼 점. ${item}`),
                    ].join(' ')}
                  />

                  <div className="feedback-lists">
                    <div className="feedback-list feedback-list--good">
                      <h3>
                        <Icon name="check" size={15} /> 잘한 점
                      </h3>
                      <ul>
                        {feedback.strengths.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="feedback-list feedback-list--improve">
                      <h3>
                        <Icon name="pencil" size={15} /> 다음에 볼 점
                      </h3>
                      <ul>
                        {feedback.improvements.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {feedback.rank && (
                    <div className="feedback-final">
                      <span>예상 최종 등급</span>
                      <RankBadge rank={feedback.rank} size="sm" />
                      {feedback.finalScore !== undefined && (
                        <span className="feedback-final__score mono">
                          설계 {session.designScore} · 분석 {feedback.analysisScore} →{' '}
                          {feedback.finalScore}점
                        </span>
                      )}
                    </div>
                  )}

                  <div className="feedback-actions">
                    <Button
                      variant="quiet"
                      size="sm"
                      icon="refresh"
                      onClick={handleFeedback}
                      disabled={completed}
                    >
                      다시 피드백
                    </Button>
                    <Button
                      iconRight="arrow-right"
                      pulse={feedbackCurrent && !completed}
                      aria-disabled={!feedbackCurrent || completed}
                      className={!feedbackCurrent || completed ? 'is-disabled' : undefined}
                      onClick={handleReport}
                    >
                      {completed ? '보고서 보기' : '보고서 완성'}
                    </Button>
                  </div>
                  {completed && session.report && (
                    <Link to={`/student/report/${session.id}`} className="text-link feedback-report-link">
                      완성된 보고서 열기 <Icon name="arrow-right" size={15} />
                    </Link>
                  )}
                </section>
              )}

              <section className="panel analysis-tips">
                <h2>분석할 때 스스로 묻기</h2>
                <ul>
                  <li>가장 큰 값과 작은 값은 무엇인가요?</li>
                  <li>조건이 커질수록 값은 늘었나요, 줄었나요?</li>
                  <li>그 변화를 설명할 과학 개념은 무엇인가요?</li>
                </ul>
              </section>
            </div>
          </aside>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
