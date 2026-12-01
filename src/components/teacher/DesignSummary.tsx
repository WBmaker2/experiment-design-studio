import type { ReactNode } from 'react';
import type { DesignSession, ExperimentTemplate } from '../../types';
import { GENERAL_SAFETY } from '../../data/studio';
import { getStepState, hypothesisText } from '../../lib/design';
import { valuesLabel } from '../../lib/template';
import { Icon } from '../Icon';

function StepSection({
  step,
  title,
  complete,
  children,
}: {
  step: number;
  title: string;
  complete: boolean;
  children: ReactNode;
}) {
  return (
    <section className="summary-section">
      <header className="summary-section__head">
        <span className="summary-section__num mono">{String(step).padStart(2, '0')}</span>
        <h3>{title}</h3>
        <span className={`summary-section__state ${complete ? 'is-complete' : ''}`}>
          <Icon name={complete ? 'check' : 'pencil'} size={13} />
          {complete ? '완료' : '미완료'}
        </span>
      </header>
      <div className="summary-section__body">{children}</div>
    </section>
  );
}

export function DesignSummary({
  session,
  template,
}: {
  session: DesignSession;
  template: ExperimentTemplate;
}) {
  const design = session.design;
  const independent = design.variables.independent.filter((item) => item.name.trim());
  const controlled = design.variables.controlled.filter((item) => item.name.trim());
  const safetyItems = [...template.safety, ...GENERAL_SAFETY];
  const checked = design.safety.checklist.filter((item) => item.checked).length;

  return (
    <div className="design-summary">
      <StepSection step={1} title="질문" complete={getStepState(design, 1).complete}>
        {design.question ? (
          <p className="summary-quote">{design.question}</p>
        ) : (
          <p className="summary-empty">아직 질문이 없어요.</p>
        )}
      </StepSection>

      <StepSection step={2} title="가설" complete={getStepState(design, 2).complete}>
        {design.hypothesis.ifClause || design.hypothesis.thenClause || design.hypothesis.becauseClause ? (
          <p className="summary-hypothesis">{hypothesisText(design)}</p>
        ) : (
          <p className="summary-empty">아직 가설이 없어요.</p>
        )}
        <div className="summary-hypothesis-meta">
          <span>
            방향 ·{' '}
            {design.hypothesis.direction === 'increase'
              ? '증가'
              : design.hypothesis.direction === 'decrease'
                ? '감소'
                : design.hypothesis.direction === 'difference'
                  ? '차이'
                  : '미정'}
          </span>
        </div>
      </StepSection>

      <StepSection step={3} title="변인" complete={getStepState(design, 3).complete}>
        <div className="summary-vars">
          <div className="summary-var summary-var--ind">
            <span className="summary-var__label">독립변인</span>
            {independent.length ? (
              independent.map((item) => (
                <div key={item.id} className="summary-var__row">
                  <strong>{item.name || '이름 없음'}</strong>
                  <span className="mono">
                    {item.values.length
                      ? valuesLabel(item.values, item.unit, item.labels)
                      : '값 없음'}
                  </span>
                </div>
              ))
            ) : (
              <span className="summary-empty">없음</span>
            )}
            {independent.length > 1 && (
              <span className="summary-var__warning">
                <Icon name="alert" size={13} /> 독립변인이 {independent.length}개예요
              </span>
            )}
          </div>
          <div className="summary-var summary-var--dep">
            <span className="summary-var__label">종속변인</span>
            <strong>{design.variables.dependent.name || '이름 없음'}</strong>
            <span>{design.variables.dependent.unit || '단위 없음'}</span>
            <p>{design.variables.dependent.howToMeasure || '측정 방법이 없어요.'}</p>
          </div>
          <div className="summary-var summary-var--con">
            <span className="summary-var__label">통제변인</span>
            {controlled.length ? (
              <ul>
                {controlled.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong>
                    <span>{item.howToKeep || '유지 방법 없음'}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="summary-empty">없음</span>
            )}
          </div>
        </div>
      </StepSection>

      <StepSection step={4} title="절차" complete={getStepState(design, 4).complete}>
        <div className="summary-materials">
          <span className="summary-materials__label">재료</span>
          {design.materials.length ? (
            <ul className="summary-chips">
              {design.materials.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <span className="summary-empty">재료 없음</span>
          )}
        </div>
        {design.procedure.filter((item) => item.text.trim()).length ? (
          <ol className="summary-procedure">
            {design.procedure.map((item, index) =>
              item.text.trim() ? (
                <li key={item.step}>
                  <span className="mono">{index + 1}</span>
                  <p>{item.text}</p>
                </li>
              ) : null,
            )}
          </ol>
        ) : (
          <p className="summary-empty">아직 절차가 없어요.</p>
        )}
      </StepSection>

      <StepSection step={5} title="데이터 계획" complete={getStepState(design, 5).complete}>
        <dl className="summary-data-plan">
          <div>
            <dt>반복</dt>
            <dd className="mono">{design.dataPlan.trials}회</dd>
          </div>
          <div>
            <dt>단위</dt>
            <dd>{design.dataPlan.unit || '없음'}</dd>
          </div>
          <div>
            <dt>그래프</dt>
            <dd>{design.dataPlan.graphType === 'line' ? '꺾은선' : '막대'}</dd>
          </div>
        </dl>
        <div className="summary-table">
          <table>
            <caption className="sr-only">설계한 데이터 표의 열</caption>
            <thead>
              <tr>
                {design.dataPlan.tableColumns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {design.dataPlan.tableColumns.map((column, index) => (
                  <td key={column} className={index === 0 ? 'mono' : 'summary-table__empty'}>
                    {index === 0 ? '측정값' : '—'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </StepSection>

      <StepSection step={6} title="안전" complete={getStepState(design, 6).complete}>
        <div className="summary-safety">
          <span className="summary-safety__count">
            <Icon name="shield" size={15} /> {checked}/{design.safety.checklist.length} 확인
          </span>
          {session.safetyFlags.length > 0 && (
            <span className="summary-safety__flags">
              <Icon name="alert" size={13} /> {session.safetyFlags.join(' · ')}
            </span>
          )}
          <ul>
            {design.safety.checklist.map((item) => {
              const text = safetyItems.find((safety) => safety.id === item.id)?.text ?? item.id;
              return (
                <li key={item.id} className={item.checked ? 'is-checked' : ''}>
                  <Icon name={item.checked ? 'check' : 'close'} size={14} />
                  {text}
                </li>
              );
            })}
          </ul>
          <p className="summary-safety__note">
            <strong>안전 메모</strong> {design.safety.note || '작성하지 않았어요.'}
          </p>
        </div>
      </StepSection>
    </div>
  );
}
