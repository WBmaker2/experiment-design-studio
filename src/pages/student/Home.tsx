import { Link } from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { DIFFICULTY_LABEL, GENERAL_SAFETY, GRADE_LABEL } from '../../data/studio';
import type { RankName, SimulationKind } from '../../types';
import { DifficultyBadge, RankBadge, StatusBadge, Tag } from '../../components/ui/Badges';
import { buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { Lumi } from '../../components/Lumi';
import { ExperimentIcon } from '../../components/ExperimentIcon';
import { sessionActionLabel, sessionPath } from '../../lib/routes';
import { formatShortDate } from '../../lib/utils';
import { templateIndependentLabel } from '../../lib/template';

const RANK_ORDER: Record<RankName, number> = {
  '신입 연구원': 1,
  연구원: 2,
  '선임 연구원': 3,
  '수석 연구원': 4,
};

function bestRank(sessions: ReturnType<typeof useStudio>['mySessions']): RankName | null {
  let best: RankName | null = null;
  for (const session of sessions) {
    if (!session.rank) continue;
    if (!best || RANK_ORDER[session.rank] > RANK_ORDER[best]) best = session.rank;
  }
  return best;
}

export default function StudentHome() {
  usePageTitle('오늘의 실험');
  const { student, mySessions, availableTemplates, classrooms, assignments, getTemplate } = useStudio();
  if (!student) return null;

  const classroom = classrooms.find((item) => item.id === student.classroomId);
  const grade = classroom?.grade;
  const ranked = [...availableTemplates].sort((a, b) => {
    const aMatch = a.gradeBand === grade ? 1 : 0;
    const bMatch = b.gradeBand === grade ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    if (a.isCustom !== b.isCustom) return a.isCustom ? 1 : -1;
    return 0;
  });
  const classAssignment = assignments.find((item) => item.classroomId === student.classroomId);
  const assignedTemplateIds = classAssignment?.templateIds ?? [];
  const inProgress = mySessions.filter((session) => session.status !== 'report');
  const complete = mySessions.filter((session) => session.status === 'report');
  const topRank = bestRank(mySessions);
  const today = new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());

  function templateKind(template: (typeof availableTemplates)[number]): SimulationKind {
    return template.simulation.kind;
  }

  return (
    <div className="page page--student">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container student-main">
        <header className="student-hero">
          <div className="student-hero__copy">
            <span className="eyebrow">
              {today} · {student.classroomName}
            </span>
            <h1>
              {student.name} 연구원님,
              <br />
              오늘은 무엇을 실험할까요?
            </h1>
            <p>
              질문을 만들고 변인을 통제하면, 루미가 설계를 검토해 줘요. 준비된
              템플릿에서 실험을 골라 보세요.
            </p>
          </div>
          <div className="researcher-card">
            <span className="researcher-card__tape" aria-hidden="true" />
            <div className="researcher-card__head">
              <span className="mono">RESEARCHER NOTE</span>
              <span className="researcher-card__hole" aria-hidden="true" />
            </div>
            <div className="researcher-card__identity">
              <span className="avatar avatar--xl" aria-hidden="true">
                {student.name.slice(0, 1)}
              </span>
              <div>
                <strong>{student.name}</strong>
                <span>{student.classroomName} · 과학 연구원</span>
              </div>
            </div>
            <dl className="researcher-card__stats">
              <div>
                <dt>설계한 실험</dt>
                <dd className="mono">{mySessions.length}</dd>
              </div>
              <div>
                <dt>완성한 보고서</dt>
                <dd className="mono">{complete.length}</dd>
              </div>
            </dl>
            <div className="researcher-card__rank">
              {topRank ? (
                <RankBadge rank={topRank} size="sm" />
              ) : (
                <span className="researcher-card__rank-empty">
                  <Icon name="stamp" size={16} /> 첫 등급을 기다리는 중
                </span>
              )}
            </div>
            <Lumi mood="approve" size={72} className="researcher-card__lumi" decorative />
          </div>
        </header>

        {inProgress.length > 0 && (
          <section className="continue-band" aria-labelledby="continue-title">
            <div className="continue-band__head">
              <div>
                <span className="eyebrow eyebrow--orange">이어서 하기</span>
                <h2 id="continue-title">쓰던 실험 노트가 열려 있어요.</h2>
              </div>
              <span className="continue-band__count mono">{inProgress.length}개</span>
            </div>
            <ul className="continue-list">
              {inProgress.slice(0, 3).map((session) => {
                const template = getTemplate(session.templateId);
                if (!template) return null;
                return (
                  <li className="continue-row" key={session.id}>
                    <span className="continue-row__icon" aria-hidden="true">
                      <ExperimentIcon kind={templateKind(template)} size={24} />
                    </span>
                    <div className="continue-row__copy">
                      <div className="continue-row__top">
                        <strong>{template.title}</strong>
                        <StatusBadge status={session.status} />
                      </div>
                      <span>
                        {formatShortDate(session.updatedAt)}에 저장
                        {session.designScore !== undefined && ` · 설계 ${session.designScore}점`}
                      </span>
                    </div>
                    <Link to={sessionPath(session)} className={buttonClass({ variant: 'ghost', size: 'sm' })}>
                      {sessionActionLabel(session.status)}
                      <Icon name="arrow-right" size={16} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="section-block" aria-labelledby="templates-title">
          <div className="section-bar">
            <div>
              <span className="eyebrow">실험 템플릿</span>
              <h2 id="templates-title">오늘의 실험을 골라 보세요.</h2>
            </div>
            <p className="section-bar__note">
              {assignedTemplateIds.length ? (
                <span className="assigned-note">
                  <Icon name="check" size={14} /> 선생님이 배정한 실험만 보여요.
                </span>
              ) : (
                <>
                  각 실험은 40분 수업 한 차시에 맞춰져 있어요.
                  <br />
                  모든 실험은 시뮬레이션으로 먼저 연습합니다.
                </>
              )}
            </p>
          </div>
          {ranked.length === 0 && (
            <div className="empty-state empty-state--compact">
              <span className="empty-state__icon">
                <Icon name="lock" size={22} />
              </span>
              <h3>아직 배정된 실험이 없어요.</h3>
              <p>선생님이 이번 수업에 쓸 실험을 배정하면 여기에 나타나요.</p>
            </div>
          )}
          <div className="template-grid">
            {ranked.map((template, index) => (
              <article className="template-card" key={template.id}>
                <span className="template-card__tab">{index === 0 ? '추천' : template.isCustom ? '우리 반' : '기본'}</span>
                <div className="template-card__head">
                  <span className="template-card__icon" aria-hidden="true">
                    <ExperimentIcon kind={templateKind(template)} size={32} />
                  </span>
                  <div className="template-card__tags">
                    <DifficultyBadge difficulty={template.difficulty} />
                    <Tag tone="paper" icon="clock">
                      {template.durationMinutes}분
                    </Tag>
                  </div>
                </div>
                <h3>{template.title}</h3>
                <p className="template-card__summary">{template.summary}</p>
                <dl className="template-card__variables">
                  <div>
                    <dt>바꾸는 것</dt>
                    <dd>
                      {template.simulation.independent.name}
                      <span className="mono"> {templateIndependentLabel(template)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>재는 것</dt>
                    <dd>
                      {template.simulation.dependent.name}
                      <span className="mono"> ({template.simulation.dependent.unit})</span>
                    </dd>
                  </div>
                </dl>
                <div className="template-card__foot">
                  <span className="template-card__meta">
                    {GRADE_LABEL[template.gradeBand]} · {DIFFICULTY_LABEL[template.difficulty]} · 안전{' '}
                    {template.safety.length + GENERAL_SAFETY.length}항목
                  </span>
                  <Link
                    to={`/student/briefing/${template.id}`}
                    className={buttonClass({
                      variant: index === 0 ? 'primary' : 'ghost',
                      size: 'sm',
                      pulse: index === 0,
                    })}
                  >
                    실험 선택
                    <Icon name="arrow-right" size={16} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="home-lower">
          <section className="panel panel--notes" aria-labelledby="recent-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">연구 노트</span>
                <h2 id="recent-title">최근 실험 기록</h2>
              </div>
              <Link to="/student/archive" className="text-link">
                전체 보기 <Icon name="arrow-right" size={15} />
              </Link>
            </div>
            {mySessions.length === 0 ? (
              <div className="empty-state empty-state--compact">
                <span className="empty-state__icon">
                  <Icon name="notebook" size={24} />
                </span>
                <h3>아직 펼친 노트가 없어요.</h3>
                <p>위에서 실험을 하나 골라 첫 설계를 시작해 보세요.</p>
              </div>
            ) : (
              <ul className="session-list">
                {mySessions.slice(0, 5).map((session) => {
                  const template = getTemplate(session.templateId);
                  if (!template) return null;
                  return (
                    <li key={session.id}>
                      <Link to={sessionPath(session)} className="session-row">
                        <span className="session-row__date mono">{formatShortDate(session.updatedAt)}</span>
                        <span className="session-row__title">
                          <strong>{template.title}</strong>
                          <span>
                            {GRADE_LABEL[template.gradeBand]} ·{' '}
                            {session.rank ?? (session.designScore ? '설계 검토 완료' : '설계 중')}
                          </span>
                        </span>
                        <StatusBadge status={session.status} />
                        <Icon name="chevron-right" size={18} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <aside className="home-side">
            <section className="panel panel--safety">
              <span className="panel__tape" aria-hidden="true" />
              <span className="panel__icon">
                <Icon name="shield" size={22} />
              </span>
              <h2>실제 실험은<br />선생님 승인 후에.</h2>
              <p>
                스튜디오의 실험은 시뮬레이션이에요. 실제 교실 실험은 설계 검토와
                안전 확인을 거쳐 선생님이 승인합니다.
              </p>
              <span className="panel__badge">
                <Icon name="lock" size={14} /> 교사 승인 필요
              </span>
            </section>
            <section className="panel panel--help">
              <h2>별명을 바꾸고 싶나요?</h2>
              <p>학급 코드나 별명을 바꾸려면 다시 입장하면 돼요. 지난 기록은 남아요.</p>
              <Link to="/join" className="text-link">
                입장 정보 바꾸기 <Icon name="arrow-right" size={15} />
              </Link>
            </section>
          </aside>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
