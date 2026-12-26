import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { CLASSROOMS, RUBRIC } from '../../data/studio';
import { StatusBadge } from '../../components/ui/Badges';
import { buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { Notice } from '../../components/ui/Feedback';
import { downloadCsv } from '../../lib/csv';
import { formatShortDate } from '../../lib/utils';
import { teacherDesignPath } from '../../lib/routes';
import type { RubricKey, SessionStatus } from '../../types';

const STATUS_GROUPS: { label: string; statuses: SessionStatus[]; tone: string }[] = [
  { label: '설계 중', statuses: ['designing', 'needs_revision'], tone: 'teal' },
  { label: '검토 중', statuses: ['reviewing'], tone: 'sun' },
  { label: '실험 승인', statuses: ['approved', 'running'], tone: 'orange' },
  { label: '분석 중', statuses: ['analyzing'], tone: 'blue' },
  { label: '보고서 완성', statuses: ['report'], tone: 'green' },
];

export default function TeacherDashboard() {
  usePageTitle('교사 대시보드');
  const { sessions, getTemplate, notify, teacher, mode, aiStatus } = useStudio();
  const [classroomId, setClassroomId] = useState('all');
  const classesWithSessions = CLASSROOMS.filter((classroom) =>
    sessions.some((session) => session.classroomId === classroom.id),
  );
  const filtered = useMemo(
    () =>
      sessions
        .filter((session) => classroomId === 'all' || session.classroomId === classroomId)
        .slice()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [classroomId, sessions],
  );

  const students = new Set(filtered.map((session) => session.studentUid)).size;
  const reportCount = filtered.filter((session) => session.status === 'report').length;
  const completion = filtered.length ? Math.round((reportCount / filtered.length) * 100) : 0;
  const designScores = filtered
    .map((session) => session.designScore)
    .filter((score): score is number => typeof score === 'number');
  const averageDesign = designScores.length
    ? Math.round(designScores.reduce((sum, score) => sum + score, 0) / designScores.length)
    : 0;
  const safetyFlagged = filtered.filter((session) => session.safetyFlags.length > 0);

  const reviewedSessions = filtered.filter((session) => session.reviews.length > 0).length;

  const variableMistakes = useMemo(() => {
    const counts = new Map<RubricKey, number>();
    for (const session of filtered) {
      const latest = session.reviews[session.reviews.length - 1];
      if (!latest) continue;
      for (const issue of latest.issues) {
        counts.set(issue.rubricItem, (counts.get(issue.rubricItem) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, count]) => ({
        label: RUBRIC.find((item) => item.key === key)?.label ?? key,
        count,
      }));
  }, [filtered]);

  const funnel = STATUS_GROUPS.map((group) => ({
    ...group,
    count: filtered.filter((session) => group.statuses.includes(session.status)).length,
  }));
  const maxFunnel = Math.max(1, ...funnel.map((item) => item.count));
  const recent = filtered.slice(0, 6);

  function handleCsv() {
    if (!filtered.length) {
      notify('내려받을 실험 기록이 아직 없어요.', 'caution');
      return;
    }
    const rows: (string | number | boolean)[][] = [
      [
        '학급',
        '학생',
        '실험',
        '상태',
        '설계 점수',
        '분석 점수',
        '최종 점수',
        '등급',
        '교사 승인',
        '최근 수정',
      ],
      ...filtered.map((session) => {
        const template = getTemplate(session.templateId);
        const classroom = CLASSROOMS.find((item) => item.id === session.classroomId);
        return [
          classroom?.name ?? session.classroomId,
          session.studentLabel,
          template?.title ?? session.templateId,
          session.status,
          session.designScore ?? '',
          session.analysisScore ?? '',
          session.finalScore ?? '',
          session.rank ?? '',
          session.teacherApproved ? '승인' : '미승인',
          session.updatedAt,
        ];
      }),
    ];
    downloadCsv(`실험설계-학급기록-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    notify('학급 실험 기록을 CSV로 내려받았어요.');
  }

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <header className="teacher-head">
          <div>
            <span className="eyebrow">교사 대시보드</span>
            <h1>{teacher ? '우리 반 실험 수업 현황' : '실험 수업 현황'}</h1>
            <p>
              학생의 설계 진행과 안전 플래그를 한눈에 봐요.{' '}
              {mode === 'server'
                ? '이 화면의 데이터는 스튜디오 서버에 저장된 학급 기록입니다.'
                : '이 화면의 데이터는 이 브라우저에 저장된 체험 기록입니다.'}
            </p>
          </div>
          <div className="teacher-head__actions">
            <div className="class-filter">
              <label htmlFor="class-filter-select">학급</label>
              <select
                id="class-filter-select"
                className="select select--compact"
                value={classroomId}
                onChange={(event) => setClassroomId(event.target.value)}
              >
                <option value="all">전체 학급</option>
                {(classesWithSessions.length ? classesWithSessions : CLASSROOMS).map((classroom) => (
                  <option key={classroom.id} value={classroom.id}>
                    {classroom.name} ({classroom.id})
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn--quiet btn--sm" onClick={handleCsv}>
              <Icon name="download" size={16} /> CSV
            </button>
            <Link
              to="/teacher/templates/new"
              className={buttonClass({ variant: 'primary', size: 'md', pulse: true })}
            >
              <Icon name="plus" size={17} /> 템플릿 만들기
            </Link>
          </div>
        </header>

        {mode === 'server' && aiStatus.mode === 'local' && (
          <Notice className="dashboard-key-notice" title="Gemini API 키를 연결하면 AI 멘토가 켜져요">
            <p>
              선생님의 키로 선택한 학급의 설계 검토와 힌트를 도와요. 연결하기 전에는
              규칙 기반 루미로 동작해요.
            </p>
            <Link
              to="/teacher/settings#ai-title"
              className={buttonClass({ variant: 'quiet', size: 'sm' })}
            >
              설정에서 키 연결하기
            </Link>
          </Notice>
        )}

        <section className="stat-grid" aria-label="학급 요약">
          <div className="stat-card">
            <span className="stat-card__icon stat-card__icon--teal">
              <Icon name="users" size={22} />
            </span>
            <div>
              <span className="stat-card__label">참여 학생</span>
              <strong className="stat-card__value mono">{students}</strong>
              <span className="stat-card__sub">
                {mode === 'server' ? '서버에 저장된 연구원' : '이 브라우저의 연구원'}
              </span>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-card__icon stat-card__icon--orange">
              <Icon name="notebook" size={22} />
            </span>
            <div>
              <span className="stat-card__label">보고서 완성률</span>
              <strong className="stat-card__value mono">{completion}%</strong>
              <span className="stat-card__sub">
                {reportCount}/{filtered.length}개 실험
              </span>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-card__icon stat-card__icon--blue">
              <Icon name="chart" size={22} />
            </span>
            <div>
              <span className="stat-card__label">평균 설계 점수</span>
              <strong className="stat-card__value mono">{designScores.length ? averageDesign : '—'}</strong>
              <span className="stat-card__sub">{designScores.length}개 검토 기준</span>
            </div>
          </div>
          <div className={`stat-card ${safetyFlagged.length ? 'stat-card--alert' : ''}`}>
            <span className="stat-card__icon stat-card__icon--red">
              <Icon name="shield" size={22} />
            </span>
            <div>
              <span className="stat-card__label">안전 플래그</span>
              <strong className="stat-card__value mono">{safetyFlagged.length}</strong>
              <span className="stat-card__sub">
                {safetyFlagged.length ? '확인이 필요한 설계' : '확인 필요 없음'}
              </span>
            </div>
          </div>
        </section>

        {filtered.length === 0 ? (
          <div className="teacher-empty">
            <div className="teacher-empty__copy">
              <span className="teacher-empty__icon">
                <Icon name="flask" size={28} />
              </span>
              <span className="eyebrow">첫 수업을 준비해요</span>
              <h2>아직 학생 기록이 없어요.</h2>
              <p>
                학생이 학급 코드로 입장해 실험을 설계하면 이 화면에 기록이
                쌓여요. 먼저 템플릿을 확인하거나, 학생 화면을 직접 체험해 볼
                수 있어요.
              </p>
              <div className="teacher-empty__actions">
                <Link to="/teacher/templates/new" className={buttonClass({ variant: 'primary', pulse: true })}>
                  <Icon name="plus" size={17} /> 첫 템플릿 만들기
                </Link>
                <Link to="/join" className={buttonClass({ variant: 'quiet' })}>
                  학생 체험 링크 열기
                </Link>
              </div>
            </div>
            <div className="teacher-empty__steps">
              <h3>수업 준비 순서</h3>
              <ol>
                <li>
                  <span className="mono">01</span> 학급 코드 확인하기
                </li>
                <li>
                  <span className="mono">02</span> 템플릿 배정 또는 만들기
                </li>
                <li>
                  <span className="mono">03</span> 학생 설계 검토하기
                </li>
                <li>
                  <span className="mono">04</span> 실제 실험 승인하기
                </li>
              </ol>
              <p>
                <Icon name="info" size={14} /> 체험 데이터는 서버로 전송되지
                않아요.
              </p>
            </div>
          </div>
        ) : (
          <div className="teacher-dashboard-grid">
            <div className="teacher-main-col">
              <section className="panel teacher-table-panel" aria-labelledby="recent-designs-title">
                <div className="panel__head">
                  <div>
                    <span className="eyebrow">최근 활동</span>
                    <h2 id="recent-designs-title">학생 설계</h2>
                  </div>
                  <Link to="/teacher/designs" className="text-link">
                    전체 보기 <Icon name="arrow-right" size={15} />
                  </Link>
                </div>
                <div className="teacher-table-wrap" role="region" aria-label="학생 설계 목록" tabIndex={0}>
                  <table className="teacher-table">
                    <caption className="sr-only">최근 학생 실험 설계 목록</caption>
                    <thead>
                      <tr>
                        <th scope="col">학생</th>
                        <th scope="col">실험</th>
                        <th scope="col">상태</th>
                        <th scope="col">설계</th>
                        <th scope="col">최근</th>
                        <th scope="col">
                          <span className="sr-only">열기</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((session) => {
                        const template = getTemplate(session.templateId);
                        return (
                          <tr key={session.id}>
                            <th scope="row">
                              <span className="table-student">
                                <span className="avatar avatar--sm" aria-hidden="true">
                                  {session.studentLabel.slice(0, 1)}
                                </span>
                                {session.studentLabel}
                              </span>
                            </th>
                            <td>{template?.title ?? session.templateId}</td>
                            <td>
                              <StatusBadge status={session.status} />
                            </td>
                            <td className="mono">{session.designScore ?? '—'}</td>
                            <td>{formatShortDate(session.updatedAt)}</td>
                            <td>
                              <Link
                                to={teacherDesignPath(session.id)}
                                className="icon-btn"
                                aria-label={`${session.studentLabel}의 설계 열기`}
                              >
                                <Icon name="chevron-right" size={18} />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel funnel-panel" aria-labelledby="funnel-title">
                <div className="panel__head">
                  <div>
                    <span className="eyebrow">수업 흐름</span>
                    <h2 id="funnel-title">실험이 어디까지 왔나요?</h2>
                  </div>
                  <span className="panel__tag">전체 {filtered.length}개</span>
                </div>
                <ul className="funnel">
                  {funnel.map((item) => (
                    <li key={item.label}>
                      <span className="funnel__label">{item.label}</span>
                      <div className={`funnel__track funnel__track--${item.tone}`}>
                        <span style={{ width: `${(item.count / maxFunnel) * 100}%` }} />
                      </div>
                      <span className="funnel__count mono">{item.count}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <aside className="teacher-side-col">
              <section className="panel mistakes-panel" aria-labelledby="mistakes-title">
                <div className="panel__head">
                  <div>
                    <span className="eyebrow">다음 수업에 활용</span>
                    <h2 id="mistakes-title">자주 걸린 부분</h2>
                  </div>
                </div>
                {variableMistakes.length ? (
                  <ul className="bar-list">
                    {variableMistakes.map((item) => (
                      <li key={item.label}>
                        <span>{item.label}</span>
                        <div className="bar-list__track">
                          <span
                            style={{
                              width: `${(item.count / Math.max(...variableMistakes.map((entry) => entry.count))) * 100}%`,
                            }}
                          />
                        </div>
                        <strong className="mono">{item.count}</strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="panel__empty">
                    {reviewedSessions > 0
                      ? '검토한 설계에서 걸린 부분이 없었어요. 지금은 변인과 데이터 계획이 잘 갖춰져 있어요.'
                      : '아직 검토된 설계가 없어요. 학생이 설계 검토를 받으면 자주 걸린 부분이 쌓입니다.'}
                  </p>
                )}
                {variableMistakes.length > 0 && (
                  <p className="panel__hint">
                    <Icon name="hint" size={14} /> 변인과 데이터 계획에서 막히는
                    경우가 많아요. 다음 수업에서 다시 짚어 보세요.
                  </p>
                )}
              </section>

              <section className="panel safety-panel" aria-labelledby="teacher-safety-title">
                <div className="panel__head">
                  <div>
                    <span className="eyebrow">안전 확인</span>
                    <h2 id="teacher-safety-title">안전 플래그</h2>
                  </div>
                  <span className={`safety-panel__count ${safetyFlagged.length ? 'is-alert' : ''}`}>
                    {safetyFlagged.length}
                  </span>
                </div>
                {safetyFlagged.length ? (
                  <ul className="safety-flag-list">
                    {safetyFlagged.map((session) => (
                      <li key={session.id}>
                        <Link to={teacherDesignPath(session.id)}>
                          <span>
                            <strong>{session.studentLabel}</strong>
                            <span>{session.safetyFlags.join(' · ')}</span>
                          </span>
                          <Icon name="chevron-right" size={17} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="panel__empty">
                    <Icon name="check" size={15} /> 현재 안전 플래그가 없어요.
                    실제 실험 승인 전에는 항상 안전 체크를 다시 확인하세요.
                  </p>
                )}
                <Link to="/teacher/approvals" className="text-link">
                  실제 실험 승인 목록 <Icon name="arrow-right" size={15} />
                </Link>
              </section>

              <section className="panel quick-links">
                <h2>바로가기</h2>
                <Link to="/teacher/templates">
                  <Icon name="templates" size={17} />
                  <span>템플릿 라이브러리</span>
                  <Icon name="arrow-right" size={15} />
                </Link>
                <Link to="/teacher/designs">
                  <Icon name="notebook" size={17} />
                  <span>학생 설계 검토</span>
                  <Icon name="arrow-right" size={15} />
                </Link>
                <Link to="/teacher/approvals">
                  <Icon name="shield" size={17} />
                  <span>실제 실험 승인</span>
                  <Icon name="arrow-right" size={15} />
                </Link>
                <Link to="/teacher/pilot">
                  <Icon name="chart" size={17} />
                  <span>파일럿 리포트</span>
                  <Icon name="arrow-right" size={15} />
                </Link>
              </section>
            </aside>
          </div>
        )}
      </main>
      <AppFooter />
    </div>
  );
}
