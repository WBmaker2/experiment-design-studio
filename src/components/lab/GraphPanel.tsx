import { useId, useState } from 'react';
import type { SimulationCondition } from '../../types';
import { DataTable } from './DataTable';
import { Icon } from '../Icon';
import { cn } from '../../lib/utils';

function niceMax(value: number): { max: number; step: number } {
  if (value <= 0) return { max: 1, step: 0.25 };
  if (value <= 5) {
    const step = 0.5;
    return { max: Math.ceil((value * 1.12) / step) * step, step };
  }
  if (value <= 20) {
    const step = 2;
    return { max: Math.ceil((value * 1.1) / step) * step, step };
  }
  if (value <= 100) {
    const step = 10;
    return { max: Math.ceil((value * 1.1) / step) * step, step };
  }
  const step = 20;
  return { max: Math.ceil((value * 1.1) / step) * step, step };
}

function tickLabel(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1);
}

export function GraphPanel({
  conditions,
  unit,
  graphType,
  metricLabel,
  title,
  caption,
  highlightValue,
  className,
}: {
  conditions: SimulationCondition[];
  unit: string;
  graphType: 'line' | 'bar';
  metricLabel: string;
  title: string;
  caption: string;
  highlightValue?: number;
  className?: string;
}) {
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  if (!conditions.length) return null;

  const width = 560;
  const height = 300;
  const margin = { top: 34, right: 20, bottom: 56, left: 58 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const maxAverage = Math.max(...conditions.map((condition) => condition.average), 0);
  const { max: yMax, step } = niceMax(maxAverage);
  const ticks = Math.max(2, Math.round(yMax / step));
  const slot = plotWidth / conditions.length;
  const xFor = (index: number) => margin.left + slot * (index + 0.5);
  const yFor = (value: number) => margin.top + plotHeight - (value / yMax) * plotHeight;

  const points = conditions.map((condition, index) => ({
    ...condition,
    x: xFor(index),
    y: yFor(condition.average),
  }));
  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L${points[points.length - 1].x},${margin.top + plotHeight} L${points[0].x},${margin.top + plotHeight} Z`
      : '';
  const barWidth = Math.min(64, slot * 0.46);

  const summary = conditions
    .map((condition) => `${condition.condition} 평균 ${condition.average} ${unit}`)
    .join(', ');

  return (
    <figure className={cn('graph-panel', className)}>
      <div className="graph-panel__head">
        <figcaption id={titleId}>
          <span className="graph-panel__title">{title}</span>
          <span className="graph-panel__caption">{caption}</span>
        </figcaption>
        <button
          type="button"
          className="btn btn--quiet btn--sm graph-panel__toggle no-print"
          onClick={() => setShowTable((current) => !current)}
          aria-pressed={showTable}
        >
          <Icon name={showTable ? 'chart' : 'table'} size={16} />
          {showTable ? '그래프로 보기' : '표로 보기'}
        </button>
      </div>
      {showTable ? (
        <DataTable conditions={conditions} unit={unit} caption={caption} highlightValue={highlightValue} />
      ) : (
        <div className="graph-scroll" role="region" aria-label={`${title} 그래프. 좌우로 스크롤할 수 있어요.`} tabIndex={0}>
          <svg
            className={cn('graph-svg', graphType === 'bar' ? 'graph-svg--bar' : 'graph-svg--line')}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-labelledby={titleId}
            aria-label={`${title}. ${summary}`}
          >
            <rect
              x={margin.left}
              y={margin.top}
              width={plotWidth}
              height={plotHeight}
              fill="var(--paper-3)"
              stroke="var(--line)"
            />
            {Array.from({ length: ticks + 1 }, (_, index) => {
              const value = (yMax / ticks) * index;
              const y = yFor(value);
              return (
                <g key={index}>
                  <line
                    x1={margin.left}
                    x2={margin.left + plotWidth}
                    y1={y}
                    y2={y}
                    stroke="var(--grid)"
                    strokeDasharray={index === 0 ? undefined : '3 5'}
                  />
                  <text x={margin.left - 10} y={y + 4} textAnchor="end" className="graph-axis-text">
                    {tickLabel(value)}
                  </text>
                </g>
              );
            })}
            <text x={margin.left} y={18} className="graph-axis-title">
              {metricLabel}
              {unit ? ` (${unit})` : ''}
            </text>

            {graphType === 'bar' &&
              points.map((point, index) => (
                <rect
                  key={point.condition}
                  className="graph-bar"
                  x={point.x - barWidth / 2}
                  y={point.y}
                  width={barWidth}
                  height={Math.max(2, margin.top + plotHeight - point.y)}
                  rx={5}
                  fill={highlightValue === point.value ? 'var(--orange)' : 'var(--teal)'}
                  style={{ animationDelay: `${index * 90}ms` }}
                />
              ))}

            {graphType === 'line' && (
              <>
                {areaPath && <path d={areaPath} fill="var(--teal-tint)" opacity="0.75" />}
                <path d={linePath} className="graph-line" pathLength={1} fill="none" stroke="var(--teal)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
              </>
            )}

            {points.map((point) => (
              <g key={point.condition}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={highlightValue === point.value ? 8 : 6}
                  fill={highlightValue === point.value ? 'var(--orange)' : 'var(--paper-3)'}
                  stroke={highlightValue === point.value ? 'var(--orange-deep)' : 'var(--teal)'}
                  strokeWidth="3"
                  className="graph-point"
                />
                <text
                  x={point.x}
                  y={point.y - 14}
                  textAnchor="middle"
                  className="graph-value-text"
                >
                  {point.average}
                </text>
                <text x={point.x} y={height - 26} textAnchor="middle" className="graph-axis-text">
                  {point.condition}
                </text>
              </g>
            ))}
            <line
              x1={margin.left}
              x2={margin.left + plotWidth}
              y1={margin.top + plotHeight}
              y2={margin.top + plotHeight}
              stroke="var(--ink)"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      )}
      {!showTable && (
        <p className="graph-scroll-hint">
          <Icon name="arrow-left" size={13} /> 좌우로 밀어 모든 조건을 확인해요.
        </p>
      )}
    </figure>
  );
}
