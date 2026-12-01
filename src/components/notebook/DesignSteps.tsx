import { useState } from 'react';
import type {
  ExperimentDesign,
  ExperimentTemplate,
  IndependentVariable,
} from '../../types';
import { GENERAL_SAFETY, STEP_GUIDES } from '../../data/studio';
import {
  detectSafetyRisks,
  collectDesignText,
  getStepState,
  hypothesisText,
  tableColumnsFor,
} from '../../lib/design';
import { uid } from '../../lib/utils';
import { optionLabel } from '../../lib/template';
import { Icon } from '../Icon';
import { Notice } from '../ui/Feedback';
import { ReviewBubble } from './ReviewBubble';

interface StepProps {
  design: ExperimentDesign;
  template: ExperimentTemplate;
  onChange: (design: ExperimentDesign) => void;
}

/* ------------------------------------------------------------------ */
/* 1. Question                                                         */
/* ------------------------------------------------------------------ */

export function QuestionStep({ design, template, onChange }: StepProps) {
  const { missing } = getStepState(design, 1);
  return (
    <div className="step-content">
      <div className="question-frame">
        <span className="question-frame__mark" aria-hidden="true">
          ?
        </span>
        <label htmlFor="design-question" className="field__label field__label--lg">
          내 질문
          <span className="field__required">필수</span>
        </label>
        <textarea
          id="design-question"
          className="textarea textarea--ruled textarea--question"
          rows={4}
          value={design.question}
          onChange={(event) => onChange({ ...design, question: event.target.value })}
          placeholder={STEP_GUIDES[template.id]?.[1]?.placeholder ?? '예: 날개 길이가 길어지면 낙하 시간은 어떻게 달라질까?'}
          aria-describedby="question-help"
        />
        <div className="question-frame__foot">
          <span id="question-help" className="field__hint">
            “~하면 ~는 어떻게 달라질까?” 틀을 써 보세요.
          </span>
          <span className="char-count mono" aria-live="polite">
            {design.question.trim().length}자
          </span>
        </div>
      </div>
      <div className="live-check">
        <span className="live-check__title">
          <Icon name="check" size={15} /> 스스로 확인해 보세요
        </span>
        <ul>
          <li className={design.question.trim().length >= 10 ? 'is-ok' : ''}>
            <Icon name="check" size={13} /> 질문이 10자 이상인가요?
          </li>
          <li className={missing.some((item) => item.includes('비교')) ? '' : 'is-ok'}>
            <Icon name="check" size={13} /> 비교하는 말이 들어 있나요?
          </li>
          <li className={missing.some((item) => item.includes('잴 수')) ? '' : 'is-ok'}>
            <Icon name="check" size={13} /> 숫자나 단위로 잴 수 있나요?
          </li>
        </ul>
      </div>
      <div className="template-question-hint">
        <span className="template-question-hint__label">이 실험의 출발점</span>
        <p>{template.questionExample}</p>
        <span className="template-question-hint__note">
          그대로 베끼기보다, 내 말로 바꿔 보세요.
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Hypothesis                                                       */
/* ------------------------------------------------------------------ */

const DIRECTIONS = [
  { value: 'increase' as const, label: '늘어날 것 같아요', short: '증가', icon: 'arrow-up' as const },
  { value: 'decrease' as const, label: '줄어들 것 같아요', short: '감소', icon: 'arrow-down' as const },
  { value: 'difference' as const, label: '차이만 있을 것 같아요', short: '차이', icon: 'split' as const },
];

export function HypothesisStep({ design, template, onChange }: StepProps) {
  const { hypothesis } = design;
  const setHypothesis = (patch: Partial<typeof hypothesis>) =>
    onChange({ ...design, hypothesis: { ...hypothesis, ...patch } });
  const hasSomething =
    hypothesis.ifClause.trim() ||
    hypothesis.thenClause.trim() ||
    hypothesis.becauseClause.trim();

  return (
    <div className="step-content">
      <fieldset className="direction-fieldset">
        <legend className="field__label">결과의 방향</legend>
        <div className="direction-grid">
          {DIRECTIONS.map((dir) => (
            <label
              key={dir.value}
              className={`direction-card ${hypothesis.direction === dir.value ? 'is-selected' : ''}`}
            >
              <input
                type="radio"
                name="direction"
                value={dir.value}
                checked={hypothesis.direction === dir.value}
                onChange={() => setHypothesis({ direction: dir.value })}
                className="sr-only"
              />
              <span className="direction-card__icon">
                <Icon name={dir.icon} size={20} />
              </span>
              <span className="direction-card__text">
                <strong>{dir.short}</strong>
                <small>{dir.label}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="hypothesis-builder">
        <div className="hypothesis-line">
          <span className="hypothesis-prefix">만약</span>
          <div className="field">
            <label htmlFor="if-clause" className="sr-only">
              만약, 바꿀 조건
            </label>
            <textarea
              id="if-clause"
              className="textarea textarea--inline"
              rows={2}
              value={hypothesis.ifClause}
              onChange={(event) => setHypothesis({ ifClause: event.target.value })}
              placeholder={`예: ${template.simulation.independent.name}을(를) 길게 하면`}
            />
          </div>
        </div>
        <div className="hypothesis-line">
          <span className="hypothesis-prefix">그러면</span>
          <div className="field">
            <label htmlFor="then-clause" className="sr-only">
              그러면, 예상 결과
            </label>
            <textarea
              id="then-clause"
              className="textarea textarea--inline"
              rows={2}
              value={hypothesis.thenClause}
              onChange={(event) => setHypothesis({ thenClause: event.target.value })}
              placeholder={`예: ${template.simulation.dependent.name}은(는) ${hypothesis.direction === 'decrease' ? '짧아질' : '길어질'} 것이다`}
            />
          </div>
        </div>
        <div className="hypothesis-line hypothesis-line--why">
          <span className="hypothesis-prefix">왜냐하면</span>
          <div className="field">
            <label htmlFor="because-clause" className="sr-only">
              왜냐하면, 과학적 이유
            </label>
            <textarea
              id="because-clause"
              className="textarea textarea--inline"
              rows={3}
              value={hypothesis.becauseClause}
              onChange={(event) => setHypothesis({ becauseClause: event.target.value })}
              placeholder="예: 날개가 길수록 공기 저항을 더 많이 받기 때문이다"
              aria-describedby="because-help"
            />
            <p id="because-help" className="field__hint">
              루미는 이유를 대신 써 주지 않아요. 내가 아는 과학 개념으로 써 보세요.
            </p>
          </div>
        </div>
        <span className="hypothesis-period" aria-hidden="true">
          .
        </span>
      </div>

      <div className={`hypothesis-preview ${hasSomething ? 'has-content' : ''}`} aria-live="polite">
        <span className="hypothesis-preview__label">
          <Icon name="notebook" size={15} /> 문장 미리 보기
        </span>
        <p>
          {hasSomething
            ? hypothesisText(design)
            : '세 부분을 채우면 완성된 가설 문장이 여기에 나타나요.'}
        </p>
      </div>

      <div className="science-note">
        <Icon name="hint" size={17} />
        <div>
          <strong>이 실험의 과학 개념</strong>
          <p>{template.scienceNote}</p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Variables                                                        */
/* ------------------------------------------------------------------ */

function ValueEditor({
  variable,
  onChange,
}: {
  variable: IndependentVariable;
  onChange: (values: number[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  function add() {
    const trimmed = draft.trim().replace(',', '.');
    const value = Number(trimmed);
    if (!trimmed || !Number.isFinite(value) || value < 0) {
      setError('0보다 큰 숫자를 넣어 주세요.');
      return;
    }
    if (variable.values.includes(value)) {
      setError('이미 넣은 값이에요.');
      return;
    }
    if (variable.values.length >= 6) {
      setError('값은 6개까지 넣을 수 있어요.');
      return;
    }
    onChange([...variable.values, value].sort((a, b) => a - b));
    setDraft('');
    setError('');
  }

  if (variable.labels) {
    return (
      <div className="value-editor">
        <span className="field__label">이 실험의 조건</span>
        <div className="value-chips">
          {variable.values.map((value) => (
            <span className="value-chip value-chip--fixed" key={value}>
              {optionLabel(variable.labels, value)}
            </span>
          ))}
        </div>
        <p className="field__hint">
          선생님이 정한 조건이에요. 숫자 대신 조건 이름으로 보여요. 조건을 바꾸려면 선생님께 여쭤보세요.
        </p>
      </div>
    );
  }

  return (
    <div className="value-editor">
      <span className="field__label">비교할 값</span>
      <div className="value-chips">
        {variable.values.map((value) => (
          <span className="value-chip mono" key={value}>
            {value}
            {variable.unit}
            <button
              type="button"
              onClick={() => onChange(variable.values.filter((item) => item !== value))}
              aria-label={`${value}${variable.unit} 값 지우기`}
            >
              <Icon name="close" size={13} />
            </button>
          </span>
        ))}
        {variable.values.length === 0 && <span className="value-chip value-chip--empty">값을 넣어 주세요</span>}
      </div>
      <div className="value-add">
        <label className="sr-only" htmlFor={`value-input-${variable.id}`}>
          {variable.name || '독립변인'}에 넣을 값
        </label>
        <input
          id={`value-input-${variable.id}`}
          className="input input--compact"
          inputMode="decimal"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setError('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              add();
            }
          }}
          placeholder="숫자"
        />
        <span className="value-add__unit">{variable.unit || '단위'}</span>
        <button type="button" className="btn btn--quiet btn--sm" onClick={add}>
          <Icon name="plus" size={16} /> 추가
        </button>
      </div>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <p className="field__hint">2개 이상의 값을 넣어야 비교할 수 있어요.</p>
    </div>
  );
}

export function VariablesStep({ design, template, onChange }: StepProps) {
  const { variables } = design;
  const independents = variables.independent;
  const controlled = variables.controlled;
  const controlledComplete = controlled.filter((item) => item.name.trim() && item.howToKeep.trim());
  const suggestions = template.variablesGuide.controlledHints.filter(
    (hint) => !controlled.some((item) => item.name.trim() === hint),
  );

  function patchVariables(patch: Partial<typeof variables>) {
    onChange({ ...design, variables: { ...variables, ...patch } });
  }

  function updateIndependent(id: string, patch: Partial<IndependentVariable>) {
    patchVariables({
      independent: independents.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }

  function addIndependent() {
    if (independents.length >= 3) return;
    patchVariables({
      independent: [
        ...independents,
        { id: uid('ind_'), name: '', values: [], unit: template.simulation.independent.unit },
      ],
    });
  }

  function removeIndependent(id: string) {
    patchVariables({ independent: independents.filter((item) => item.id !== id) });
  }

  function updateControlled(id: string, patch: Partial<(typeof controlled)[number]>) {
    patchVariables({
      controlled: controlled.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }

  function addControlled(name = '') {
    if (controlled.length >= 6) return;
    patchVariables({
      controlled: [...controlled, { id: uid('con_'), name, howToKeep: '' }],
    });
  }

  function removeControlled(id: string) {
    patchVariables({ controlled: controlled.filter((item) => item.id !== id) });
  }

  return (
    <div className="step-content variables-editor">
      <div className="variable-section">
        <div className="variable-section__head">
          <span className="variable-section__badge variable-section__badge--ind">
            <Icon name="split" size={18} /> 독립변인
          </span>
          <div>
            <h2>내가 일부러 바꾸는 것</h2>
            <p>한 번에 하나만 바꿔요. 그래야 결과를 믿을 수 있어요.</p>
          </div>
          <span className="variable-count mono">{independents.length}/1</span>
        </div>

        {independents.map((variable) => (
          <div className="variable-card variable-card--ind" key={variable.id}>
            <div className="variable-card__top">
              <span className="variable-card__icon">
                <Icon name="split" size={20} />
              </span>
              <span className="variable-card__tag">독립변인</span>
              {independents.length > 1 && (
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  onClick={() => removeIndependent(variable.id)}
                  aria-label="이 독립변인 지우기"
                >
                  <Icon name="trash" size={17} />
                </button>
              )}
            </div>
            <div className={`variable-card__grid ${variable.labels ? 'variable-card__grid--single' : ''}`}>
              <div className="field">
                <label className="field__label" htmlFor={`ind-name-${variable.id}`}>
                  변인 이름
                </label>
                <input
                  id={`ind-name-${variable.id}`}
                  className="input"
                  value={variable.name}
                  onChange={(event) => updateIndependent(variable.id, { name: event.target.value })}
                  placeholder="예: 날개 길이"
                />
              </div>
              {!variable.labels && (
                <div className="field">
                  <label className="field__label" htmlFor={`ind-unit-${variable.id}`}>
                    단위
                  </label>
                  <input
                    id={`ind-unit-${variable.id}`}
                    className="input"
                    value={variable.unit}
                    onChange={(event) => updateIndependent(variable.id, { unit: event.target.value })}
                    placeholder="예: cm"
                    list="unit-options"
                  />
                </div>
              )}
            </div>
            <ValueEditor
              variable={variable}
              onChange={(values) => updateIndependent(variable.id, { values })}
            />
          </div>
        ))}

        {independents.length === 0 && (
          <div className="variable-empty">
            <p>아직 바꾸는 변인이 없어요.</p>
            <button type="button" className="btn btn--quiet btn--sm" onClick={addIndependent}>
              <Icon name="plus" size={16} /> 독립변인 추가
            </button>
          </div>
        )}

        {independents.length > 1 && (
          <Notice
            tone="danger"
            title="독립변인이 두 개예요"
            icon={<Icon name="alert" size={18} />}
          >
            두 가지를 동시에 바꾸면 무엇 때문에 결과가 달라졌는지 알 수 없어요.
            하나는 통제변인으로 옮기고, 바꾸는 것은 하나만 남겨 주세요.
          </Notice>
        )}

        {independents.length > 0 && independents.length < 3 && (
          <button type="button" className="add-variable-btn" onClick={addIndependent}>
            <Icon name="plus" size={17} /> 다른 독립변인도 바꾸나요?
          </button>
        )}
      </div>

      <div className="variable-section">
        <div className="variable-section__head">
          <span className="variable-section__badge variable-section__badge--dep">
            <Icon name="ruler" size={18} /> 종속변인
          </span>
          <div>
            <h2>내가 재는 것</h2>
            <p>숫자로 잴 수 있어야 하고, 단위가 필요해요.</p>
          </div>
          <span className="variable-count mono">1/1</span>
        </div>
        <div className="variable-card variable-card--dep">
          <div className="variable-card__top">
            <span className="variable-card__icon">
              <Icon name="ruler" size={20} />
            </span>
            <span className="variable-card__tag">종속변인</span>
          </div>
          <div className="variable-card__grid variable-card__grid--three">
            <div className="field">
              <label className="field__label" htmlFor="dep-name">
                재는 것
              </label>
              <input
                id="dep-name"
                className="input"
                value={variables.dependent.name}
                onChange={(event) =>
                  patchVariables({
                    dependent: { ...variables.dependent, name: event.target.value },
                  })
                }
                placeholder="예: 낙하 시간"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="dep-unit">
                단위
              </label>
              <input
                id="dep-unit"
                className="input"
                value={variables.dependent.unit}
                onChange={(event) =>
                  patchVariables({
                    dependent: { ...variables.dependent, unit: event.target.value },
                  })
                }
                placeholder="예: 초"
                list="unit-options"
              />
            </div>
            <div className="field field--wide">
              <label className="field__label" htmlFor="dep-measure">
                어떻게 잴까요?
              </label>
              <input
                id="dep-measure"
                className="input"
                value={variables.dependent.howToMeasure}
                onChange={(event) =>
                  patchVariables({
                    dependent: { ...variables.dependent, howToMeasure: event.target.value },
                  })
                }
                placeholder="예: 손을 놓는 순간부터 바닥에 닿을 때까지 스톱워치로 잰다."
              />
            </div>
          </div>
          {!variables.dependent.unit.trim() && (
            <p className="field__error">
              <Icon name="alert" size={14} /> 단위가 없으면 “1.2”가 무엇인지 알 수 없어요.
            </p>
          )}
        </div>
        <datalist id="unit-options">
          <option value="초" />
          <option value="cm" />
          <option value="mm" />
          <option value="m" />
          <option value="g" />
          <option value="개" />
          <option value="℃" />
          <option value="mL" />
        </datalist>
      </div>

      <div className="variable-section">
        <div className="variable-section__head">
          <span className="variable-section__badge variable-section__badge--con">
            <Icon name="anchor" size={18} /> 통제변인
          </span>
          <div>
            <h2>똑같이 유지하는 것</h2>
            <p>결과에 영향을 줄 수 있는 다른 조건을 2개 이상 정해요.</p>
          </div>
          <span className={`variable-count mono ${controlledComplete.length >= 2 ? 'is-good' : ''}`}>
            {controlledComplete.length}/2
          </span>
        </div>

        <div className="controlled-list">
          {controlled.map((item, index) => (
            <div className="controlled-row" key={item.id}>
              <span className="controlled-row__num mono" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="field">
                <label className="sr-only" htmlFor={`con-name-${item.id}`}>
                  {index + 1}번째 통제변인 이름
                </label>
                <input
                  id={`con-name-${item.id}`}
                  className="input"
                  value={item.name}
                  onChange={(event) => updateControlled(item.id, { name: event.target.value })}
                  placeholder="유지할 조건 (예: 떨어뜨리는 높이)"
                />
              </div>
              <div className="field">
                <label className="sr-only" htmlFor={`con-keep-${item.id}`}>
                  {index + 1}번째 통제변인 유지 방법
                </label>
                <input
                  id={`con-keep-${item.id}`}
                  className="input"
                  value={item.howToKeep}
                  onChange={(event) => updateControlled(item.id, { howToKeep: event.target.value })}
                  placeholder="어떻게 같게 할까요? (예: 2m로 맞춘다)"
                />
              </div>
              <button
                type="button"
                className="icon-btn icon-btn--danger"
                onClick={() => removeControlled(item.id)}
                aria-label={`${index + 1}번째 통제변인 지우기`}
              >
                <Icon name="trash" size={17} />
              </button>
            </div>
          ))}
        </div>

        <div className="controlled-add">
          <button type="button" className="btn btn--quiet btn--sm" onClick={() => addControlled()}>
            <Icon name="plus" size={16} /> 통제변인 추가
          </button>
          {suggestions.length > 0 && (
            <div className="suggestion-chips">
              <span>빠르게 넣기</span>
              {suggestions.slice(0, 4).map((hint) => (
                <button
                  key={hint}
                  type="button"
                  className="chip chip--suggestion"
                  onClick={() => addControlled(hint)}
                >
                  <Icon name="plus" size={13} /> {hint}
                </button>
              ))}
            </div>
          )}
        </div>

        {controlledComplete.length < 2 && (
          <ReviewBubble mood="careful" compact>
            <p>
              실험 결과에 영향을 줄 수 있는 조건이 또 있을까요? 통제변인 카드를
              두 장 이상 채워 볼까요?
            </p>
          </ReviewBubble>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Procedure                                                        */
/* ------------------------------------------------------------------ */

export function ProcedureStep({ design, template, onChange }: StepProps) {
  const [materialDraft, setMaterialDraft] = useState('');
  const materials = design.materials;
  const suggestions = template.materials.filter((item) => !materials.includes(item));

  function addMaterial(value: string) {
    const trimmed = value.trim();
    if (!trimmed || materials.includes(trimmed)) return;
    onChange({ ...design, materials: [...materials, trimmed] });
    setMaterialDraft('');
  }

  function updateStep(index: number, text: string) {
    onChange({
      ...design,
      procedure: design.procedure.map((item, i) => (i === index ? { ...item, text } : item)),
    });
  }

  function addStep() {
    if (design.procedure.length >= 8) return;
    onChange({ ...design, procedure: [...design.procedure, { step: design.procedure.length + 1, text: '' }] });
  }

  function removeStep(index: number) {
    if (design.procedure.length <= 1) return;
    onChange({
      ...design,
      procedure: design.procedure.filter((_, i) => i !== index).map((item, i) => ({ ...item, step: i + 1 })),
    });
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= design.procedure.length) return;
    const next = [...design.procedure];
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...design, procedure: next.map((item, i) => ({ ...item, step: i + 1 })) });
  }

  return (
    <div className="step-content">
      <section className="procedure-block" aria-labelledby="materials-title">
        <div className="procedure-block__head">
          <div>
            <h2 id="materials-title">재료</h2>
            <p>실험을 시작하려면 무엇이 필요할까요? 3개 이상 적어 보세요.</p>
          </div>
          <span className="procedure-block__count mono">{materials.length}개</span>
        </div>
        <div className="material-editor">
          <div className="material-list" aria-live="polite">
            {materials.map((material) => (
              <span className="material-chip" key={material}>
                {material}
                <button
                  type="button"
                  onClick={() => onChange({ ...design, materials: materials.filter((item) => item !== material) })}
                  aria-label={`${material} 지우기`}
                >
                  <Icon name="close" size={13} />
                </button>
              </span>
            ))}
            {materials.length === 0 && <span className="material-empty">아직 재료가 없어요.</span>}
          </div>
          <div className="material-add">
            <label className="sr-only" htmlFor="material-input">
              재료 추가
            </label>
            <input
              id="material-input"
              className="input"
              value={materialDraft}
              onChange={(event) => setMaterialDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addMaterial(materialDraft);
                }
              }}
              placeholder="재료 이름을 적고 Enter"
            />
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => addMaterial(materialDraft)}>
              <Icon name="plus" size={16} /> 추가
            </button>
          </div>
          {suggestions.length > 0 && (
            <div className="suggestion-chips">
              <span>이 실험의 준비물</span>
              {suggestions.map((material) => (
                <button
                  key={material}
                  type="button"
                  className="chip chip--suggestion"
                  onClick={() => addMaterial(material)}
                >
                  <Icon name="plus" size={13} /> {material}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="procedure-block" aria-labelledby="steps-title">
        <div className="procedure-block__head">
          <div>
            <h2 id="steps-title">실험 순서</h2>
            <p>다른 친구가 읽고 그대로 따라 할 수 있게, 순서대로 한 문장씩 써요.</p>
          </div>
          <span className="procedure-block__count mono">{design.procedure.length}단계</span>
        </div>
        <ol className="procedure-list">
          {design.procedure.map((item, index) => (
            <li className="procedure-row" key={item.step}>
              <span className="procedure-row__num mono">{String(index + 1).padStart(2, '0')}</span>
              <div className="field">
                <label className="sr-only" htmlFor={`procedure-${item.step}`}>
                  {index + 1}단계 절차
                </label>
                <textarea
                  id={`procedure-${item.step}`}
                  className="textarea textarea--compact"
                  rows={2}
                  value={item.text}
                  onChange={(event) => updateStep(index, event.target.value)}
                  placeholder={
                    index === 0
                      ? template.procedureHints[0] ?? '첫 번째 단계를 써 보세요.'
                      : index === 1
                        ? template.procedureHints[1] ?? '다음 단계를 써 보세요.'
                        : '다음에 무엇을 할까요?'
                  }
                />
              </div>
              <div className="procedure-row__tools">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => moveStep(index, -1)}
                  disabled={index === 0}
                  aria-label={`${index + 1}단계 위로 옮기기`}
                >
                  <Icon name="arrow-up" size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => moveStep(index, 1)}
                  disabled={index === design.procedure.length - 1}
                  aria-label={`${index + 1}단계 아래로 옮기기`}
                >
                  <Icon name="arrow-down" size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  onClick={() => removeStep(index)}
                  disabled={design.procedure.length <= 1}
                  aria-label={`${index + 1}단계 지우기`}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        {design.procedure.length < 8 && (
          <button type="button" className="add-step-btn" onClick={addStep}>
            <Icon name="plus" size={17} /> 단계 추가
          </button>
        )}
        <div className="measure-callout">
          <Icon name="hint" size={18} />
          <div>
            <strong>측정 방법을 꼭 넣어요</strong>
            <p>
              “언제 재기 시작해서 언제 멈추는지”가 보이면 다른 친구도 똑같이
              따라 할 수 있어요.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Data plan                                                        */
/* ------------------------------------------------------------------ */

export function DataPlanStep({ design, onChange }: StepProps) {
  const trials = design.dataPlan.trials;
  const columns = tableColumnsFor(design);
  const conditions = design.variables.independent[0]?.values ?? [];
  const unit = design.variables.dependent.unit || design.dataPlan.unit;

  function setTrials(next: number) {
    onChange({
      ...design,
      dataPlan: { ...design.dataPlan, trials: Math.max(1, Math.min(6, next)) },
    });
  }

  return (
    <div className="step-content">
      <div className="data-plan-grid">
        <section className="data-plan-card" aria-labelledby="trials-title">
          <div className="data-plan-card__head">
            <span className="data-plan-card__num mono">01</span>
            <h2 id="trials-title">반복 횟수</h2>
            <span className={`data-plan-card__status ${trials >= 3 ? 'is-good' : ''}`}>
              {trials >= 3 ? '충분해요' : '3회 이상 권장'}
            </span>
          </div>
          <div className="trials-stepper" role="group" aria-labelledby="trials-title">
            <button
              type="button"
              className="icon-btn icon-btn--big"
              onClick={() => setTrials(trials - 1)}
              disabled={trials <= 1}
              aria-label="반복 횟수 줄이기"
            >
              <Icon name="minus" size={18} />
            </button>
            <span className="trials-stepper__value mono" aria-live="polite">
              {trials}
              <small>회</small>
            </span>
            <button
              type="button"
              className="icon-btn icon-btn--big"
              onClick={() => setTrials(trials + 1)}
              disabled={trials >= 6}
              aria-label="반복 횟수 늘리기"
            >
              <Icon name="plus" size={18} />
            </button>
          </div>
          {trials < 3 ? (
            <p className="field__error">
              <Icon name="alert" size={14} /> 한 번만 재면 우연인지 알 수 없어요. 3회 이상 재어 볼까요?
            </p>
          ) : (
            <p className="field__hint">같은 조건을 여러 번 재고 평균을 내면 우연을 줄일 수 있어요.</p>
          )}
        </section>

        <section className="data-plan-card" aria-labelledby="unit-title">
          <div className="data-plan-card__head">
            <span className="data-plan-card__num mono">02</span>
            <h2 id="unit-title">단위</h2>
            <span className={`data-plan-card__status ${design.dataPlan.unit.trim() ? 'is-good' : ''}`}>
              {design.dataPlan.unit.trim() ? '정해졌어요' : '단위 필요'}
            </span>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="data-unit">
              무엇으로 잴까요?
            </label>
            <input
              id="data-unit"
              className="input"
              value={design.dataPlan.unit}
              onChange={(event) =>
                onChange({
                  ...design,
                  dataPlan: { ...design.dataPlan, unit: event.target.value },
                })
              }
              placeholder="예: 초"
              list="unit-options"
            />
            <p className="field__hint">종속변인 단위와 같게 맞추는 것이 보통이에요.</p>
          </div>
        </section>

        <section className="data-plan-card data-plan-card--wide" aria-labelledby="graph-title">
          <div className="data-plan-card__head">
            <span className="data-plan-card__num mono">03</span>
            <h2 id="graph-title">그래프 종류</h2>
            <span className="data-plan-card__status">결과를 어떻게 보여줄까요?</span>
          </div>
          <div className="graph-choice" role="radiogroup" aria-labelledby="graph-title">
            {[
              { value: 'line' as const, label: '꺾은선', desc: '값이 어떻게 변하는지 보기 좋아요', icon: 'chart' as const },
              { value: 'bar' as const, label: '막대', desc: '조건별 차이를 비교하기 좋아요', icon: 'chart' as const },
            ].map((option) => (
              <label className={`graph-choice__card ${design.dataPlan.graphType === option.value ? 'is-selected' : ''}`} key={option.value}>
                <input
                  type="radio"
                  name="graph-type"
                  value={option.value}
                  checked={design.dataPlan.graphType === option.value}
                  onChange={() =>
                    onChange({
                      ...design,
                      dataPlan: { ...design.dataPlan, graphType: option.value },
                    })
                  }
                  className="sr-only"
                />
                <span className="graph-choice__preview" aria-hidden="true">
                  <svg viewBox="0 0 80 44">
                    {option.value === 'line' ? (
                      <>
                        <path d="M8 36h64M8 36V8" stroke="var(--line)" strokeWidth="1.5" />
                        <path d="M14 31l18-9 16 5 20-13" fill="none" stroke="var(--teal)" strokeWidth="2.5" strokeLinecap="round" />
                        <circle cx="14" cy="31" r="2.5" fill="var(--orange)" />
                        <circle cx="68" cy="14" r="2.5" fill="var(--orange)" />
                      </>
                    ) : (
                      <>
                        <path d="M8 36h64M8 36V8" stroke="var(--line)" strokeWidth="1.5" />
                        <rect x="16" y="24" width="12" height="12" fill="var(--teal)" rx="1" />
                        <rect x="34" y="18" width="12" height="18" fill="var(--teal)" rx="1" />
                        <rect x="52" y="11" width="12" height="25" fill="var(--orange)" rx="1" />
                      </>
                    )}
                  </svg>
                </span>
                <span className="graph-choice__text">
                  <strong>{option.label} 그래프</strong>
                  <small>{option.desc}</small>
                </span>
                <span className="graph-choice__radio" aria-hidden="true">
                  {design.dataPlan.graphType === option.value && <span />}
                </span>
              </label>
            ))}
          </div>
        </section>
      </div>

      <section className="table-preview" aria-labelledby="table-preview-title">
        <div className="table-preview__head">
          <div>
            <h2 id="table-preview-title">표 미리 보기</h2>
            <p>표의 열은 자동으로 만들어져요. 데이터는 실험실에서 채워집니다.</p>
          </div>
          <span className="table-preview__badge">
            <Icon name="table" size={15} /> {trials}회 반복 · {unit || '단위'}
          </span>
        </div>
        <div className="table-preview__scroll" role="region" aria-label="데이터 표 미리 보기" tabIndex={0}>
          <table className="data-table data-table--preview">
            <caption className="sr-only">설계한 데이터 표의 열 미리 보기</caption>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th scope="col" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(conditions.length ? conditions : [null]).map((value) => (
                <tr key={value ?? 'empty'}>
                  <th scope="row" className="mono">
                    {value !== null
                      ? optionLabel(
                          design.variables.independent[0]?.labels,
                          value,
                          design.variables.independent[0]?.unit ?? '',
                        )
                      : '조건 값'}
                  </th>
                  {Array.from({ length: trials }, (_, index) => (
                    <td key={index} className="mono">
                      —
                    </td>
                  ))}
                  <td className="mono data-table__average">—</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {conditions.length < 2 && (
          <p className="field__note">
            <Icon name="info" size={14} /> 3단계에서 독립변인 값을 2개 이상 정하면 표의 행이 채워져요.
          </p>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Safety                                                           */
/* ------------------------------------------------------------------ */

export function SafetyStep({ design, template, onChange }: StepProps) {
  const checklist = design.safety.checklist;
  const safetyItems = [...template.safety, ...GENERAL_SAFETY];
  const checkedCount = checklist.filter((item) => item.checked).length;
  const risks = detectSafetyRisks(collectDesignText(design));

  function toggle(id: string) {
    onChange({
      ...design,
      safety: {
        ...design.safety,
        checklist: checklist.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item)),
      },
    });
  }

  return (
    <div className="step-content">
      <ReviewBubble mood="careful">
        <p>
          실험을 시작하기 전에, 위험할 수 있는 순간을 모두 찾아볼까요? 모든
          수칙을 확인해야 다음 단계로 갈 수 있어요.
        </p>
      </ReviewBubble>

      <fieldset className="safety-fieldset">
        <legend className="sr-only">안전 수칙 확인</legend>
        <div className="safety-fieldset__head">
          <div>
            <h2>안전 수칙 체크</h2>
            <p>내가 지킬 수 있는 항목을 하나씩 확인해 주세요.</p>
          </div>
          <span className="safety-fieldset__count mono" aria-live="polite">
            {checkedCount}/{checklist.length}
          </span>
        </div>
        <div className="safety-checklist">
          {checklist.map((item) => {
            const found = safetyItems.find((safety) => safety.id === item.id);
            const id = `safety-${item.id}`;
            return (
              <label className={`safety-row ${item.checked ? 'is-checked' : ''}`} key={item.id} htmlFor={id}>
                <input
                  id={id}
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => toggle(item.id)}
                />
                <span className="safety-row__box" aria-hidden="true">
                  {item.checked && <Icon name="check" size={14} />}
                </span>
                <span className="safety-row__text">{found?.text ?? '안전 수칙'}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor="safety-note">
          안전을 위해 더 조심할 점
          <span className="field__required">필수</span>
        </label>
        <textarea
          id="safety-note"
          className="textarea"
          rows={3}
          value={design.safety.note}
          onChange={(event) =>
            onChange({ ...design, safety: { ...design.safety, note: event.target.value } })
          }
          placeholder="예: 가위는 책상에서 교사와 함께 사용하고, 떨어뜨릴 때 얼굴이 닿지 않게 물러선다."
          aria-describedby="safety-note-help"
        />
        <p id="safety-note-help" className="field__hint">
          “조심한다”보다 무엇을 어떻게 조심할지 구체적으로 써요.
        </p>
      </div>

      {risks.length > 0 ? (
        <Notice tone="danger" title="위험한 실험 요소가 보여요" icon={<Icon name="alert" size={19} />}>
          <p>
            설계에서 <strong>{risks.join(', ')}</strong> 관련 내용을 찾았어요. 이
            스튜디오에서는 화학 약품, 불, 전기 콘센트, 동물·사람 대상 실험을
            다루지 않아요. 다른 방법으로 바꿔 주세요.
          </p>
        </Notice>
      ) : checkedCount === checklist.length ? (
        <Notice tone="success" title="안전 수칙을 모두 확인했어요" icon={<Icon name="shield" size={19} />}>
          <p>이제 설계 검토를 받을 준비가 됐어요. 실제 실험은 선생님이 한 번 더 확인합니다.</p>
        </Notice>
      ) : (
        <Notice tone="info" title="아직 확인하지 않은 수칙이 있어요" icon={<Icon name="info" size={19} />}>
          <p>남은 항목을 확인해야 검토를 받을 수 있어요.</p>
        </Notice>
      )}
    </div>
  );
}


