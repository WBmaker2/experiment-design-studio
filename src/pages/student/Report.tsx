import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import type { DesignSession, ExperimentTemplate } from '../../types';
import { ReportPaper } from '../../components/report/ReportPaper';
import { ActualDataEntry } from '../../components/report/ActualDataEntry';
import { ApprovalStamp } from '../../components/notebook/ApprovalStamp';
import { RankBadge, StatusBadge } from '../../components/ui/Badges';
import { Button, buttonClass } from '../../components/ui/Button';
import { ReadAloudButton } from '../../components/ui/ReadAloudButton';
import { Icon } from '../../components/Icon';
import { useNavigate } from 'react-router-dom';
import { formatDate } from '../../lib/utils';
import { cn } from '../../lib/utils';

export default function ReportPage() {
  const { id } = useParams();
  const { student, getSession, getTemplate } = useStudio();
  const session = id ? getSession(id) : undefined;
  const template = session ? getTemplate(session.templateId) : undefined;
  usePageTitle(template ? `${template.title} 보고서` : '실험 보고서');

  if (!session || !template || session.studentUid !== student?.uid) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="notebook" size={26} />
            </span>
            <h1>보고서를 찾을 수 없어요.</h1>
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

  if (!session.report) {
    return (
      <div className="page">
        <StudentHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="review-gate">
            <Icon name="notebook" size={34} />
            <span className="eyebrow">보고서 준비 전</span>
            <h1>분석 피드백을 먼저 받아 주세요.</h1>
            <p>
              주장-근거-추론을 쓰고 루미의 피드백을 받으면, 그 내용으로 실험
              보고서를 완성할 수 있어요.
            </p>
            <div className="review-gate__status">
              <StatusBadge status={session.status} />
              <span>{template.title}</span>
            </div>
            <div className="review-gate__actions">
              <Link
                to={`/student/analysis/${session.id}`}
                className={buttonClass({ variant: 'primary', size: 'lg', pulse: true })}
              >
                분석으로 가기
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

  return (
    <ReportView
      key={session.id}
      session={session}
      template={template}
      classroomName={student?.classroomName ?? ''}
    />
  );
}

function ReportView({
  session,
  template,
  classroomName,
}: {
  session: DesignSession;
  template: ExperimentTemplate;
  classroomName: string;
}) {
  const { updateReflection, requestTeacherApproval, notify } = useStudio();
  const navigate = useNavigate();
  const report = session.report!;
  const [reflection, setReflection] = useState(report.reflection);
  const [reflectionSaved, setReflectionSaved] = useState(true);
  const rank = session.rank;

  function saveReflection(next = reflection) {
    updateReflection(session.id, next);
    setReflectionSaved(true);
    notify('성찰을 보고서에 저장했어요.');
  }

  return (
    <div className="page page--report">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container report-main">
        <div className="design-topbar no-print">
          <Link to="/student" className="back-link">
            <Icon name="arrow-left" size={16} /> 실험 목록
          </Link>
          <div className="design-topbar__meta">
            <span className="design-topbar__title">실험 보고서</span>
            <StatusBadge status={session.status} />
          </div>
        </div>

        <header className="report-hero no-print">
          <div>
            <span className="eyebrow">완성된 실험 노트</span>
            <h1>보고서가 완성됐어요.</h1>
            <p>
              인쇄해서 실험 노트에 붙이거나, 선생님께 실제 실험 확인을 요청해
              보세요. 보고서는 언제든 다시 볼 수 있어요.
            </p>
            <div className="report-hero__actions">
              <Button icon="print" onClick={() => window.print()}>
                보고서 인쇄
              </Button>
              <Link to="/student" className={buttonClass({ variant: 'quiet', size: 'md', pulse: true })}>
                다음 실험
                <Icon name="arrow-right" size={17} />
              </Link>
              {session.report && (
                <ReadAloudButton
                  label="보고서 읽어 주기"
                  text={[
                    session.report.title,
                    `질문. ${session.report.question}`,
                    `가설. ${session.report.hypothesis}`,
                    `주장. ${session.report.claim}`,
                    `근거. ${session.report.evidence}`,
                    `추론. ${session.report.reasoning}`,
                    session.report.reflection ? `성찰. ${session.report.reflection}` : '',
                  ].join(' ')}
                />
              )}
            </div>
          </div>
          <div className="report-hero__rank">
            <span className="eyebrow">이번 실험의 연구 등급</span>
            {rank ? <RankBadge rank={rank} size="lg" /> : <span className="muted">등급 계산 중</span>}
            <p>
              {rank === '수석 연구원'
                ? '실험 승인서에 금장 도장을 찍을 수 있어요.'
                : rank === '선임 연구원'
                  ? '변인을 정확히 다루고 데이터로 설명했어요.'
                  : '설계와 분석을 끝까지 완성했어요.'}
            </p>
          </div>
        </header>

        <div className="report-layout">
          <div className="report-layout__paper">
            <ReportPaper session={session} template={template} classroomName={classroomName} />
            <div className="report-print-note no-print">
              <Icon name="info" size={15} />
              인쇄 대화상자에서 “배경 그래픽”을 켜면 그래프와 도장이 더 잘 보여요.
            </div>
          </div>

          <aside className="report-side no-print">
            <section className="panel report-result">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">채점 기록</span>
                  <h2>이번 실험의 성장</h2>
                </div>
              </div>
              {rank && <RankBadge rank={rank} size="sm" />}
              <p className="report-result__note">
                이번 실험은 등급으로 확인해요. 점수는 선생님과 함께 보는 기록이에요.
                점수보다 “무엇을 고쳤는지”를 기억해요.
              </p>
              <details className="report-score-details">
                <summary>
                  점수와 근거 더 보기 <Icon name="chevron-down" size={15} />
                </summary>
                <dl className="report-score-list">
                  <div>
                    <dt>설계 점수</dt>
                    <dd className="mono">{session.designScore ?? '—'}/100</dd>
                  </div>
                  <div>
                    <dt>분석 점수</dt>
                    <dd className="mono">{session.analysisScore ?? '—'}/100</dd>
                  </div>
                  <div>
                    <dt>최종 점수</dt>
                    <dd className="mono">{session.finalScore ?? '—'}/100</dd>
                  </div>
                </dl>
                <ul>
                  <li>설계 점수는 질문·가설·변인·절차·데이터·안전의 합이에요.</li>
                  <li>분석 점수는 주장·근거·추론·명료성으로 계산해요.</li>
                  <li>모든 점수는 서버 규칙으로 계산하고, AI가 임의로 올리지 않아요.</li>
                </ul>
              </details>
            </section>

            <section className={cn('panel report-approval', session.teacherApproved && 'is-approved')}>
              <div className="panel__head">
                <div>
                  <span className="eyebrow">실제 실험</span>
                  <h2>선생님 확인</h2>
                </div>
                <span className="report-approval__icon">
                  <Icon name={session.teacherApproved ? 'stamp' : 'lock'} size={22} />
                </span>
              </div>
              {session.teacherApproved ? (
                <div className="report-approval__done">
                  <ApprovalStamp
                    kind="real"
                    date={session.updatedAt}
                    className="report-approval__stamp"
                  />
                  <p>
                    선생님이 실제 실험을 확인했어요. 교실에서 실험할 때도 학교
                    안전 지침을 따라 주세요.
                  </p>
                </div>
              ) : session.teacherApprovalRequested ? (
                <div className="report-approval__pending">
                  <span className="report-approval__pending-icon">
                    <Icon name="clock" size={20} />
                  </span>
                  <div>
                    <strong>선생님 확인을 기다리고 있어요.</strong>
                    <p>실제 실험은 선생님이 안전과 준비물을 확인한 뒤 승인해요.</p>
                  </div>
                </div>
              ) : (
                <>
                  <p>
                    이 보고서는 시뮬레이션 결과예요. 실제 교실 실험을 하려면
                    선생님의 확인이 필요해요.
                  </p>
                  <Button
                    icon="mail"
                    pulse
                    onClick={() => {
                      requestTeacherApproval(session.id);
                      notify('선생님께 실제 실험 확인을 요청했어요.', 'info');
                    }}
                  >
                    실제 실험 확인 요청
                  </Button>
                  <p className="report-approval__note">
                    <Icon name="shield" size={14} /> AI는 실제 실험을 승인하지
                    않아요. 교사만 승인할 수 있습니다.
                  </p>
                </>
              )}
              {session.teacherNote && (
                <div className="teacher-note">
                  <span className="teacher-note__label">
                    <Icon name="pencil" size={14} /> 선생님 메모
                  </span>
                  <p>{session.teacherNote}</p>
                </div>
              )}
              <p className="report-approval__date mono">
                보고서 완성 {formatDate(report.createdAt)}
              </p>
            </section>

            <section className="panel report-reflection">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">다음 실험을 위해</span>
                  <h2>성찰 쓰기</h2>
                </div>
                <Icon name="pencil" size={18} />
              </div>
              <label className="sr-only" htmlFor="report-reflection-input">
                다음 실험에서 해 보고 싶은 것
              </label>
              <textarea
                id="report-reflection-input"
                className="textarea"
                rows={4}
                value={reflection}
                onChange={(event) => {
                  setReflection(event.target.value);
                  setReflectionSaved(false);
                }}
                placeholder="예: 다음에는 날개 폭도 바꿔 보고 싶다."
              />
              <div className="report-reflection__actions">
                <span className="field__hint">
                  {reflectionSaved ? '저장됨' : '저장하지 않은 변경이 있어요.'}
                </span>
                <Button
                  size="sm"
                  variant="quiet"
                  icon="check"
                  aria-disabled={reflectionSaved}
                  className={reflectionSaved ? 'is-disabled' : undefined}
                  onClick={() => saveReflection()}
                >
                  성찰 저장
                </Button>
              </div>
            </section>

            <div className="report-side__links">
              <button
                type="button"
                className="text-link"
                onClick={() => navigate(`/student/archive`)}
              >
                <Icon name="notebook" size={15} /> 지난 실험 전체 보기
              </button>
              <button type="button" className="text-link" onClick={() => window.print()}>
                <Icon name="print" size={15} /> 보고서 인쇄
              </button>
            </div>
          </aside>
        </div>

        <div className="report-actual-wrap no-print" id="actual-data-entry">
          <ActualDataEntry session={session} template={template} />
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
