import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import type { DesignSession, ExperimentTemplate } from '../../types';
import { RUBRIC, STEPS } from '../../data/studio';
import { firstIncompleteStep, scoreToRank, stepForRubric } from '../../lib/design';
import { RubricList } from '../../components/notebook/RubricBar';
import { ApprovalStamp } from '../../components/notebook/ApprovalStamp';
import { ReviewBubble } from '../../components/notebook/ReviewBubble';
import { SeverityBadge, StatusBadge } from '../../components/ui/Badges';
import { Button, buttonClass } from '../../components/ui/Button';
import { ReadAloudButton } from '../../components/ui/ReadAloudButton';
import { Icon } from '../../components/Icon';
import { Lumi } from '../../components/Lumi';
import { formatDateTime } from '../../lib/utils';
import { sessionActionLabel, sessionPath } from '../../lib/routes';

export default function ReviewPage() {
  const { id } = useParams();
  const { student, getSession, getTemplate } = useStudio();
  const session = id ? getSession(id) : undefined;
  const template = session ? getTemplate(session.templateId) : undefined;
  usePageTitle(template ? `${template.title} 검토` : '설계 검토');

  if (!session || !template || session.studentUid !== student?.uid) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="notebook" size={26} />
            </span>
            <h1>검토 결과를 찾을 수 없어요.</h1>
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

  return <ReviewView key={session.id} session={session} template={template} />;
}

function ReviewView({ session, template }: { session: DesignSession; template: ExperimentTemplate }) {
  const { runReview, submitForReview, notify } = useStudio();
  const navigate = useNavigate();
  const latest = session.reviews[session.reviews.length - 1];
  const [busy, setBusy] = useState(session.status === 'reviewing');
  const triggerRef = useRef(false);
  const initialRunRef = useRef(false);

  useEffect(() => {
    const shouldRun = session.status === 'reviewing' || (!latest && session.status !== 'designing');
    if (!shouldRun || initialRunRef.current) return;
    initialRunRef.current = true;
    setBusy(true);
    runReview(session.id)
      .then((approved) => {
        notify(
          approved
            ? '검토가 끝났어요. 시뮬레이션 승인 기준을 통과했어요.'
            : '검토가 끝났어요. 고칠 점을 확인해 보세요.',
          approved ? 'success' : 'info',
        );
      })
      .finally(() => {
        setBusy(false);
        initialRunRef.current = false;
      });
  }, [latest, notify, runReview, session.id, session.status]);

  async function handleRerun() {
    if (triggerRef.current) return;
    triggerRef.current = true;
    setBusy(true);
    const approved = await runReview(session.id);
    setBusy(false);
    triggerRef.current = false;
    notify(
      approved ? '다시 검토했어요. 승인 기준을 통과했어요.' : '다시 검토했어요. 고칠 점을 확인해 보세요.',
      approved ? 'success' : 'info',
    );
  }

  if (session.status === 'designing' && !latest) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="review-gate">
            <Lumi mood="thinking" size={130} />
            <span className="eyebrow">아직 검토 전이에요</span>
            <h1>설계 노트를 먼저 완성해 주세요.</h1>
            <p>6단계를 모두 채우면 루미가 설계를 읽고 검토해 줘요.</p>
            <div className="review-gate__actions">
              <Link to={`/student/design/${session.id}`} className={buttonClass({ variant: 'primary', size: 'lg', pulse: true })}>
                설계 노트로 돌아가기
              </Link>
              <Button
                variant="quiet"
                onClick={async () => {
                  const ok = await submitForReview(session.id);
                  if (!ok) notify('검토 요청을 보내지 못했어요.', 'caution');
                }}
              >
                바로 검토 요청
              </Button>
            </div>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  if (busy || !latest || session.status === 'reviewing') {
    return <ReviewThinking template={template} />;
  }

  const approved = latest.status === 'ready';
  const rank = scoreToRank(latest.total);
  const issueCount = latest.issues.length;
  const fixStep = latest.issues[0]?.step ?? firstIncompleteStep(session.design);
  const statusPath = sessionPath(session);
  const isAdvancing = ['approved', 'analyzing', 'report'].includes(session.status);
  const circumference = 2 * Math.PI * 54;

  return (
    <div className="page page--review">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container review-main">
        <div className="design-topbar">
          <Link to="/student" className="back-link">
            <Icon name="arrow-left" size={16} /> 실험 목록
          </Link>
          <div className="design-topbar__meta">
            <span className="design-topbar__title">{template.title}</span>
            <StatusBadge status={session.status} />
          </div>
        </div>

        <header className="review-hero">
          <div className="review-hero__copy">
            <span className="eyebrow">루미의 설계 검토</span>
            <h1>
              {approved ? (
                <>
                  승인 기준을
                  <br />
                  통과했어요.
                </>
              ) : (
                <>
                  조금만 더
                  <br />
                  다듬어 볼까요?
                </>
              )}
            </h1>
            <p>{latest.nextAction}</p>
            <ReadAloudButton
              label="검토 결과 읽어 주기"
              text={[
                approved ? '승인 기준을 통과했어요.' : '조금만 더 다듬어 볼까요?',
                latest.nextAction,
                ...latest.strengths.map((item) => `잘한 점. ${item}`),
                ...latest.issues.map((item) => `고칠 점. ${item.title}. ${item.question}`),
              ].join(' ')}
            />
            <div className="review-hero__meta">
              <span>
                <Icon name="clock" size={15} /> {formatDateTime(latest.createdAt)} 검토
              </span>
              <span>
                <Icon name="notebook" size={15} /> {template.title}
              </span>
            </div>
            <div className="review-hero__legend" aria-label="검토 표시 안내">
              <span>
                <span className="dot dot--red" /> 꼭 고쳐요
              </span>
              <span>
                <span className="dot dot--orange" /> 고쳐 보아요
              </span>
              <span>
                <span className="dot dot--blue" /> 한 번 더
              </span>
            </div>
          </div>

          <div className="score-panel">
            <span className="score-panel__tape" aria-hidden="true" />
            <div className="score-panel__top">
              <span className="eyebrow">설계 점수</span>
              <span className="score-panel__max mono">100점 만점</span>
            </div>
            <div className="score-gauge">
              <svg viewBox="0 0 128 128" role="img" aria-label={`설계 점수 ${latest.total}점, 100점 만점`}>
                <circle cx="64" cy="64" r="54" fill="none" stroke="var(--paper-2)" strokeWidth="12" />
                <circle
                  className="score-gauge__value"
                  cx="64"
                  cy="64"
                  r="54"
                  fill="none"
                  stroke={approved ? 'var(--teal)' : 'var(--orange-deep)'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - latest.total / 100)}
                  transform="rotate(-90 64 64)"
                />
              </svg>
              <span className="score-gauge__number mono">{latest.total}</span>
            </div>
            <div className="score-panel__rank">
              <span>연구 등급</span>
              <strong>{rank}</strong>
            </div>
            <ApprovalStamp
              kind={approved ? 'simulation' : 'revision'}
              date={latest.createdAt}
              animate={approved}
              className="score-panel__stamp"
            />
            <div className="score-panel__summary">
              <span>
                <Icon name="alert" size={15} /> 고칠 점 <strong>{issueCount}</strong>개
              </span>
              <span>
                <Icon name="check" size={15} /> 잘한 점 <strong>{latest.strengths.length}</strong>개
              </span>
            </div>
            {approved ? (
              <Link
                to={statusPath}
                className={buttonClass({ variant: 'primary', size: 'lg', pulse: true, block: true })}
              >
                {sessionActionLabel(session.status)}
                <Icon name="arrow-right" size={18} />
              </Link>
            ) : (
              <div className="score-panel__actions">
                <Button
                  size="lg"
                  pulse
                  block
                  icon="pencil"
                  onClick={() => navigate(`/student/design/${session.id}?step=${fixStep}`)}
                >
                  수정하기
                </Button>
                <Button variant="quiet" size="sm" block icon="refresh" onClick={handleRerun}>
                  다시 검토
                </Button>
              </div>
            )}
            <p className="score-panel__note">
              점수는 스튜디오 규칙으로 계산하고, 루미는 근거와 질문을 덧붙여요.
            </p>
          </div>
        </header>

        <div className="review-grid">
          <div className="review-issues">
            <div className="section-bar section-bar--compact">
              <div>
                <span className="eyebrow">검토 노트</span>
                <h2>고칠 점 {issueCount}개</h2>
              </div>
              {isAdvancing && (
                <span className="review-approved-label">
                  <Icon name="check" size={15} /> 승인된 설계예요
                </span>
              )}
            </div>

            {latest.issues.length === 0 ? (
              <div className="review-clear">
                <span className="review-clear__icon">
                  <Icon name="check" size={24} />
                </span>
                <h3>루미가 꼭 고칠 곳을 찾지 못했어요.</h3>
                <p>이제 실험을 실행하고 데이터를 확인해 볼까요?</p>
              </div>
            ) : (
              <ol className="issue-list">
                {latest.issues.map((issue) => {
                  const rubric = RUBRIC.find((item) => item.key === issue.rubricItem);
                  return (
                    <li className={`issue-card issue-card--${issue.severity}`} key={issue.id}>
                      <div className="issue-card__head">
                        <SeverityBadge severity={issue.severity} />
                        <span className="issue-card__rubric">
                          {rubric?.label ?? issue.rubricItem} · {issue.step}단계
                        </span>
                      </div>
                      <h3>{issue.title}</h3>
                      {issue.evidence && (
                        <blockquote className="issue-evidence">
                          <span className="issue-evidence__label">내 설계에서</span>
                          <p>{issue.evidence}</p>
                        </blockquote>
                      )}
                      <ReviewBubble compact mood={issue.severity === 'critical' ? 'careful' : 'curious'}>
                        <p>{issue.question}</p>
                      </ReviewBubble>
                      {issue.example && (
                        <div className="issue-hint">
                          <Icon name="hint" size={16} />
                          <p>{issue.example}</p>
                        </div>
                      )}
                      {!isAdvancing && (
                        <button
                          type="button"
                          className="issue-card__fix"
                          onClick={() => navigate(`/student/design/${session.id}?step=${issue.step || stepForRubric(issue.rubricItem)}`)}
                        >
                          {issue.step}단계 고치러 가기
                          <Icon name="arrow-right" size={15} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            <section className="strengths-card" aria-labelledby="strengths-title">
              <div className="strengths-card__head">
                <span className="strengths-card__icon">
                  <Icon name="stamp" size={20} />
                </span>
                <div>
                  <span className="eyebrow">잘한 점</span>
                  <h2 id="strengths-title">여기는 그대로 두어요.</h2>
                </div>
              </div>
              <ul>
                {latest.strengths.map((strength) => (
                  <li key={strength}>
                    <Icon name="check" size={15} />
                    {strength}
                  </li>
                ))}
              </ul>
            </section>

            <div className="next-action-card">
              <span className="next-action-card__label">다음 행동</span>
              <p>{latest.nextAction}</p>
              {!approved && (
                <Button
                  size="md"
                  icon="pencil"
                  onClick={() => navigate(`/student/design/${session.id}?step=${fixStep}`)}
                >
                  {fixStep}단계부터 고치기
                </Button>
              )}
            </div>
          </div>

          <aside className="review-side">
            <section className="panel review-rubric" aria-labelledby="rubric-title">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">루브릭</span>
                  <h2 id="rubric-title">항목별 점수</h2>
                </div>
                <span className="review-rubric__total mono">{latest.total}/100</span>
              </div>
              <RubricList scores={latest.scores} />
              <p className="review-rubric__note">
                <Icon name="info" size={14} /> 점수는 참고용이에요. 어떤 질문을
                받았는지가 더 중요해요.
              </p>
            </section>

            <section className="panel review-meta-card">
              <h2>이 검토에 대하여</h2>
              <dl>
                <div>
                  <dt>검토자</dt>
                  <dd>루미 · 규칙 채점</dd>
                </div>
                <div>
                  <dt>검토 버전</dt>
                  <dd className="mono">{latest.promptVersion}</dd>
                </div>
                <div>
                  <dt>설계 단계</dt>
                  <dd>
                    {STEPS.map((item) => item.short).join(' · ')}
                  </dd>
                </div>
              </dl>
              <p>
                AI는 실제 실험을 승인하지 않아요. 시뮬레이션 승인도 규칙 검증을
                통과해야 합니다.
              </p>
            </section>

            {session.reviews.length > 1 && (
              <details className="review-history">
                <summary>
                  이전 검토 {session.reviews.length - 1}회 보기
                  <Icon name="chevron-down" size={16} />
                </summary>
                <ul>
                  {session.reviews
                    .slice(0, -1)
                    .reverse()
                    .map((review) => (
                      <li key={review.id}>
                        <span>{formatDateTime(review.createdAt)}</span>
                        <strong className="mono">{review.total}점</strong>
                        <span className={`review-history__status ${review.status === 'ready' ? 'is-ready' : ''}`}>
                          {review.status === 'ready' ? '승인' : '수정'}
                        </span>
                      </li>
                    ))}
                </ul>
              </details>
            )}
          </aside>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}

function ReviewThinking({ template }: { template: ExperimentTemplate }) {
  return (
    <div className="page page--review">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container review-main">
        <div className="review-thinking" role="status" aria-live="polite">
          <div className="review-thinking__lumi">
            <Lumi mood="thinking" size={170} />
            <span className="thinking-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </div>
          <span className="eyebrow">루미가 읽는 중</span>
          <h1>설계 노트를 한 줄씩 읽고 있어요.</h1>
          <p>
            {template.title}의 질문, 가설, 변인, 절차, 데이터, 안전을 확인하고
            있어요. 잠시만 기다려 주세요.
          </p>
          <div className="review-skeleton" aria-hidden="true">
            {[92, 76, 84, 60].map((width, index) => (
              <span key={index} style={{ width: `${width}%` }} />
            ))}
          </div>
          <span className="review-thinking__note">
            <Icon name="clock" size={14} /> 보통 2초 안에 끝나요.
          </span>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
