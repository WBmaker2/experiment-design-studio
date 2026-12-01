import { useEffect, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import type { DesignSession, ExperimentTemplate } from '../../types';
import { STEPS, STEP_GUIDES } from '../../data/studio';
import {
  designIsComplete,
  firstIncompleteStep,
  getHint,
  getStepState,
} from '../../lib/design';
import {
  DataPlanStep,
  HypothesisStep,
  ProcedureStep,
  QuestionStep,
  SafetyStep,
  VariablesStep,
} from '../../components/notebook/DesignSteps';
import { DesignProgress, StepRail } from '../../components/notebook/StepRail';
import { ReviewBubble } from '../../components/notebook/ReviewBubble';
import { ApprovalStamp } from '../../components/notebook/ApprovalStamp';
import { Button, buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/ui/Badges';
import { sessionActionLabel, sessionPath } from '../../lib/routes';

function clampStep(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(6, Math.max(1, Math.round(value)));
}

export default function DesignPage() {
  const { id } = useParams();
  const { student, getSession, getTemplate } = useStudio();
  const session = id ? getSession(id) : undefined;
  const template = session ? getTemplate(session.templateId) : undefined;
  usePageTitle(template ? `${template.title} 설계` : '설계 노트');

  if (!session || !template || session.studentUid !== student?.uid) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="notebook" size={26} />
            </span>
            <h1>설계 노트를 찾을 수 없어요.</h1>
            <p>주소가 바뀌었거나 다른 연구원의 노트일 수 있어요.</p>
            <Link to="/student" className={buttonClass({ variant: 'primary' })}>
              내 실험 목록으로
            </Link>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  return <DesignEditor key={session.id} session={session} template={template} />;
}

function DesignEditor({ session, template }: { session: DesignSession; template: ExperimentTemplate }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { updateDesign, submitForReview, addHint, notify } = useStudio();
  const step = clampStep(Number(searchParams.get('step') ?? '1'));
  const meta = STEPS[step - 1];
  const [draft, setDraft] = useState(session.design);
  const draftRef = useRef(draft);
  const timerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [hint, setHint] = useState('');
  const [hintCursor, setHintCursor] = useState(0);
  const [showExample, setShowExample] = useState(false);

  const locked = !['designing', 'needs_revision'].includes(session.status);
  const stepState = getStepState(draft, step);
  const allComplete = designIsComplete(draft);
  const guide = STEP_GUIDES[template.id]?.[step];

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    setHint('');
    setShowExample(false);
    setHintCursor(0);
  }, [step]);

  useEffect(() => {
    const timer = timerRef;
    const update = updateDesign;
    const sessionId = session.id;
    return () => {
      if (timer.current) {
        window.clearTimeout(timer.current);
        timer.current = null;
        update(sessionId, draftRef.current);
      }
    };
  }, [session.id, updateDesign]);

  function scheduleSave(next: typeof draft) {
    draftRef.current = next;
    setDraft(next);
    dirtyRef.current = true;
    setSaveState('saving');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      updateDesign(session.id, draftRef.current);
      timerRef.current = null;
      dirtyRef.current = false;
      setSaveState('saved');
    }, 500);
  }

  function flushSave(next?: typeof draft) {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const value = next ?? draftRef.current;
    if (dirtyRef.current || next) {
      updateDesign(session.id, value);
      dirtyRef.current = false;
    }
    setSaveState('saved');
  }

  function goToStep(nextStep: number) {
    flushSave();
    setSearchParams({ step: String(nextStep) }, { replace: false });
    window.scrollTo({ top: 0 });
  }

  async function handleNext() {
    if (!stepState.complete) {
      notify('이 단계의 빈칸을 모두 채워야 다음으로 갈 수 있어요.', 'caution');
      document.getElementById('step-requirements')?.focus();
      return;
    }
    if (step < 6) {
      goToStep(step + 1);
      return;
    }
    if (!allComplete) {
      const first = firstIncompleteStep(draft);
      notify(`${first}단계가 아직 비어 있어요. 먼저 채워 주세요.`, 'caution');
      goToStep(first);
      return;
    }
    flushSave();
    const submitted = await submitForReview(session.id);
    if (!submitted) return;
    notify('루미가 설계 노트를 읽고 있어요.', 'info');
    navigate(`/student/review/${session.id}`);
  }

  async function handleHint() {
    const serverHint = await addHint(session.id, step);
    const nextHint = serverHint || getHint(template.id, step, hintCursor);
    setHint(nextHint);
    setHintCursor((current) => current + 1);
  }

  if (locked) {
    const nextPath = sessionPath(session);
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="locked-notebook">
            <span className="locked-notebook__tape" aria-hidden="true" />
            <ApprovalStamp
              kind={session.status === 'needs_revision' ? 'revision' : session.status === 'report' ? 'report' : 'simulation'}
              date={session.updatedAt}
            />
            <span className="eyebrow">설계 노트 잠김</span>
            <h1>
              이 노트는 {session.status === 'reviewing' ? '루미가 검토 중이에요.' : '다음 단계로 넘어갔어요.'}
            </h1>
            <p>
              {session.status === 'reviewing'
                ? '검토가 끝나면 결과를 확인하고 다시 고칠 수 있어요.'
                : '승인된 설계는 시뮬레이션 실행을 위해 잠겨 있어요. 결과와 보고서는 언제든 다시 볼 수 있습니다.'}
            </p>
            <div className="locked-notebook__status">
              <StatusBadge status={session.status} />
              <span>{template.title}</span>
            </div>
            <div className="locked-notebook__actions">
              <Link to={nextPath} className={buttonClass({ variant: 'primary', size: 'lg', pulse: true })}>
                {sessionActionLabel(session.status)}
                <Icon name="arrow-right" size={18} />
              </Link>
              <Link to="/student" className="btn btn--quiet">
                실험 목록으로
              </Link>
            </div>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  return (
    <div className="page page--design">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container design-main">
        <div className="design-topbar">
          <Link to="/student" className="back-link">
            <Icon name="arrow-left" size={16} /> 실험 목록
          </Link>
          <div className="design-topbar__meta">
            <span className="design-topbar__title">{template.title}</span>
            <span className={`save-status ${saveState === 'saving' ? 'is-saving' : ''}`} role="status" aria-live="polite">
              <span className="save-status__dot" aria-hidden="true" />
              {saveState === 'saving' ? '저장 중…' : '자동 저장됨'}
            </span>
          </div>
        </div>

        <DesignProgress design={draft} />

        <div className="notebook">
          <aside className="notebook__aside">
            <StepRail current={step} design={draft} onSelect={goToStep} />
          </aside>

          <section className="notebook__main" aria-label="실험 설계 노트">
            <div className="notebook-page">
              <span className="notebook-page__tape" aria-hidden="true" />
              <header className="notebook-page__head">
                <div className="notebook-page__step">
                  <span>STEP</span>
                  <strong className="mono">{String(step).padStart(2, '0')}</strong>
                </div>
                <div className="notebook-page__heading">
                  <span className="eyebrow">
                    {step === 6 ? '마지막 점검' : `${meta.short} 설계`}
                  </span>
                  <h1>{meta.prompt}</h1>
                  <p>{meta.helper}</p>
                </div>
                <span className={`notebook-page__state ${stepState.complete ? 'is-complete' : ''}`}>
                  <Icon name={stepState.complete ? 'check' : 'pencil'} size={14} />
                  {stepState.complete ? '이 단계 완료' : '작성 중'}
                </span>
              </header>

              <div className="notebook-page__body">
                {step === 1 && <QuestionStep design={draft} template={template} onChange={scheduleSave} />}
                {step === 2 && <HypothesisStep design={draft} template={template} onChange={scheduleSave} />}
                {step === 3 && <VariablesStep design={draft} template={template} onChange={scheduleSave} />}
                {step === 4 && <ProcedureStep design={draft} template={template} onChange={scheduleSave} />}
                {step === 5 && <DataPlanStep design={draft} template={template} onChange={scheduleSave} />}
                {step === 6 && <SafetyStep design={draft} template={template} onChange={scheduleSave} />}

                <div className="notebook-tools">
                  <Button
                    variant="quiet"
                    size="sm"
                    icon="eye"
                    aria-expanded={showExample}
                    onClick={() => setShowExample((current) => !current)}
                  >
                    {showExample ? '예시 접기' : '예시 보기'}
                  </Button>
                  <Button variant="quiet" size="sm" icon="hint" onClick={handleHint}>
                    루미 힌트
                  </Button>
                </div>

                {showExample && guide && (
                  <div className="example-box">
                    <span className="example-box__label">
                      <Icon name="eye" size={15} /> 예시
                    </span>
                    <p>{guide.example}</p>
                    <span className="example-box__note">그대로 쓰기보다 내 실험에 맞게 바꿔 보세요.</span>
                  </div>
                )}

                {hint && (
                  <ReviewBubble mood="thinking">
                    <p>{hint}</p>
                  </ReviewBubble>
                )}

                {stepState.missing.length > 0 && (
                  <div className="step-requirements" id="step-requirements" tabIndex={-1} aria-live="polite">
                    <span className="step-requirements__title">
                      <Icon name="info" size={16} /> 다음으로 가려면 이렇게 채워요
                    </span>
                    <ul>
                      {stepState.missing.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {step === 6 && allComplete && (
                  <div className="ready-banner">
                    <span className="ready-banner__icon">
                      <Icon name="check" size={18} />
                    </span>
                    <div>
                      <strong>6단계를 모두 채웠어요.</strong>
                      <p>이제 루미의 검토를 받아 보세요. 점수와 고칠 점을 알려줘요.</p>
                    </div>
                  </div>
                )}
              </div>

              <footer className="notebook-foot">
                {step === 1 ? (
                  <Link to={`/student/briefing/${template.id}`} className="btn btn--quiet">
                    <Icon name="arrow-left" size={17} /> 브리핑으로
                  </Link>
                ) : (
                  <Button variant="quiet" icon="arrow-left" onClick={() => goToStep(step - 1)}>
                    이전
                  </Button>
                )}
                <div className="notebook-foot__right">
                  <span className="notebook-foot__hint">
                    {stepState.complete
                      ? allComplete
                        ? '모든 단계가 준비됐어요.'
                        : '이 단계는 완료됐어요.'
                      : '빈칸을 채우면 다음으로 갈 수 있어요.'}
                  </span>
                  <Button
                    variant="primary"
                    iconRight={step === 6 ? 'check' : 'arrow-right'}
                    pulse={step === 6 && allComplete}
                    aria-disabled={!stepState.complete}
                    className={!stepState.complete ? 'is-disabled' : undefined}
                    aria-describedby={stepState.missing.length ? 'step-requirements' : undefined}
                    onClick={handleNext}
                  >
                    {step === 6 ? '검토 받기' : meta.nextLabel}
                  </Button>
                </div>
              </footer>
            </div>

            <div className="notebook-tip">
              <LumiTip />
            </div>
          </section>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}

function LumiTip() {
  return (
    <div className="notebook-tip__body">
      <ReviewBubble mood="curious" compact name="루미의 메모">
        <p>
          설계는 한 번에 완벽할 필요 없어요. 검토를 받고 고치는 과정이 진짜
          실험가의 일이에요.
        </p>
      </ReviewBubble>
    </div>
  );
}
