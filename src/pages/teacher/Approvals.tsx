import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { CLASSROOMS } from '../../data/studio';
import type { DesignSession, ExperimentTemplate } from '../../types';
import { StatusBadge } from '../../components/ui/Badges';
import { ApprovalStamp } from '../../components/notebook/ApprovalStamp';
import { Button, buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { formatDate } from '../../lib/utils';
import { teacherDesignPath } from '../../lib/routes';

type Filter = 'requested' | 'all' | 'approved';

export default function TeacherApprovals() {
  usePageTitle('실제 실험 승인');
  const { sessions, getTemplate, notify, teacherApprove } = useStudio();
  const [filter, setFilter] = useState<Filter>('requested');
  const relevant = sessions
    .filter((session) => session.report || session.teacherApprovalRequested)
    .sort((a, b) => {
      if (a.teacherApprovalRequested !== b.teacherApprovalRequested) {
        return a.teacherApprovalRequested ? -1 : 1;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  const filtered = relevant.filter((session) => {
    if (filter === 'requested') return session.teacherApprovalRequested;
    if (filter === 'approved') return session.teacherApproved;
    return true;
  });
  const requested = relevant.filter((session) => session.teacherApprovalRequested);
  const approved = relevant.filter((session) => session.teacherApproved);

  async function handleApprove(session: DesignSession, note: string) {
    const ok = await teacherApprove(session.id, true, note);
    if (ok) notify(`${session.studentLabel} 학생의 실제 실험을 승인했어요.`);
  }

  async function handleReject(session: DesignSession, note: string) {
    if (!note.trim()) {
      notify('반려 사유를 메모에 남겨 주세요.', 'caution');
      return;
    }
    const ok = await teacherApprove(session.id, false, note);
    if (ok) notify('실제 실험을 반려했어요. 학생에게 메모가 보입니다.', 'info');
  }

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <header className="teacher-head">
          <div>
            <span className="eyebrow">실제 실험 승인</span>
            <h1>안전을 확인하고 승인하세요.</h1>
            <p>
              시뮬레이션 승인과 실제 실험 승인은 달라요. 학생의 보고서와 안전
              점검을 확인한 뒤 교사가 직접 결정합니다.
            </p>
          </div>
          <div className="teacher-head__actions">
            <span className="teacher-head__count">
              <strong className="mono">{requested.length}</strong>건 확인 대기
            </span>
            <Link to="/teacher/designs" className={buttonClass({ variant: 'quiet', size: 'md' })}>
              <Icon name="notebook" size={16} /> 설계 검토
            </Link>
          </div>
        </header>

        <div className="approval-summary">
          <div className="approval-summary__stat">
            <span>확인 대기</span>
            <strong className="mono">{requested.length}</strong>
          </div>
          <div className="approval-summary__stat">
            <span>승인 완료</span>
            <strong className="mono">{approved.length}</strong>
          </div>
          <div className="approval-summary__stat">
            <span>보고서 완성</span>
            <strong className="mono">{relevant.length}</strong>
          </div>
          <p>
            <Icon name="shield" size={16} /> AI는 실제 실험을 승인하지 않습니다.
            승인 권한은 교사에게만 있어요.
          </p>
        </div>

        <div className="archive-filter" role="group" aria-label="승인 목록 필터">
          {[
            { value: 'requested' as const, label: '확인 요청', count: requested.length },
            { value: 'all' as const, label: '전체', count: relevant.length },
            { value: 'approved' as const, label: '승인 완료', count: approved.length },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              className={`archive-filter__btn ${filter === item.value ? 'is-active' : ''}`}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
              <span className="mono">{item.count}</span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state empty-state--teacher">
            <span className="empty-state__icon">
              <Icon name="shield" size={28} />
            </span>
            <h2>
              {filter === 'requested'
                ? '확인을 기다리는 요청이 없어요.'
                : filter === 'approved'
                  ? '아직 승인한 실제 실험이 없어요.'
                  : '아직 승인할 보고서가 없어요.'}
            </h2>
            <p>
              학생이 보고서를 완성하고 실제 실험 확인을 요청하면 이곳에
              나타납니다. 그동안 설계 검토에서 안전 플래그를 확인해 보세요.
            </p>
            <div className="empty-state__actions">
              <Link to="/teacher/designs" className={buttonClass({ variant: 'primary' })}>
                설계 검토로 가기
              </Link>
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => setFilter('all')}
              >
                전체 보고서 보기
              </button>
            </div>
          </div>
        ) : (
          <ul className="approval-list">
            {filtered.map((session, index) => {
              const template = getTemplate(session.templateId);
              if (!template) return null;
              return (
                <ApprovalCard
                  key={session.id}
                  session={session}
                  template={template}
                  pulse={filter === 'requested' && index === 0}
                  onApprove={(note) => handleApprove(session, note)}
                  onReject={(note) => handleReject(session, note)}
                />
              );
            })}
          </ul>
        )}
      </main>
      <AppFooter />
    </div>
  );
}

function ApprovalCard({
  session,
  template,
  pulse,
  onApprove,
  onReject,
}: {
  session: DesignSession;
  template: ExperimentTemplate;
  pulse: boolean;
  onApprove: (note: string) => void;
  onReject: (note: string) => void;
}) {
  const { notify, teacherApprove } = useStudio();
  const [note, setNote] = useState(session.teacherNote);
  const [openReport, setOpenReport] = useState(false);
  const classroom = CLASSROOMS.find((item) => item.id === session.classroomId);

  return (
    <li className={`approval-card ${session.teacherApproved ? 'is-approved' : ''}`}>
      <div className="approval-card__main">
        <div className="approval-card__head">
          <span className="avatar" aria-hidden="true">
            {session.studentLabel.slice(0, 1)}
          </span>
          <div>
            <span className="eyebrow">
              {classroom?.name ?? session.classroomId} · {session.studentLabel}
            </span>
            <h2>{template.title}</h2>
          </div>
          <div className="approval-card__status">
            <StatusBadge status={session.status} />
            {session.teacherApprovalRequested && (
              <span className="approval-requested">
                <Icon name="mail" size={13} /> 확인 요청
              </span>
            )}
            {session.teacherApproved && (
              <span className="approval-done">
                <Icon name="check" size={13} /> 실제 실험 승인
              </span>
            )}
          </div>
        </div>

        <dl className="approval-card__meta">
          <div>
            <dt>보고서 완성</dt>
            <dd>{session.report ? formatDate(session.report.createdAt) : '—'}</dd>
          </div>
          <div>
            <dt>설계 점수</dt>
            <dd className="mono">{session.designScore ?? '—'}</dd>
          </div>
          <div>
            <dt>분석 점수</dt>
            <dd className="mono">{session.analysisScore ?? '—'}</dd>
          </div>
          <div>
            <dt>안전 플래그</dt>
            <dd className={session.safetyFlags.length ? 'approval-card__alert' : ''}>
              {session.safetyFlags.length ? session.safetyFlags.join(' · ') : '없음'}
            </dd>
          </div>
        </dl>

        {session.safetyFlags.length > 0 && (
          <div className="approval-card__warning" role="alert">
            <Icon name="alert" size={17} />
            <p>
              안전 플래그가 있는 설계예요. 학생과 문제를 해결하기 전에는 실제
              실험을 승인하지 마세요.
            </p>
          </div>
        )}

        {session.report && (
          <div className="approval-card__report">
            <button
              type="button"
              className="text-link"
              aria-expanded={openReport}
              onClick={() => setOpenReport((current) => !current)}
            >
              <Icon name="eye" size={15} /> 보고서 미리 보기
              <Icon name={openReport ? 'chevron-up' : 'chevron-down'} size={15} />
            </button>
            {openReport && (
              <div className="approval-card__report-body">
                <div>
                  <h3>주장</h3>
                  <p>{session.report.claim}</p>
                </div>
                <div>
                  <h3>근거</h3>
                  <p>{session.report.evidence}</p>
                </div>
                <div>
                  <h3>추론</h3>
                  <p>{session.report.reasoning}</p>
                </div>
                <div>
                  <h3>성찰</h3>
                  <p>{session.report.reflection || '—'}</p>
                </div>
                <Link to={`/teacher/reports/${session.id}`} className="text-link">
                  전체 보고서 열기 <Icon name="arrow-right" size={15} />
                </Link>
              </div>
            )}
          </div>
        )}

        {!session.report && (
          <p className="approval-card__no-report">
            <Icon name="clock" size={15} /> 보고서가 아직 완성되지 않았어요.
          </p>
        )}

        <div className="approval-card__links">
          <Link to={teacherDesignPath(session.id)} className="text-link">
            <Icon name="notebook" size={15} /> 설계·검토 기록 보기
          </Link>
          {session.report && (
            <Link to={`/teacher/reports/${session.id}`} className="text-link">
              <Icon name="print" size={15} /> 보고서 보기
            </Link>
          )}
        </div>
      </div>

      <aside className="approval-card__side">
        {session.teacherApproved ? (
          <div className="approval-card__stamp-wrap">
            <ApprovalStamp kind="real" date={session.updatedAt} />
            <p>선생님이 실제 실험을 승인했어요.</p>
            {session.teacherNote && (
              <div className="teacher-note">
                <span className="teacher-note__label">
                  <Icon name="pencil" size={13} /> 교사 메모
                </span>
                <p>{session.teacherNote}</p>
              </div>
            )}
            <Button
              variant="quiet"
              size="sm"
              onClick={async () => {
                const ok = await teacherApprove(session.id, false, note);
                if (ok) notify('실제 실험 승인을 취소했어요.', 'info');
              }}
            >
              승인 취소
            </Button>
          </div>
        ) : session.report ? (
          <>
            <label className="field__label" htmlFor={`approval-note-${session.id}`}>
              교사 메모
            </label>
            <textarea
              id={`approval-note-${session.id}`}
              className="textarea textarea--compact"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="학생에게 전할 메모 (반려 시 필수)"
            />
            <div className="approval-card__actions">
              <Button pulse={pulse} icon="check" onClick={() => onApprove(note.trim())}>
                실제 실험 승인
              </Button>
              <Button variant="quiet" icon="close" onClick={() => onReject(note.trim())}>
                반려
              </Button>
            </div>
            <p className="approval-card__hint">
              <Icon name="lock" size={13} /> 승인은 교사만 할 수 있어요.
            </p>
          </>
        ) : (
          <p className="panel__empty">보고서 완성 후 승인할 수 있어요.</p>
        )}
      </aside>
    </li>
  );
}
