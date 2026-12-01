import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { CLASSROOMS } from '../../data/studio';
import { StatusBadge } from '../../components/ui/Badges';
import { buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { formatShortDate } from '../../lib/utils';
import { teacherDesignPath } from '../../lib/routes';
import type { SessionStatus } from '../../types';

const STATUS_OPTIONS: { value: 'all' | SessionStatus; label: string }[] = [
  { value: 'all', label: '전체 상태' },
  { value: 'designing', label: '설계 중' },
  { value: 'reviewing', label: '검토 중' },
  { value: 'needs_revision', label: '수정 필요' },
  { value: 'approved', label: '시뮬레이션 승인' },
  { value: 'analyzing', label: '분석 중' },
  { value: 'report', label: '보고서 완성' },
];

export default function TeacherDesigns() {
  usePageTitle('학생 설계 검토');
  const { sessions, getTemplate } = useStudio();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | SessionStatus>('all');
  const [classroomId, setClassroomId] = useState('all');

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return sessions
      .filter((session) => {
        if (status !== 'all' && session.status !== status) return false;
        if (classroomId !== 'all' && session.classroomId !== classroomId) return false;
        if (!normalized) return true;
        const template = getTemplate(session.templateId);
        return (
          session.studentLabel.toLowerCase().includes(normalized) ||
          (template?.title.toLowerCase().includes(normalized) ?? false) ||
          session.design.question.toLowerCase().includes(normalized)
        );
      })
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [classroomId, getTemplate, query, sessions, status]);

  const classesWithSessions = CLASSROOMS.filter((classroom) =>
    sessions.some((session) => session.classroomId === classroom.id),
  );

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <header className="teacher-head">
          <div>
            <span className="eyebrow">설계 검토</span>
            <h1>학생 설계를 읽어 보세요.</h1>
            <p>
              루미의 검토 결과와 함께 학생의 질문, 가설, 변인, 절차, 안전을 한
              화면에서 확인할 수 있어요.
            </p>
          </div>
          <div className="teacher-head__actions">
            <span className="teacher-head__count">
              <strong className="mono">{filtered.length}</strong>개 설계
            </span>
            <Link to="/teacher/approvals" className={buttonClass({ variant: 'quiet', size: 'md' })}>
              <Icon name="shield" size={16} /> 실제 실험 승인
            </Link>
          </div>
        </header>

        <div className="teacher-filterbar">
          <div className="search-field">
            <label htmlFor="design-search" className="sr-only">
              학생 이름, 실험, 질문 검색
            </label>
            <Icon name="search" size={17} />
            <input
              id="design-search"
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="학생, 실험, 질문 검색"
              type="search"
            />
          </div>
          <div className="field field--inline">
            <label htmlFor="design-class" className="field__label">
              학급
            </label>
            <select
              id="design-class"
              className="select select--compact"
              value={classroomId}
              onChange={(event) => setClassroomId(event.target.value)}
            >
              <option value="all">전체</option>
              {(classesWithSessions.length ? classesWithSessions : CLASSROOMS).map((classroom) => (
                <option key={classroom.id} value={classroom.id}>
                  {classroom.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field field--inline">
            <label htmlFor="design-status" className="field__label">
              상태
            </label>
            <select
              id="design-status"
              className="select select--compact"
              value={status}
              onChange={(event) => setStatus(event.target.value as 'all' | SessionStatus)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state empty-state--teacher">
            <span className="empty-state__icon">
              <Icon name="notebook" size={26} />
            </span>
            <h2>{sessions.length ? '조건에 맞는 설계가 없어요.' : '아직 학생 설계가 없어요.'}</h2>
            <p>
              {sessions.length
                ? '검색어나 필터를 바꿔 보세요.'
                : '학생이 학급 코드로 입장해 설계를 시작하면 여기에 나타나요.'}
            </p>
            {!sessions.length && (
              <Link to="/teacher/templates" className={buttonClass({ variant: 'primary', pulse: true })}>
                템플릿 확인하기
              </Link>
            )}
          </div>
        ) : (
          <section className="panel design-list-panel" aria-labelledby="design-list-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">학생 노트</span>
                <h2 id="design-list-title">설계 목록</h2>
              </div>
              <span className="panel__tag">{filtered.length}건</span>
            </div>
            <div className="teacher-table-wrap" role="region" aria-label="학생 설계 목록" tabIndex={0}>
              <table className="teacher-table teacher-table--designs">
                <caption className="sr-only">학생 실험 설계 목록</caption>
                <thead>
                  <tr>
                    <th scope="col">학생</th>
                    <th scope="col">실험</th>
                    <th scope="col">상태</th>
                    <th scope="col">설계 점수</th>
                    <th scope="col">안전</th>
                    <th scope="col">최근 수정</th>
                    <th scope="col">
                      <span className="sr-only">열기</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((session) => {
                    const template = getTemplate(session.templateId);
                    const classroom = CLASSROOMS.find((item) => item.id === session.classroomId);
                    return (
                      <tr key={session.id}>
                        <th scope="row">
                          <span className="table-student">
                            <span className="avatar avatar--sm" aria-hidden="true">
                              {session.studentLabel.slice(0, 1)}
                            </span>
                            <span>
                              {session.studentLabel}
                              <small>{classroom?.name ?? session.classroomId}</small>
                            </span>
                          </span>
                        </th>
                        <td>
                          <span className="table-title">{template?.title ?? session.templateId}</span>
                          {session.teacherApprovalRequested && (
                            <span className="table-request">
                              <Icon name="mail" size={12} /> 실험 확인 요청
                            </span>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={session.status} />
                        </td>
                        <td className="mono">{session.designScore ?? '—'}</td>
                        <td>
                          {session.safetyFlags.length ? (
                            <span className="table-safety is-alert">
                              <Icon name="alert" size={14} /> {session.safetyFlags.length}
                            </span>
                          ) : (
                            <span className="table-safety">
                              <Icon name="check" size={14} /> 0
                            </span>
                          )}
                        </td>
                        <td>{formatShortDate(session.updatedAt)}</td>
                        <td>
                          <Link
                            to={teacherDesignPath(session.id)}
                            className="btn btn--quiet btn--sm"
                            aria-label={`${session.studentLabel}의 ${template?.title ?? '실험'} 설계 열기`}
                          >
                            열기 <Icon name="chevron-right" size={15} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <AppFooter />
    </div>
  );
}
