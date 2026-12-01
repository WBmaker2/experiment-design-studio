import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StudentHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { RankBadge, StatusBadge } from '../../components/ui/Badges';
import { buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { formatDate } from '../../lib/utils';
import { SIMULATION_KIND_LABEL } from '../../data/studio';
import { sessionActionLabel, sessionPath } from '../../lib/routes';
import type { SessionStatus } from '../../types';

const FILTERS = [
  { value: 'all', label: '전체' },
  { value: 'progress', label: '진행 중' },
  { value: 'complete', label: '완료' },
] as const;

type Filter = (typeof FILTERS)[number]['value'];

export default function Archive() {
  usePageTitle('지난 실험');
  const { mySessions, getTemplate, student, mode } = useStudio();
  const [filter, setFilter] = useState<Filter>('all');

  const filtered = mySessions.filter((session) => {
    if (filter === 'all') return true;
    if (filter === 'complete') return session.status === 'report';
    return session.status !== 'report';
  });
  const reports = mySessions.filter((session) => session.status === 'report').length;

  return (
    <div className="page page--archive">
      <StudentHeader />
      <main id="main" tabIndex={-1} className="container archive-main">
        <header className="page-head archive-head">
          <div>
            <span className="eyebrow">지난 실험</span>
            <h1>연구 노트 보관함</h1>
            <p>
              {student?.name ?? '연구원'}님이 설계한 실험을 모두 모았어요. 끝난
              실험도 다시 열어 보고서를 볼 수 있어요.
            </p>
          </div>
          <div className="archive-head__side">
            <span className="archive-head__count">
              <strong className="mono">{mySessions.length}</strong>권의 노트
              <small>완성한 보고서 {reports}개</small>
            </span>
            <Link to="/student" className={buttonClass({ variant: 'primary', size: 'md' })}>
              <Icon name="plus" size={17} /> 새 실험 시작
            </Link>
          </div>
        </header>

        <div className="archive-filter" role="group" aria-label="실험 기록 필터">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`archive-filter__btn ${filter === item.value ? 'is-active' : ''}`}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
              <span className="mono">
                {item.value === 'all'
                  ? mySessions.length
                  : item.value === 'complete'
                    ? reports
                    : mySessions.length - reports}
              </span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state empty-state--archive">
            <span className="empty-state__icon">
              <Icon name="notebook" size={28} />
            </span>
            <h2>{filter === 'all' ? '아직 실험 노트가 없어요.' : '해당하는 실험이 없어요.'}</h2>
            <p>
              {filter === 'all'
                ? '오늘의 실험에서 첫 번째 실험을 골라 보세요. 질문 하나면 시작할 수 있어요.'
                : '다른 필터를 골라 보거나 새 실험을 시작해 보세요.'}
            </p>
            <Link to="/student" className={buttonClass({ variant: 'primary', pulse: true })}>
              실험 고르기
            </Link>
          </div>
        ) : (
          <ul className="archive-grid">
            {filtered.map((session) => {
              const template = getTemplate(session.templateId);
              if (!template) return null;
              const progress = session.designScore
                ? `${session.designScore}점`
                : template.simulation.independent.name;
              return (
                <li className={`archive-card archive-card--${statusTone(session.status)}`} key={session.id}>
                  <span className="archive-card__tab" aria-hidden="true" />
                  <div className="archive-card__head">
                    <span className="archive-card__date">{formatDate(session.updatedAt)}</span>
                    <StatusBadge status={session.status} />
                  </div>
                  <span className="archive-card__grade">
                    {template.gradeBand}학년 · {SIMULATION_KIND_LABEL[template.simulation.kind]}
                  </span>
                  <h2>{template.title}</h2>
                  <p className="archive-card__question">
                    {session.design.question || template.questionExample}
                  </p>
                  <dl className="archive-card__meta">
                    <div>
                      <dt>설계 점수</dt>
                      <dd className="mono">{session.designScore ?? '—'}</dd>
                    </div>
                    <div>
                      <dt>분석 점수</dt>
                      <dd className="mono">{session.analysisScore ?? '—'}</dd>
                    </div>
                    <div>
                      <dt>등급</dt>
                      <dd>{session.rank ?? '—'}</dd>
                    </div>
                  </dl>
                  <div className="archive-card__foot">
                    {session.rank ? (
                      <RankBadge rank={session.rank} size="sm" />
                    ) : (
                      <span className="archive-card__progress">
                        <Icon name="pencil" size={14} /> {progress}
                      </span>
                    )}
                    <Link
                      to={sessionPath(session)}
                      className={buttonClass({ variant: 'ghost', size: 'sm' })}
                    >
                      {sessionActionLabel(session.status)}
                      <Icon name="arrow-right" size={15} />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="archive-footnote">
          <Icon name="shield" size={15} />
          <p>
            {mode === 'server'
              ? '실험 노트는 스튜디오 서버에 저장돼요. 로그인한 기기에서 이어서 볼 수 있습니다.'
              : '실험 노트는 이 브라우저에만 저장돼요. 같은 기기에서 이어서 볼 수 있습니다.'}
          </p>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}

function statusTone(status: SessionStatus): string {
  if (status === 'report') return 'complete';
  if (status === 'needs_revision') return 'revision';
  if (status === 'approved' || status === 'analyzing') return 'active';
  return 'draft';
}
