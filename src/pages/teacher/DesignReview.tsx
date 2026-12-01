import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { CLASSROOMS } from '../../data/studio';
import { DesignSummary } from '../../components/teacher/DesignSummary';
import { RubricList } from '../../components/notebook/RubricBar';
import { ApprovalStamp } from '../../components/notebook/ApprovalStamp';
import { SeverityBadge, StatusBadge } from '../../components/ui/Badges';
import { Button, buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { Notice } from '../../components/ui/Feedback';
import { Dialog } from '../../components/ui/Dialog';
import { formatDate, formatDateTime } from '../../lib/utils';

export default function TeacherDesignReview() {
  const { id } = useParams();
  const { sessions, getTemplate, notify, teacherApprove, saveTeacherNote, deleteSession } = useStudio();
  const session = sessions.find((item) => item.id === id);
  const template = session ? getTemplate(session.templateId) : undefined;
  usePageTitle(template ? `${template.title} 검토` : '학생 설계 검토');
  const navigate = useNavigate();
  const [note, setNote] = useState(session?.teacherNote ?? '');
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!session || !template) {
    return (
      <div className="page page--teacher">
        <TeacherHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="notebook" size={26} />
            </span>
            <h1>설계를 찾을 수 없어요.</h1>
            <p>학생이 삭제했거나 주소가 바뀌었을 수 있어요.</p>
            <Link to="/teacher/designs" className={buttonClass({ variant: 'primary' })}>
              설계 목록으로
            </Link>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  const classroom = CLASSROOMS.find((item) => item.id === session.classroomId);
  const latest = session.reviews[session.reviews.length - 1];

  async function handleApprove() {
    if (!session) return;
    const ok = await teacherApprove(session.id, true, note.trim());
    if (ok) notify(`${session.studentLabel} 학생의 실제 실험을 승인했어요.`);
  }

  async function handleReject() {
    if (!session) return;
    if (!note.trim()) {
      notify('반려할 때는 교사 메모에 이유를 남겨 주세요.', 'caution');
      return;
    }
    const ok = await teacherApprove(session.id, false, note.trim());
    if (ok) notify('실제 실험을 반려했어요. 학생에게 메모가 보입니다.', 'info');
  }

  function saveNote() {
    if (!session) return;
    saveTeacherNote(session.id, note.trim());
    notify('교사 메모를 저장했어요.');
  }

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <div className="builder-topbar">
          <Link to="/teacher/designs" className="back-link">
            <Icon name="arrow-left" size={16} /> 설계 목록
          </Link>
          <span className="teacher-detail__meta">
            최근 수정 {formatDateTime(session.updatedAt)}
          </span>
        </div>

        <header className="teacher-detail-head">
          <div className="teacher-detail-head__student">
            <span className="avatar avatar--lg" aria-hidden="true">
              {session.studentLabel.slice(0, 1)}
            </span>
            <div>
              <span className="eyebrow">
                {classroom?.name ?? session.classroomId} · {session.studentLabel}
              </span>
              <h1>{template.title}</h1>
              <p>학생이 설계한 실험 노트와 루미의 검토 결과를 확인하세요.</p>
            </div>
          </div>
          <div className="teacher-detail-head__status">
            <StatusBadge status={session.status} />
            {session.teacherApprovalRequested && (
              <span className="teacher-detail-head__request">
                <Icon name="mail" size={14} /> 실제 실험 확인 요청
              </span>
            )}
            {session.teacherApproved && (
              <span className="teacher-detail-head__approved">
                <Icon name="check" size={14} /> 실제 실험 승인됨
              </span>
            )}
            {session.actualData && (
              <span className="teacher-detail-head__approved">
                <Icon name="check" size={14} /> 실제 데이터 입력됨
              </span>
            )}
            {session.report && (
              <Link to={`/teacher/reports/${session.id}`} className="btn btn--quiet btn--sm">
                <Icon name="notebook" size={16} /> 보고서
              </Link>
            )}
          </div>
        </header>

        {session.safetyFlags.length > 0 && (
          <Notice
            tone="danger"
            title="안전 플래그가 있어요"
            icon={<Icon name="alert" size={19} />}
            className="teacher-alert"
          >
            <p>
              {session.safetyFlags.join(' · ')} — 실제 실험 승인 전에 학생과 함께
              해결해야 합니다. AI는 이 설계를 실제 실험으로 승인하지 않습니다.
            </p>
          </Notice>
        )}

        <div className="teacher-detail-grid">
          <div className="teacher-detail-main">
            <section className="panel teacher-note-panel" aria-labelledby="review-summary-title">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">검토 요약</span>
                  <h2 id="review-summary-title">루미의 검토</h2>
                </div>
                {latest ? (
                  <span className="review-total mono">{latest.total}/100</span>
                ) : (
                  <span className="panel__tag">검토 전</span>
                )}
              </div>
              {latest ? (
                <>
                  <div className="teacher-review-top">
                    <div>
                      <span className="teacher-review-label">다음 행동</span>
                      <p>{latest.nextAction}</p>
                    </div>
                    <span className="teacher-review-date">{formatDateTime(latest.createdAt)}</span>
                  </div>
                  <RubricList scores={latest.scores} showDescription={false} />
                  {latest.issues.length > 0 && (
                    <div className="teacher-issues">
                      <h3>검토 이슈 {latest.issues.length}개</h3>
                      <ul>
                        {latest.issues.map((issue) => (
                          <li key={issue.id}>
                            <div className="teacher-issue__head">
                              <SeverityBadge severity={issue.severity} />
                              <strong>{issue.title}</strong>
                              <span className="mono">{issue.step}단계</span>
                            </div>
                            <p className="teacher-issue__evidence">{issue.evidence}</p>
                            <p className="teacher-issue__question">
                              <Icon name="question" size={14} /> {issue.question}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="teacher-strengths">
                    <h3>
                      <Icon name="check" size={15} /> 잘한 점
                    </h3>
                    <ul>
                      {latest.strengths.map((strength) => (
                        <li key={strength}>{strength}</li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <p className="panel__empty">
                  학생이 아직 설계 검토를 받지 않았어요. 학생이 검토를 요청하면
                  루브릭과 이슈가 여기에 나타납니다.
                </p>
              )}
            </section>

            <section className="panel teacher-analysis-panel" aria-labelledby="teacher-analysis-title">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">분석</span>
                  <h2 id="teacher-analysis-title">주장-근거-추론</h2>
                </div>
                {session.analysisScore !== undefined && (
                  <span className="review-total mono">{session.analysisScore}/100</span>
                )}
              </div>
              {session.analysis ? (
                <>
                  <div className="teacher-cer">
                    <div>
                      <h3>주장</h3>
                      <p>{session.analysis.claim || '—'}</p>
                    </div>
                    <div>
                      <h3>근거</h3>
                      <p>{session.analysis.evidence || '—'}</p>
                    </div>
                    <div>
                      <h3>추론</h3>
                      <p>{session.analysis.reasoning || '—'}</p>
                    </div>
                  </div>
                  {session.analysis.feedback && (
                    <div className="teacher-feedback">
                      <h3>루미의 분석 피드백</h3>
                      <p>{session.analysis.feedback.feedback}</p>
                      <div>
                        <span className="mono">분석 {session.analysisScore}점</span>
                        {session.finalScore !== undefined && (
                          <span className="mono">최종 {session.finalScore}점</span>
                        )}
                        {session.rank && <span>{session.rank}</span>}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="panel__empty">아직 분석을 쓰지 않았어요.</p>
              )}
            </section>

            <section className="teacher-design-section" aria-labelledby="student-design-title">
              <div className="section-bar section-bar--compact">
                <div>
                  <span className="eyebrow">학생 노트</span>
                  <h2 id="student-design-title">6단계 설계</h2>
                </div>
                <span className="teacher-design-section__date">
                  만든 날 {formatDate(session.createdAt)}
                </span>
              </div>
              <DesignSummary session={session} template={template} />
            </section>
          </div>

          <aside className="teacher-detail-side">
            <section className="panel teacher-approval-panel" aria-labelledby="teacher-approval-title">
              <span className="panel__tape" aria-hidden="true" />
              <div className="panel__head">
                <div>
                  <span className="eyebrow">교사 확인</span>
                  <h2 id="teacher-approval-title">실제 실험 승인</h2>
                </div>
                <span className="teacher-approval__icon">
                  <Icon name="shield" size={22} />
                </span>
              </div>
              {session.teacherApproved ? (
                <div className="teacher-approval__approved">
                  <ApprovalStamp kind="real" date={session.updatedAt} className="teacher-approval__stamp" />
                  <p>실제 실험이 승인되어 있어요. 학교 안전 지침은 수업 당일 다시 확인해 주세요.</p>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={async () => {
                      const ok = await teacherApprove(session.id, false, note.trim());
                      if (ok) notify('실제 실험 승인을 취소했어요.', 'info');
                    }}
                  >
                    승인 취소
                  </Button>
                </div>
              ) : session.report ? (
                <>
                  <p>
                    보고서가 완성됐어요. 안전 수칙과 준비물을 확인한 뒤 실제
                    실험을 승인할 수 있어요.
                  </p>
                  <label className="sr-only" htmlFor="teacher-approval-note">
                    승인 또는 반려 메모
                  </label>
                  <textarea
                    id="teacher-approval-note"
                    className="textarea"
                    rows={3}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="학생에게 전할 메모 (반려 시 필수)"
                  />
                  <div className="teacher-approval__actions">
                    <Button
                      icon="check"
                      pulse={session.teacherApprovalRequested}
                      onClick={handleApprove}
                    >
                      실제 실험 승인
                    </Button>
                    <Button variant="quiet" icon="close" onClick={handleReject}>
                      반려
                    </Button>
                  </div>
                  <p className="teacher-approval__note">
                    <Icon name="lock" size={14} /> AI가 아니라 교사만 승인할 수
                    있어요.
                  </p>
                </>
              ) : (
                <p className="panel__empty">
                  <Icon name="clock" size={15} /> 학생이 보고서를 완성하면 실제
                  실험을 승인할 수 있어요.
                </p>
              )}
            </section>

            <section className="panel teacher-memo-panel" aria-labelledby="teacher-memo-title">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">교사 메모</span>
                  <h2 id="teacher-memo-title">다음 수업에 남길 말</h2>
                </div>
              </div>
              <label className="sr-only" htmlFor="teacher-note">
                교사 메모
              </label>
              <textarea
                id="teacher-note"
                className="textarea"
                rows={4}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="예: 변인 카드에서 높이를 통제한 점이 좋아요."
              />
              <Button variant="quiet" size="sm" icon="check" onClick={saveNote}>
                메모 저장
              </Button>
              {session.teacherNote && session.teacherNote !== note && (
                <p className="field__hint">저장된 메모와 다른 내용이에요.</p>
              )}
            </section>

            <section className="panel teacher-danger-zone">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">기록 관리</span>
                  <h2>학생 실험 기록</h2>
                </div>
              </div>
              <p>
                이 학생의 설계·리뷰·보고서를 삭제해요. 퇴장·전출 등 꼭 필요한
                경우에만 사용하고, 삭제 전에 보고서를 CSV나 인쇄로 보관하세요.
              </p>
              <Button variant="danger" size="sm" icon="trash" onClick={() => setDeleteOpen(true)}>
                실험 기록 삭제
              </Button>
            </section>

            <section className="panel teacher-safety-check">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">안전 점검</span>
                  <h2>승인 전 확인</h2>
                </div>
              </div>
              <ul>
                <li>
                  <Icon name="check" size={14} /> 모든 안전 수칙 동의
                </li>
                <li>
                  <Icon name="check" size={14} /> 준비물과 교실 환경 확인
                </li>
                <li>
                  <Icon name="check" size={14} /> 학교 안전 지침 확인
                </li>
              </ul>
              <p>
                <Icon name="info" size={14} /> 안전 플래그가 있으면 실제 실험을
                승인하지 마세요.
              </p>
            </section>
          </aside>
        </div>

        <Dialog
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          title={`${session.studentLabel} 학생의 기록을 삭제할까요?`}
          description="설계, 검토, 시뮬레이션, 분석, 보고서가 서버와 목록에서 사라져요. 되돌릴 수 없습니다."
          footer={
            <>
              <Button variant="quiet" onClick={() => setDeleteOpen(false)}>
                취소
              </Button>
              <Button
                variant="danger"
                icon="trash"
                onClick={async () => {
                  const ok = await deleteSession(session.id);
                  setDeleteOpen(false);
                  if (ok) {
                    notify('학생 실험 기록을 삭제했어요.', 'info');
                    navigate('/teacher/designs');
                  }
                }}
              >
                기록 삭제
              </Button>
            </>
          }
        >
          <div className="reset-warning">
            <Icon name="alert" size={22} />
            <p>삭제한 기록은 되돌릴 수 없어요. 필요한 보고서는 먼저 인쇄해 주세요.</p>
          </div>
        </Dialog>
      </main>
      <AppFooter />
    </div>
  );
}
