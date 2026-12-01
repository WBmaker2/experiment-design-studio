import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import {
  BUILTIN_TEMPLATES,
  DIFFICULTY_LABEL,
  GENERAL_SAFETY,
  GRADE_LABEL,
} from '../../data/studio';
import type {
  Difficulty,
  ExperimentTemplate,
  GradeBand,
  SimulationKind,
} from '../../types';
import { nowIso, uid } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { DifficultyBadge, Tag } from '../../components/ui/Badges';
import { Lumi } from '../../components/Lumi';
import { ExperimentIcon } from '../../components/ExperimentIcon';
import { ReviewBubble } from '../../components/notebook/ReviewBubble';

const ENGINE_INFO: Record<SimulationKind, { title: string; desc: string; variables: string }> = {
  paper_helicopter: {
    title: '종이 헬리콥터',
    desc: '날개 길이를 바꾸고 낙하 시간을 재는 엔진',
    variables: '날개 길이(cm) → 낙하 시간(초) · 3회 반복',
  },
  pendulum: {
    title: '진자',
    desc: '실 길이를 바꾸고 10회 왕복 시간을 재는 엔진',
    variables: '실 길이(cm) → 10회 왕복 시간(초) · 3회 반복',
  },
  friction_car: {
    title: '마찰 자동차',
    desc: '표면을 바꾸고 자동차의 이동 거리를 재는 엔진',
    variables: '표면 종류 → 이동 거리(cm) · 3회 반복',
  },
  solubility: {
    title: '용해도',
    desc: '물의 온도를 바꾸고 녹는 설탕의 양을 재는 엔진',
    variables: '물의 온도(℃) → 녹는 양(g) · 3회 반복',
  },
  plant_growth: {
    title: '식물 성장',
    desc: '빛의 색을 바꾸고 14일 후 식물 키를 재는 엔진',
    variables: '빛의 색 → 14일 후 키(cm) · 3개체',
  },
  bulb_brightness: {
    title: '전구 밝기',
    desc: '건전지 수를 바꾸고 전구에 흐르는 전류를 재는 엔진',
    variables: '건전지 수(개) → 전류(mA) · 3회 반복',
  },
  paper_bridge: {
    title: '종이 다리',
    desc: '접는 방법을 바꾸고 종이 다리가 견디는 무게를 재는 엔진',
    variables: '접는 방법 → 견디는 무게(g) · 3회 반복',
  },
};

export default function TemplateBuilder() {
  usePageTitle('새 템플릿 만들기');
  const { addCustomTemplate, notify } = useStudio();
  const navigate = useNavigate();
  const [topic, setTopic] = useState('');
  const [gradeBand, setGradeBand] = useState<GradeBand>('5');
  const [difficulty, setDifficulty] = useState<Difficulty>('researcher');
  const [kind, setKind] = useState<SimulationKind>('paper_helicopter');
  const [draft, setDraft] = useState<ExperimentTemplate | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function generateDraft() {
    const trimmed = topic.trim();
    if (trimmed.length < 2) {
      setError('실험 주제를 2자 이상 적어 주세요.');
      return;
    }
    if (trimmed.length > 40) {
      setError('주제는 40자 이내로 적어 주세요.');
      return;
    }
    setError('');
    setBusy(true);
    const base = BUILTIN_TEMPLATES.find((item) => item.simulation.kind === kind);
    if (!base) {
      setBusy(false);
      setError('시뮬레이션 엔진을 다시 골라 주세요.');
      return;
    }
    window.setTimeout(() => {
      const now = nowIso();
      setDraft({
        ...base,
        id: uid('tpl_'),
        classroomId: 'public',
        teacherId: 'local-teacher',
        title: trimmed,
        gradeBand,
        difficulty,
        summary: `${trimmed} 주제로 ${base.simulation.independent.name}와 ${base.simulation.dependent.name}의 관계를 확인해요.`,
        status: 'draft',
        createdAt: now,
        updatedAt: now,
        isCustom: true,
      });
      setBusy(false);
    }, 650);
  }

  async function publishDraft() {
    if (!draft) return;
    if (draft.title.trim().length < 2 || draft.questionExample.trim().length < 10) {
      notify('제목과 질문 예시를 확인해 주세요.', 'caution');
      return;
    }
    const saved = await addCustomTemplate({
      ...draft,
      status: 'published',
      updatedAt: nowIso(),
    });
    if (!saved) return;
    notify('템플릿을 공개했어요. 학생 목록에 나타납니다.');
    navigate('/teacher/templates');
  }

  function updateDraft(patch: Partial<ExperimentTemplate>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  if (draft) {
    return (
      <div className="page page--teacher">
        <TeacherHeader />
        <main id="main" tabIndex={-1} className="container teacher-main">
          <div className="builder-topbar">
            <button
              type="button"
              className="back-link"
              onClick={() => setDraft(null)}
            >
              <Icon name="arrow-left" size={16} /> 주제 다시 고르기
            </button>
            <span className="builder-steps">
              <span className="is-complete">1. 주제</span>
              <span className="builder-steps__line" aria-hidden="true" />
              <span className="is-current">2. 검토와 공개</span>
            </span>
          </div>
          <header className="teacher-head">
            <div>
              <span className="eyebrow">루미 초안</span>
              <h1>문구를 다듬고 공개하세요.</h1>
              <p>
                검증된 시뮬레이션 엔진과 안전 틀은 그대로 유지돼요. 제목, 요약,
                질문 예시만 우리 반에 맞게 고쳐 주세요.
              </p>
            </div>
            <div className="teacher-head__actions">
              <Button variant="quiet" icon="refresh" onClick={generateDraft}>
                초안 다시 만들기
              </Button>
              <Button pulse icon="check" onClick={publishDraft}>
                승인하고 공개
              </Button>
            </div>
          </header>

          <div className="builder-layout">
            <div className="builder-form panel">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">공개 전 편집</span>
                  <h2>템플릿 정보</h2>
                </div>
                <span className="builder-status">
                  <span aria-hidden="true" /> 초안
                </span>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="draft-title">
                  템플릿 제목
                </label>
                <input
                  id="draft-title"
                  className="input"
                  value={draft.title}
                  onChange={(event) => updateDraft({ title: event.target.value })}
                  maxLength={40}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="draft-summary">
                  한 줄 소개
                </label>
                <textarea
                  id="draft-summary"
                  className="textarea textarea--compact"
                  rows={2}
                  value={draft.summary}
                  onChange={(event) => updateDraft({ summary: event.target.value })}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="draft-question">
                  질문 예시
                </label>
                <input
                  id="draft-question"
                  className="input"
                  value={draft.questionExample}
                  onChange={(event) => updateDraft({ questionExample: event.target.value })}
                />
                <p className="field__hint">
                  학생이 그대로 쓰기보다 자기 말로 바꿀 수 있게 안내해요.
                </p>
              </div>
              <div className="builder-field-row">
                <div className="field">
                  <label className="field__label" htmlFor="draft-grade">
                    학년
                  </label>
                  <select
                    id="draft-grade"
                    className="select"
                    value={draft.gradeBand}
                    onChange={(event) => updateDraft({ gradeBand: event.target.value as GradeBand })}
                  >
                    <option value="4">4학년</option>
                    <option value="5">5학년</option>
                    <option value="6">6학년</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="draft-difficulty">
                    난이도
                  </label>
                  <select
                    id="draft-difficulty"
                    className="select"
                    value={draft.difficulty}
                    onChange={(event) => updateDraft({ difficulty: event.target.value as Difficulty })}
                  >
                    {Object.entries(DIFFICULTY_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="builder-engine-summary">
                <span className="builder-engine-summary__icon">
                  <ExperimentIcon kind={kind} size={28} />
                </span>
                <div>
                  <strong>시뮬레이션 엔진 · {ENGINE_INFO[kind].title}</strong>
                  <p>{ENGINE_INFO[kind].variables}</p>
                </div>
                <span className="builder-lock">
                  <Icon name="lock" size={13} /> 고정
                </span>
              </div>

              <div className="builder-quality">
                <h3>
                  <Icon name="shield" size={17} /> 공개 전 자동 점검
                </h3>
                <ul>
                  <li>
                    <Icon name="check" size={14} /> 검증된 시뮬레이션 엔진 사용
                  </li>
                  <li>
                    <Icon name="check" size={14} /> 실험 안전 {draft.safety.length}개 + 공통 안전 {GENERAL_SAFETY.length}개
                  </li>
                  <li>
                    <Icon name="check" size={14} /> 독립변인 1개 · 종속변인 1개
                  </li>
                  <li>
                    <Icon name="check" size={14} /> 학년과 난이도 선택
                  </li>
                </ul>
                <p>
                  <Icon name="info" size={14} /> 점검은 규칙으로 확인해요. 공개
                  전에 문구를 꼭 읽어 주세요.
                </p>
              </div>

              <div className="builder-publish-actions">
                <Button size="lg" pulse icon="check" onClick={publishDraft}>
                  승인하고 공개
                </Button>
                <Button variant="quiet" onClick={() => setDraft(null)}>
                  취소
                </Button>
              </div>
            </div>

            <aside className="builder-preview">
              <span className="eyebrow">학생에게 보일 모습</span>
              <div className="template-preview-card">
                <span className="template-preview-card__tab">우리 반</span>
                <div className="template-preview-card__head">
                  <span className="template-preview-card__icon">
                    <ExperimentIcon kind={kind} size={30} />
                  </span>
                  <span className="template-preview-card__badges">
                    <DifficultyBadge difficulty={draft.difficulty} />
                  </span>
                </div>
                <h2>{draft.title || '템플릿 제목'}</h2>
                <p>{draft.summary || '한 줄 소개가 여기에 보여요.'}</p>
                <div className="template-preview-card__tags">
                  <Tag tone="paper" icon="graduation">
                    {GRADE_LABEL[draft.gradeBand]}
                  </Tag>
                  <Tag tone="paper" icon="clock">
                    {draft.durationMinutes}분
                  </Tag>
                  <Tag tone="teal" icon="shield">
                    안전 {draft.safety.length + GENERAL_SAFETY.length}
                  </Tag>
                </div>
                <div className="template-preview-card__question">
                  <span>이런 질문으로 시작해요</span>
                  <p>{draft.questionExample}</p>
                </div>
                <dl className="template-preview-card__vars">
                  <div>
                    <dt>바꾸는 것</dt>
                    <dd>{draft.simulation.independent.name}</dd>
                  </div>
                  <div>
                    <dt>재는 것</dt>
                    <dd>{draft.simulation.dependent.name}</dd>
                  </div>
                </dl>
                <span className="template-preview-card__cta" aria-hidden="true">
                  실험 선택 <Icon name="arrow-right" size={15} />
                </span>
              </div>
              <ReviewBubble mood="approve" compact>
                <p>
                  선생님이 공개 버튼을 누르면 학생 목록에 나타나요. 실제 실험은
                  그대로 교사가 승인합니다.
                </p>
              </ReviewBubble>
            </aside>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <div className="builder-topbar">
          <Link to="/teacher/templates" className="back-link">
            <Icon name="arrow-left" size={16} /> 템플릿 라이브러리
          </Link>
          <span className="builder-steps">
            <span className="is-current">1. 주제</span>
            <span className="builder-steps__line" aria-hidden="true" />
            <span>2. 검토와 공개</span>
          </span>
        </div>
        <header className="teacher-head">
          <div>
            <span className="eyebrow">새 템플릿</span>
            <h1>우리 반 실험을 만들어 보세요.</h1>
            <p>
              주제와 학년, 난이도를 고르면 검증된 시뮬레이션 엔진에 맞춰 초안을
              만들어요. 문구는 언제든 직접 고칠 수 있어요.
            </p>
          </div>
        </header>

        <div className="builder-layout">
          <section className="builder-form panel" aria-labelledby="builder-form-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">기본 정보</span>
                <h2 id="builder-form-title">어떤 실험인가요?</h2>
              </div>
              <span className="builder-step-label mono">1 / 2</span>
            </div>
            <div className={`field ${error ? 'has-error' : ''}`}>
              <label className="field__label" htmlFor="template-topic">
                실험 주제
                <span className="field__required">필수</span>
              </label>
              <input
                id="template-topic"
                className="input"
                value={topic}
                onChange={(event) => {
                  setTopic(event.target.value);
                  if (error) setError('');
                }}
                placeholder="예: 종이 헬리콥터의 날개 길이와 낙하 시간"
                maxLength={40}
                aria-invalid={!!error || undefined}
                aria-describedby="template-topic-help"
              />
              <p id="template-topic-help" className="field__hint">
                학생 목록에 카드 제목으로 보여요. 2~40자.
              </p>
              {error && (
                <p className="field__error" role="alert">
                  <Icon name="alert" size={14} /> {error}
                </p>
              )}
            </div>

            <fieldset className="builder-fieldset">
              <legend className="field__label">학년</legend>
              <div className="builder-grade-grid">
                {(['4', '5', '6'] as GradeBand[]).map((grade) => (
                  <label className={`builder-choice ${gradeBand === grade ? 'is-selected' : ''}`} key={grade}>
                    <input
                      type="radio"
                      name="grade-band"
                      value={grade}
                      checked={gradeBand === grade}
                      onChange={() => setGradeBand(grade)}
                      className="sr-only"
                    />
                    <span className="mono">{grade}</span>
                    <strong>{GRADE_LABEL[grade]}</strong>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="builder-fieldset">
              <legend className="field__label">난이도</legend>
              <div className="builder-difficulty-grid">
                {(Object.entries(DIFFICULTY_LABEL) as [Difficulty, string][]).map(([value, label]) => (
                  <label className={`builder-choice builder-choice--wide ${difficulty === value ? 'is-selected' : ''}`} key={value}>
                    <input
                      type="radio"
                      name="difficulty"
                      value={value}
                      checked={difficulty === value}
                      onChange={() => setDifficulty(value)}
                      className="sr-only"
                    />
                    <strong>{label}</strong>
                    <small>
                      {value === 'rookie'
                        ? '질문·가설·변인·절차'
                        : value === 'researcher'
                          ? '데이터 계획과 안전까지'
                          : '오차와 추가 실험까지'}
                    </small>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="builder-fieldset">
              <legend className="field__label">시뮬레이션 엔진</legend>
              <div className="builder-engine-grid">
                {(Object.entries(ENGINE_INFO) as [SimulationKind, (typeof ENGINE_INFO)[SimulationKind]][]).map(
                  ([value, info]) => (
                    <label className={`builder-engine ${kind === value ? 'is-selected' : ''}`} key={value}>
                      <input
                        type="radio"
                        name="simulation-kind"
                        value={value}
                        checked={kind === value}
                        onChange={() => setKind(value)}
                        className="sr-only"
                      />
                      <span className="builder-engine__icon">
                        <ExperimentIcon kind={value} size={34} />
                      </span>
                      <span className="builder-engine__text">
                        <strong>{info.title}</strong>
                        <span>{info.desc}</span>
                        <small className="mono">{info.variables}</small>
                      </span>
                      <span className="builder-engine__radio" aria-hidden="true">
                        {kind === value && <span />}
                      </span>
                    </label>
                  ),
                )}
              </div>
              <p className="field__hint">
                시뮬레이션 모델은 코드로 검증된 두 엔진만 사용해요. 새 모델을
                만들 수는 없습니다.
              </p>
            </fieldset>

            <div className="builder-form__foot">
              <Button
                size="lg"
                pulse
                icon="hint"
                aria-busy={busy}
                onClick={generateDraft}
                className={busy ? 'is-busy' : undefined}
              >
                {busy ? '초안을 만드는 중…' : '루미 초안 만들기'}
              </Button>
              <Link to="/teacher/templates" className="btn btn--quiet">
                취소
              </Link>
            </div>
          </section>

          <aside className="builder-preview">
            <div className="builder-empty">
              <Lumi mood="thinking" size={160} />
              <span className="eyebrow">초안을 기다리는 중</span>
              <h2>주제를 정하면<br />초안이 시작돼요.</h2>
              <p>
                검증된 실험 틀에 질문 예시, 변인, 안전 수칙을 맞춰 초안을
                만들어요. 초안은 공개 전에 선생님이 확인합니다.
              </p>
              <ol className="builder-empty__list">
                <li>
                  <span className="mono">01</span> 주제와 학년 고르기
                </li>
                <li>
                  <span className="mono">02</span> 시뮬레이션 엔진 고르기
                </li>
                <li>
                  <span className="mono">03</span> 초안 검토하고 공개
                </li>
              </ol>
            </div>
            <div className="builder-audit">
              <Icon name="shield" size={17} />
              <p>
                화학 약품, 불, 전기 콘센트, 동물·사람 대상 실험은 템플릿으로
                만들 수 없어요.
              </p>
            </div>
          </aside>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
