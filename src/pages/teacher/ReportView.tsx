import { Link, useParams } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { CLASSROOMS } from '../../data/studio';
import { ReportPaper } from '../../components/report/ReportPaper';
import { RubricList } from '../../components/notebook/RubricBar';
import { StatusBadge } from '../../components/ui/Badges';
import { Button, buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { teacherDesignPath } from '../../lib/routes';

export default function TeacherReportView() {
  const { id } = useParams();
  const { sessions, getTemplate } = useStudio();
  const session = sessions.find((item) => item.id === id);
  const template = session ? getTemplate(session.templateId) : undefined;
  usePageTitle(template ? `${template.title} 보고서` : '학생 보고서');

  if (!session || !template || !session.report) {
    return (
      <div className="page page--teacher">
        <TeacherHeader />
        <main id="main" tabIndex={-1} className="container simple-main">
          <div className="empty-state">
            <span className="empty-state__icon">
              <Icon name="notebook" size={26} />
            </span>
            <h1>보고서를 찾을 수 없어요.</h1>
            <p>학생이 아직 보고서를 완성하지 않았거나 기록이 삭제되었어요.</p>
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
  const feedback = session.analysis?.feedback;

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main report-main">
        <div className="builder-topbar no-print">
          <Link to={teacherDesignPath(session.id)} className="back-link">
            <Icon name="arrow-left" size={16} /> 설계 검토
          </Link>
          <div className="teacher-report-actions">
            <StatusBadge status={session.status} />
            {session.teacherApproved && (
              <span className="teacher-detail-head__approved">
                <Icon name="check" size={14} /> 실제 실험 승인
              </span>
            )}
            <Button size="sm" icon="print" onClick={() => window.print()}>
              인쇄
            </Button>
          </div>
        </div>

        <header className="teacher-report-head no-print">
          <div>
            <span className="eyebrow">
              {classroom?.name ?? session.classroomId} · {session.studentLabel}
            </span>
            <h1>학생 실험 보고서</h1>
            <p>
              인쇄용 보고서와 채점 근거를 함께 볼 수 있어요. 실제 실험 승인은
              설계 검토 화면에서 결정합니다.
            </p>
          </div>
          <Link to={teacherDesignPath(session.id)} className={buttonClass({ variant: 'quiet', size: 'md' })}>
            설계·승인 관리 <Icon name="arrow-right" size={16} />
          </Link>
        </header>

        <div className="report-layout report-layout--teacher">
          <div className="report-layout__paper">
            <ReportPaper
              session={session}
              template={template}
              classroomName={classroom?.name ?? session.classroomId}
            />
          </div>

          <aside className="report-side no-print">
            <section className="panel report-result">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">채점 근거</span>
                  <h2>학생 기록</h2>
                </div>
              </div>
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
                <div>
                  <dt>연구 등급</dt>
                  <dd>{session.rank ?? '—'}</dd>
                </div>
              </dl>
              {session.teacherNote && (
                <div className="teacher-note">
                  <span className="teacher-note__label">
                    <Icon name="pencil" size={13} /> 교사 메모
                  </span>
                  <p>{session.teacherNote}</p>
                </div>
              )}
            </section>

            {latest && (
              <section className="panel teacher-report-rubric" aria-labelledby="teacher-rubric-title">
                <div className="panel__head">
                  <div>
                    <span className="eyebrow">설계 루브릭</span>
                    <h2 id="teacher-rubric-title">항목별 점수</h2>
                  </div>
                  <span className="review-total mono">{latest.total}/100</span>
                </div>
                <RubricList scores={latest.scores} />
              </section>
            )}

            {feedback && (
              <section className="panel teacher-report-feedback" aria-labelledby="teacher-feedback-title">
                <div className="panel__head">
                  <div>
                    <span className="eyebrow">분석 피드백</span>
                    <h2 id="teacher-feedback-title">루미의 코멘트</h2>
                  </div>
                </div>
                <p className="teacher-report-feedback__text">{feedback.feedback}</p>
                <div className="feedback-list feedback-list--good">
                  <h3>
                    <Icon name="check" size={15} /> 강점
                  </h3>
                  <ul>
                    {feedback.strengths.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="feedback-list feedback-list--improve">
                  <h3>
                    <Icon name="pencil" size={15} /> 개선점
                  </h3>
                  <ul>
                    {feedback.improvements.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </section>
            )}
          </aside>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
