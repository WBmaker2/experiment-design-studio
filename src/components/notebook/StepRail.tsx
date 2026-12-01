import { STEPS } from '../../data/studio';
import type { ExperimentDesign } from '../../types';
import { getStepState } from '../../lib/design';
import { Icon } from '../Icon';
import { cn } from '../../lib/utils';

export function StepRail({
  current,
  design,
  onSelect,
  readOnly = false,
}: {
  current: number;
  design: ExperimentDesign;
  onSelect?: (step: number) => void;
  readOnly?: boolean;
}) {
  const completed = STEPS.filter((step) => getStepState(design, step.n).complete).length;
  return (
    <nav className="step-rail" aria-label="설계 노트 단계">
      <div className="step-rail__head">
        <span className="step-rail__kicker">설계 노트</span>
        <span className="step-rail__progress mono">
          {completed}/{STEPS.length}
        </span>
      </div>
      <ol>
        {STEPS.map((step) => {
          const state = getStepState(design, step.n);
          const isCurrent = step.n === current;
          const visibleStatus = state.complete ? '완료' : isCurrent ? '작성 중' : '이어서 쓰기';
          return (
            <li key={step.n}>
              <button
                type="button"
                className={cn(
                  'step-rail__item',
                  isCurrent && 'is-current',
                  state.complete && 'is-complete',
                )}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`${String(step.n).padStart(2, '0')} ${step.short} ${visibleStatus}`}
                onClick={() => onSelect?.(step.n)}
                disabled={readOnly}
              >
                <span className="step-rail__num" aria-hidden="true">
                  {state.complete ? <Icon name="check" size={16} /> : String(step.n).padStart(2, '0')}
                </span>
                <span className="step-rail__label">
                  <strong>{step.short}</strong>
                  <small>{state.complete ? '완료' : isCurrent ? '작성 중' : '이어서 쓰기'}</small>
                </span>
                {isCurrent && <span className="step-rail__marker" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="step-rail__note">
        <Icon name="info" size={14} />
        입력은 자동으로 저장돼요.
      </p>
    </nav>
  );
}

export function DesignProgress({ design }: { design: ExperimentDesign }) {
  const completed = STEPS.filter((step) => getStepState(design, step.n).complete).length;
  return (
    <div className="design-progress" aria-label={`설계 노트 ${STEPS.length}단계 중 ${completed}단계 완료`}>
      <div className="design-progress__meta">
        <span>설계 노트</span>
        <span className="mono">
          {completed}/{STEPS.length}
        </span>
      </div>
      <div className="design-progress__track">
        {STEPS.map((step) => {
          const state = getStepState(design, step.n);
          return (
            <span
              key={step.n}
              className={cn('design-progress__seg', state.complete && 'is-complete')}
              title={`${step.n}. ${step.short}`}
            />
          );
        })}
      </div>
    </div>
  );
}
