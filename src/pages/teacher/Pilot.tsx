import { useMemo, useState } from 'react';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { CLASSROOMS } from '../../data/studio';
import { computePilotMetrics } from '../../lib/pilot';
import { downloadCsv } from '../../lib/csv';
import { StatusBadge } from '../../components/ui/Badges';
import { buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { formatShortDate } from '../../lib/utils';
import { Link } from 'react-router-dom';

const FLOW = [
  ['5분', '템플릿 소개와 변인 복습', '브리핑 화면에서 독립·종속·통제변인을 함께 읽어요.'],
  ['10분', '질문·가설·변인 설계', '학생이 설계 노트 1~3단계를 채워요.'],
  ['10분', '절차·데이터·안전 점검', '4~6단계를 채우고 루미 힌트는 필요할 때만 사용해요.'],
  ['5분', '루미 검토와 수정', '검토를 받고 첫 번째 이슈부터 고쳐요.'],
  ['5분', '시뮬레이션 실행', '실험실에서 조건별 데이터를 확인해요.'],
  ['5분', 'CER 결론과 보고서', '주장-근거-추론을 쓰고 보고서를 완성해요.'],
];

const OBSERVE = [
  '학생이 독립변인과 통제변인을 구분하는가?',
  '가설의 “왜냐하면”에 과학 개념이 들어가는가?',
  '절차만 읽고 다른 학생이 재현할 수 있는가?',
  '데이터에 단위와 3회 반복이 있는가?',
  '루미 힌트가 정답 대신 질문을 주는가?',
  '40분 안에 보고서까지 도달하는가?',
];

const INTERVIEW = [
  '설계 검토 시간이 줄었나요?',
  '실제 실험 승인 흐름이 안전하다고 느꼈나요?',
  '다음 수업에 다시 사용할 의향이 있나요?',
  '학생이 가장 많이 막힌 변인은 무엇이었나요?',
];

export default function PilotPage() {
  usePageTitle('파일럿 리포트');
  const { sessions, getTemplate, notify } = useStudio();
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
  const metrics = useMemo(
    () => computePilotMetrics(filtered, 'all'),
    [filtered],
  );
  const smallSample = metrics.students > 0 && metrics.students < 30;
  const targetRows = [
    { label: '설계 완료율', value: metrics.completionRate, target: 80, unit: '%' },
    { label: '변인 정확도', value: metrics.variableAccuracy, target: 70, unit: '%' },
    { label: '가설 검증 가능성', value: metrics.hypothesisReady, target: 70, unit: '%' },
    { label: '절차 재현성', value: metrics.procedureReady, target: 70, unit: '%' },
    { label: '데이터 계획 완성도', value: metrics.dataReady, target: 70, unit: '%' },
    {
      label: '분석 점수 향상',
      value: metrics.analysisImprovement,
      target: 10,
      unit: '%p',
    },
  ];

  function downloadPilotCsv() {
    if (!filtered.length) {
      notify('아직 파일럿 기록이 없어요.', 'caution');
      return;
    }
    const rows: (string | number)[][] = [
      ['실험설계 스튜디오 파일럿 리포트'],
      ['학급', classroomId === 'all' ? '전체' : classroomId],
      ['생성일', new Date().toISOString().slice(0, 10)],
      [],
      ['지표', '값', '목표'],
      ...targetRows.map((row) => [
        row.label,
        row.value ?? '데이터 부족',
        `${row.target}${row.unit}`,
      ]),
      ['분석 평균', metrics.analysisAverage, 70],
      ['평균 소요 시간(분)', metrics.averageMinutes ?? '데이터 부족', ''],
      ['힌트 사용', metrics.hintsUsed, ''],
      ['안전 플래그', metrics.safetyFlags, '0'],
      [],
      [
        '학급',
        '학생',
        '실험',
        '상태',
        '설계 점수',
        '분석 점수',
        '힌트',
        '안전 플래그',
        '최근 수정',
      ],
    ];
    for (const session of filtered) {
      const classroom = CLASSROOMS.find((item) => item.id === session.classroomId);
      const template = getTemplate(session.templateId);
      rows.push([
        classroom?.name ?? session.classroomId,
        session.studentLabel,
        template?.title ?? session.templateId,
        session.status,
        session.designScore ?? '',
        session.analysisScore ?? '',
        session.hintsUsed,
        session.safetyFlags.join(' / '),
        session.updatedAt,
      ]);
    }
    downloadCsv(`실험설계-파일럿-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    notify('파일럿 리포트를 CSV로 내려받았어요.');
  }

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <header className="teacher-head">
          <div>
            <span className="eyebrow">파일럿 리포트</span>
            <h1>수업 지표를 한눈에 보세요.</h1>
            <p>
              설계 완료율, 변인 정확도, 가설·절차·데이터 계획, 분석 향상도를
              실제 학급 기록에서 계산해요. 표본이 작을 때는 참고용으로만 봐 주세요.
            </p>
          </div>
          <div className="teacher-head__actions">
            <div className="class-filter">
              <label htmlFor="pilot-class">학급</label>
              <select
                id="pilot-class"
                className="select select--compact"
                value={classroomId}
                onChange={(event) => setClassroomId(event.target.value)}
              >
                <option value="all">전체 학급</option>
                {(classesWithSessions.length ? classesWithSessions : CLASSROOMS).map((classroom) => (
                  <option key={classroom.id} value={classroom.id}>
                    {classroom.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn--quiet btn--sm" onClick={downloadPilotCsv}>
              <Icon name="download" size={16} /> 파일럿 CSV
            </button>
            <Link to="/teacher" className={buttonClass({ variant: 'quiet', size: 'md' })}>
              대시보드
            </Link>
          </div>
        </header>

        <div className="pilot-callout">
          <div>
            <span className="pilot-callout__label">
              <Icon name="info" size={15} /> 현재 표본
            </span>
            <strong className="mono">{metrics.students}명</strong>
            <span className="pilot-callout__text">
              {smallSample
                ? '실제 30명 파일럿 전이라 지표는 참고용이에요.'
                : '파일럿 기준 표본에 가까워졌어요. 수업 후 교사 인터뷰도 함께 기록하세요.'}
            </span>
          </div>
          <div className="pilot-callout__stats">
            <span>
              <strong className="mono">{metrics.totalSessions}</strong> 실험
            </span>
            <span>
              <strong className="mono">{metrics.reviews}</strong> 검토
            </span>
            <span>
              <strong className="mono">{metrics.hintsUsed}</strong> 힌트
            </span>
             <span>
              <strong className="mono">{metrics.safetyFlags}</strong> 안전 플래그
            </span>
          </div>
        </div>

        <section className="pilot-targets" aria-labelledby="pilot-targets-title">
          <div className="section-bar section-bar--compact">
            <div>
              <span className="eyebrow">성공 지표</span>
              <h2 id="pilot-targets-title">목표와 현재 값</h2>
            </div>
            <span className="section-bar__note">설계문서 16장의 파일럿 지표 기준</span>
          </div>
          <div className="pilot-metric-grid">
            {targetRows.map((row) => {
              const value = row.value;
              const pass = typeof value === 'number' && value >= row.target;
              return (
                <div className={`pilot-metric ${pass ? 'is-pass' : ''}`} key={row.label}>
                  <div className="pilot-metric__head">
                    <span>{row.label}</span>
                    <span className="pilot-metric__status">
                      {value === null || value === undefined
                        ? '데이터 부족'
                        : pass
                          ? '목표 달성'
                          : '조금 더'}
                    </span>
                  </div>
                  <strong className="pilot-metric__value mono">
                    {value === null || value === undefined ? '—' : `${value}${row.unit}`}
                  </strong>
                  <div className="pilot-metric__bar">
                    <span
                      style={{
                        width: `${Math.min(100, ((value ?? 0) / row.target) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="pilot-metric__target mono">목표 {row.target}{row.unit}</span>
                </div>
              );
            })}
          </div>
        </section>

        <div className="pilot-summary-grid">
          <section className="panel pilot-summary" aria-labelledby="pilot-summary-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">수업 요약</span>
                <h2 id="pilot-summary-title">분석·시간·안전</h2>
              </div>
            </div>
            <dl className="pilot-summary-list">
              <div>
                <dt>분석 평균</dt>
                <dd className="mono">{metrics.analysisAverage || '—'}/100</dd>
              </div>
              <div>
                <dt>학생별 분석 향상</dt>
                <dd className="mono">
                  {metrics.analysisImprovement === null
                    ? '데이터 부족'
                    : `${metrics.analysisImprovement > 0 ? '+' : ''}${metrics.analysisImprovement}%p`}
                </dd>
              </div>
              <div>
                <dt>평균 완료 시간</dt>
                <dd className="mono">
                  {metrics.averageMinutes === null
                    ? '데이터 부족'
                    : metrics.averageMinutes < 1
                      ? '1분 미만'
                      : `${metrics.averageMinutes}분`}
                </dd>
              </div>
              <div>
                <dt>안전 플래그</dt>
                <dd className={metrics.safetyFlags ? 'is-alert mono' : 'mono'}>
                  {metrics.safetyFlags}건
                </dd>
              </div>
            </dl>
            <Link to="/teacher/approvals" className="text-link">
              실제 실험 승인 확인 <Icon name="arrow-right" size={15} />
            </Link>
          </section>

          <section className="panel pilot-guide" aria-labelledby="pilot-guide-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">40분 수업 가이드</span>
                <h2 id="pilot-guide-title">파일럿 수업 흐름</h2>
              </div>
            </div>
            <ol className="pilot-flow">
              {FLOW.map(([time, title, body]) => (
                <li key={time + title}>
                  <span className="pilot-flow__time mono">{time}</span>
                  <div>
                    <strong>{title}</strong>
                    <p>{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="pilot-summary-grid">
          <section className="panel pilot-observe" aria-labelledby="pilot-observe-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">관찰 체크리스트</span>
                <h2 id="pilot-observe-title">수업 중에 볼 것</h2>
              </div>
            </div>
            <ul className="pilot-check-list">
              {OBSERVE.map((item) => (
                <li key={item}>
                  <Icon name="check" size={15} />
                  {item}
                </li>
              ))}
            </ul>
          </section>
          <section className="panel pilot-observe" aria-labelledby="pilot-interview-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">교사 인터뷰</span>
                <h2 id="pilot-interview-title">수업 후에 물어볼 것</h2>
              </div>
            </div>
            <ul className="pilot-check-list pilot-check-list--question">
              {INTERVIEW.map((item) => (
                <li key={item}>
                  <Icon name="question" size={15} />
                  {item}
                </li>
              ))}
            </ul>
            <p className="page-note">
              자세한 수업 대본과 개인정보 원칙은 <code>docs/PILOT_GUIDE.md</code>에
              정리되어 있어요.
            </p>
          </section>
        </div>

        <section className="panel pilot-sessions" aria-labelledby="pilot-sessions-title">
          <div className="panel__head">
            <div>
              <span className="eyebrow">원자료</span>
              <h2 id="pilot-sessions-title">학생별 기록</h2>
            </div>
            <span className="panel__tag">{filtered.length}건</span>
          </div>
          {filtered.length ? (
            <div className="teacher-table-wrap" role="region" aria-label="파일럿 학생 기록" tabIndex={0}>
              <table className="teacher-table">
                <caption className="sr-only">파일럿 학생별 설계·분석 기록</caption>
                <thead>
                  <tr>
                    <th scope="col">학생</th>
                    <th scope="col">실험</th>
                    <th scope="col">상태</th>
                    <th scope="col">설계</th>
                    <th scope="col">분석</th>
                    <th scope="col">힌트</th>
                    <th scope="col">안전</th>
                    <th scope="col">최근</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((session) => (
                    <tr key={session.id}>
                      <th scope="row">{session.studentLabel}</th>
                      <td>{getTemplate(session.templateId)?.title ?? session.templateId}</td>
                      <td>
                        <StatusBadge status={session.status} />
                      </td>
                      <td className="mono">{session.designScore ?? '—'}</td>
                      <td className="mono">{session.analysisScore ?? '—'}</td>
                      <td className="mono">{session.hintsUsed}</td>
                      <td className={session.safetyFlags.length ? 'table-safety is-alert' : 'table-safety'}>
                        {session.safetyFlags.length ? '확인' : '없음'}
                      </td>
                      <td>{formatShortDate(session.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state empty-state--compact">
              <span className="empty-state__icon">
                <Icon name="chart" size={23} />
              </span>
              <h3>아직 파일럿 기록이 없어요.</h3>
              <p>학생이 실험을 시작하고 설계 검토를 받으면 지표가 쌓입니다.</p>
            </div>
          )}
        </section>
      </main>
      <AppFooter />
    </div>
  );
}
