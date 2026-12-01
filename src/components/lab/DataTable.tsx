import type { SimulationCondition } from '../../types';
import { cn } from '../../lib/utils';

function display(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/0$/, '');
}

export function DataTable({
  conditions,
  unit,
  caption,
  highlightValue,
  dense = false,
  captionVisible = true,
}: {
  conditions: SimulationCondition[];
  unit: string;
  caption: string;
  highlightValue?: number;
  dense?: boolean;
  captionVisible?: boolean;
}) {
  if (!conditions.length) return null;
  const trials = Math.max(...conditions.map((condition) => condition.trials.length));
  return (
    <div className={cn('data-table-wrap', dense && 'data-table-wrap--dense')} role="region" aria-label={`${caption} 표`} tabIndex={0}>
      <table className={cn('data-table', dense && 'data-table--dense')}>
        <caption className={captionVisible ? 'data-table__caption' : 'sr-only'}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">조건</th>
            {Array.from({ length: trials }, (_, index) => (
              <th scope="col" key={index}>
                {index + 1}차
              </th>
            ))}
            <th scope="col" className="data-table__average">
              평균
            </th>
          </tr>
        </thead>
        <tbody>
          {conditions.map((condition) => (
            <tr
              key={condition.condition}
              className={cn(highlightValue === condition.value && 'is-highlight')}
            >
              <th scope="row">{condition.condition}</th>
              {Array.from({ length: trials }, (_, index) => (
                <td key={index} className="mono">
                  {condition.trials[index] !== undefined ? display(condition.trials[index]) : '—'}
                </td>
              ))}
              <td className="mono data-table__average">
                {display(condition.average)}
                {unit && <span className="data-table__unit"> {unit}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
