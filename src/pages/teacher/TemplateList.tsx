import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { Button } from '../../components/ui/Button';
import { BUILTIN_TEMPLATES, GRADE_LABEL, SIMULATION_KIND_LABEL } from '../../data/studio';
import { buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { DifficultyBadge, Tag } from '../../components/ui/Badges';
import { ExperimentIcon } from '../../components/ExperimentIcon';
import { formatShortDate } from '../../lib/utils';
import { templateIndependentLabel } from '../../lib/template';

export default function TemplateList() {
  usePageTitle('템플릿 라이브러리');
  const {
    customTemplates,
    templates,
    assignments,
    classrooms,
    assignTemplates,
    setTemplateStatus,
    notify,
  } = useStudio();
  const [assignClass, setAssignClass] = useState(classrooms[0]?.id ?? 'LUMI-5-2');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    const assignment = assignments.find((item) => item.classroomId === assignClass);
    setSelectedIds(assignment?.templateIds ?? []);
  }, [assignClass, assignments]);

  function toggleTemplate(templateId: string) {
    setSelectedIds((current) =>
      current.includes(templateId)
        ? current.filter((id) => id !== templateId)
        : [...current, templateId],
    );
  }

  async function saveAssignment() {
    if (assigning) return;
    setAssigning(true);
    const ok = await assignTemplates(assignClass, selectedIds);
    setAssigning(false);
    if (ok) {
      notify(
        selectedIds.length
          ? `${assignClass}에 실험 ${selectedIds.length}개를 배정했어요.`
          : '배정을 비웠어요. 학생에게 공개된 실험 전체가 보여요.',
      );
    }
  }
  const allTemplates = [...BUILTIN_TEMPLATES, ...customTemplates];
  const published = allTemplates.filter((template) => template.status === 'published');

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <header className="teacher-head">
          <div>
            <span className="eyebrow">템플릿 라이브러리</span>
            <h1>수업에 쓸 실험을 고르세요.</h1>
            <p>
              기본 템플릿과 내가 만든 템플릿을 관리해요. 학생에게는 공개된 템플릿만
              보입니다.
            </p>
          </div>
          <div className="teacher-head__actions">
            <span className="teacher-head__count">
              <strong className="mono">{published.length}</strong>개 공개 중
            </span>
            <Link
              to="/teacher/templates/new"
              className={buttonClass({ variant: 'primary', size: 'md', pulse: true })}
            >
              <Icon name="plus" size={17} /> 템플릿 만들기
            </Link>
          </div>
        </header>

        <div className="library-note">
          <Icon name="shield" size={18} />
          <p>
            학생 실험은 검증된 시뮬레이션 엔진으로만 실행해요. 템플릿을 새로 만들어도
            변인과 안전 수칙은 검증된 틀을 그대로 사용합니다.
          </p>
        </div>

        <section className="panel assignment-panel" aria-labelledby="assignment-title">
          <div className="panel__head">
            <div>
              <span className="eyebrow">학급 배정</span>
              <h2 id="assignment-title">이번 수업에 쓸 실험을 골라 주세요.</h2>
            </div>
            <label className="assignment-class">
              <span>학급</span>
              <select
                className="select select--compact"
                value={assignClass}
                onChange={(event) => setAssignClass(event.target.value)}
              >
                {classrooms.map((classroom) => (
                  <option key={classroom.id} value={classroom.id}>
                    {classroom.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="assignment-panel__note">
            체크한 템플릿만 학생 화면에 보여요. 아무것도 고르지 않으면 공개된
            템플릿 전체가 보입니다.
          </p>
          <div className="assignment-grid">
            {templates.map((template) => (
              <label
                className={`assignment-item ${selectedIds.includes(template.id) ? 'is-selected' : ''}`}
                key={template.id}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(template.id)}
                  onChange={() => toggleTemplate(template.id)}
                />
                <span className="assignment-item__icon">
                  <ExperimentIcon kind={template.simulation.kind} size={24} />
                </span>
                <span className="assignment-item__text">
                  <strong>{template.title}</strong>
                  <small>
                    {GRADE_LABEL[template.gradeBand]} · {template.simulation.independent.name}
                  </small>
                </span>
                <span className="assignment-item__check" aria-hidden="true">
                  {selectedIds.includes(template.id) && <Icon name="check" size={13} />}
                </span>
              </label>
            ))}
          </div>
          <div className="assignment-panel__actions">
            <span className="assignment-panel__count mono">
              {selectedIds.length ? `${selectedIds.length}개 배정` : '전체 공개'}
            </span>
            <Button
              variant="quiet"
              size="sm"
              onClick={() => setSelectedIds([])}
              aria-disabled={!selectedIds.length}
              className={!selectedIds.length ? 'is-disabled' : undefined}
            >
              배정 비우기
            </Button>
            <Button
              size="sm"
              icon="check"
              pulse={!!selectedIds.length}
              aria-busy={assigning}
              onClick={saveAssignment}
            >
              {assigning ? '저장 중…' : '배정 저장'}
            </Button>
          </div>
        </section>

        <ul className="template-admin-grid">
          {allTemplates.map((template) => {
            const isBuiltin = !template.isCustom;
            const isPublished = template.status === 'published';
            return (
              <li className="template-admin-card" key={template.id}>
                <div className="template-admin-card__top">
                  <span className="template-admin-card__icon" aria-hidden="true">
                    <ExperimentIcon kind={template.simulation.kind} size={30} />
                  </span>
                  <div className="template-admin-card__badges">
                    <span className={`template-admin-card__source ${isBuiltin ? '' : 'is-custom'}`}>
                      {isBuiltin ? '기본 템플릿' : '내 템플릿'}
                    </span>
                    <span className={`template-admin-card__status ${isPublished ? 'is-public' : ''}`}>
                      <span aria-hidden="true" />
                      {template.status === 'published' ? '학생에게 공개 중' : template.status === 'draft' ? '초안' : '숨김'}
                    </span>
                  </div>
                </div>
                <h2>{template.title}</h2>
                <p className="template-admin-card__summary">{template.summary}</p>
                <div className="template-admin-card__tags">
                  <DifficultyBadge difficulty={template.difficulty} />
                  <Tag tone="paper" icon="graduation">
                    {GRADE_LABEL[template.gradeBand]}
                  </Tag>
                  <Tag tone="paper" icon="clock">
                    {template.durationMinutes}분
                  </Tag>
                </div>
                <dl className="template-admin-card__vars">
                  <div>
                    <dt>바꾸는 것</dt>
                    <dd>
                      {template.simulation.independent.name} ·{' '}
                      <span className="mono">{templateIndependentLabel(template)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>재는 것</dt>
                    <dd>
                      {template.simulation.dependent.name} ({template.simulation.dependent.unit})
                    </dd>
                  </div>
                </dl>
                <details className="template-admin-card__details">
                  <summary>
                    변인·준비물·안전 보기 <Icon name="chevron-down" size={15} />
                  </summary>
                  <div>
                    <h3>통제변인</h3>
                    <ul>
                      {template.simulation.controlled.map((item) => (
                        <li key={item.name}>
                          {item.name} <span>{item.value}</span>
                        </li>
                      ))}
                    </ul>
                    <h3>준비물</h3>
                    <p>{template.materials.join(' · ')}</p>
                    <h3>안전 수칙</h3>
                    <ul>
                      {template.safety.map((item) => (
                        <li key={item.id}>{item.text}</li>
                      ))}
                    </ul>
                    <p className="template-admin-card__safety-note">
                      공통 안전 수칙 3개는 모든 실험에 함께 적용돼요.
                    </p>
                    <h3>시뮬레이션 엔진</h3>
                    <p>
                      {SIMULATION_KIND_LABEL[template.simulation.kind]} 시뮬레이션 엔진
                    </p>
                  </div>
                </details>
                <div className="template-admin-card__foot">
                  <span className="template-admin-card__date">
                    {isBuiltin ? '실험설계 스튜디오 기본' : `${formatShortDate(template.updatedAt)} 수정`}
                  </span>
                  {isBuiltin ? (
                    <span className="template-admin-card__builtin">
                      <Icon name="lock" size={14} /> 수정 불가
                    </span>
                  ) : (
                    <div className="template-admin-card__actions">
                      {isPublished ? (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={async () => {
                            await setTemplateStatus(template.id, 'archived');
                            notify('템플릿을 학생 목록에서 숨겼어요.', 'info');
                          }}
                        >
                          <Icon name="eye" size={15} /> 숨기기
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={async () => {
                            await setTemplateStatus(template.id, 'published');
                            notify('템플릿을 학생에게 다시 공개했어요.');
                          }}
                        >
                          <Icon name="check" size={15} /> 공개하기
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <section className="panel library-help" aria-labelledby="library-help-title">
          <div className="library-help__copy">
            <span className="eyebrow">템플릿 만들기</span>
            <h2 id="library-help-title">우리 반 주제로 새 실험을 열어 보세요.</h2>
            <p>
              주제와 학년을 고르면, 검증된 시뮬레이션 엔진에 맞춰 질문 예시와
              안전 수칙 초안을 만들어 줍니다. 공개 전에 문구를 직접 다듬을 수
              있어요.
            </p>
            <Link to="/teacher/templates/new" className={buttonClass({ variant: 'primary', pulse: true })}>
              <Icon name="plus" size={17} /> 새 템플릿 만들기
            </Link>
          </div>
          <ul className="library-help__points">
            <li>
              <Icon name="check" size={15} /> 화학·불·전기 실험은 만들 수 없어요
            </li>
            <li>
              <Icon name="check" size={15} /> 시뮬레이션 엔진은 검증된 7개로 고정
            </li>
            <li>
              <Icon name="check" size={15} /> 공개 전 안전 수칙 자동 점검
            </li>
          </ul>
        </section>
      </main>
      <AppFooter />
    </div>
  );
}
