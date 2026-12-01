import type { DesignScores } from '../../types';
import { RUBRIC } from '../../data/studio';
import { cn } from '../../lib/utils';

export function RubricBar({
  rubricKey,
  scores,
  showDescription = true,
  highlight = false,
}: {
  rubricKey: keyof DesignScores;
  scores: DesignScores;
  showDescription?: boolean;
  highlight?: boolean;
}) {
  const meta = RUBRIC.find((item) => item.key === rubricKey);
  if (!meta) return null;
  const earned = scores[rubricKey];
  const percent = Math.round((earned / meta.max) * 100);
  const tone = percent >= 85 ? 'good' : percent >= 60 ? 'mid' : 'low';
  return (
    <div className={cn('rubric-row', highlight && 'rubric-row--highlight')}>
      <div className="rubric-row__head">
        <span className="rubric-row__label">{meta.label}</span>
        <span className="rubric-row__score mono">
          {earned}
          <span className="rubric-row__max">/{meta.max}</span>
        </span>
      </div>
      <div
        className={cn('rubric-bar', `rubric-bar--${tone}`)}
        role="progressbar"
        aria-label={`${meta.label} 점수`}
        aria-valuemin={0}
        aria-valuemax={meta.max}
        aria-valuenow={earned}
        aria-valuetext={`${meta.label} ${earned}점, ${meta.max}점 만점`}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      {showDescription && <p className="rubric-row__description">{meta.description}</p>}
    </div>
  );
}

export function RubricList({
  scores,
  showDescription = true,
  highlight,
}: {
  scores: DesignScores;
  showDescription?: boolean;
  highlight?: keyof DesignScores | null;
}) {
  return (
    <div className="rubric-list">
      {RUBRIC.map((item) => (
        <RubricBar
          key={item.key}
          rubricKey={item.key}
          scores={scores}
          showDescription={showDescription}
          highlight={highlight === item.key}
        />
      ))}
    </div>
  );
}
