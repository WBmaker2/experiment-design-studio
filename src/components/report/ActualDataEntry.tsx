import { useMemo, useState } from 'react';
import type { DesignSession, ExperimentTemplate } from '../../types';
import { useStudio } from '../../context/StudioContext';
import { DataTable } from '../lab/DataTable';
import { Button } from '../ui/Button';
import { Icon } from '../Icon';
import { average, formatNumber } from '../../lib/utils';
import { cn } from '../../lib/utils';

interface RowState {
  value: number;
  label: string;
  trials: string[];
}

function buildRows(session: DesignSession, template: ExperimentTemplate): RowState[] {
  const independent = session.design.variables.independent[0];
  const values = (
    independent?.values?.length ? independent.values : template.simulation.independent.values
  )
    .filter((value) => Number.isFinite(value))
    .slice()
    .sort((a, b) => a - b);
  const requiredTrials = Math.max(3, session.design.dataPlan.trials);
  return values.map((value) => {
    const saved = session.actualData?.conditions.find((condition) => condition.value === value);
    return {
      value,
      label:
        independent?.labels?.[String(value)] ??
        `${value}${independent?.unit ? ` ${independent.unit}` : ''}`,
      trials: Array.from({ length: requiredTrials }, (_, index) =>
        saved?.trials[index] !== undefined ? String(saved.trials[index]) : '',
      ),
    };
  });
}

export function ActualDataEntry({
  session,
  template,
}: {
  session: DesignSession;
  template: ExperimentTemplate;
}) {
  const { saveActualData, notify } = useStudio();
  const requiredTrials = Math.max(3, session.design.dataPlan.trials);
  const [editing, setEditing] = useState(!session.actualData);
  const [rows, setRows] = useState<RowState[]>(() => buildRows(session, template));
  const [note, setNote] = useState(session.actualData?.note ?? '');
  const [busy, setBusy] = useState(false);
  const unit = session.design.variables.dependent.unit;
  const complete = useMemo(
    () =>
      rows.every((row) =>
        row.trials.every((trial) => trial.trim() !== '' && Number.isFinite(Number(trial))),
      ),
    [rows],
  );

  if (!session.teacherApproved) {
    return (
      <section className="panel report-actual report-actual--locked" aria-labelledby="actual-data-title">
        <div className="panel__head">
          <div>
            <span className="eyebrow">실제 실험</span>
            <h2 id="actual-data-title">측정값 입력</h2>
          </div>
          <span className="report-actual__icon">
            <Icon name="lock" size={19} />
          </span>
        </div>
        <p>
          선생님이 실제 실험을 승인하면 여기에서 직접 잰 값을 입력할 수 있어요.
          시뮬레이션 데이터와 실제 데이터는 구분해서 표시됩니다.
        </p>
      </section>
    );
  }

  if (session.actualData && !editing) {
    return (
      <section className="panel report-actual" aria-labelledby="actual-data-title">
        <div className="panel__head">
          <div>
            <span className="eyebrow">실제 측정 데이터</span>
            <h2 id="actual-data-title">내가 직접 잰 값</h2>
          </div>
          <span className="report-actual__badge">
            <Icon name="check" size={13} /> 실제 측정
          </span>
        </div>
        <DataTable
          conditions={session.actualData.conditions}
          unit={session.actualData.unit}
          caption={`내가 입력한 실제 실험 ${session.actualData.conditions.length}개 조건의 측정값과 평균`}
          dense
        />
        {session.actualData.note && (
          <p className="report-actual__note">
            <Icon name="pencil" size={14} /> {session.actualData.note}
          </p>
        )}
        <Button
          variant="quiet"
          size="sm"
          icon="pencil"
          onClick={() => {
            setRows(buildRows(session, template));
            setNote(session.actualData?.note ?? '');
            setEditing(true);
          }}
        >
          측정값 다시 입력
        </Button>
      </section>
    );
  }

  function updateTrial(rowIndex: number, trialIndex: number, value: string) {
    setRows((current) =>
      current.map((row, index) =>
        index === rowIndex
          ? {
              ...row,
              trials: row.trials.map((trial, i) => (i === trialIndex ? value : trial)),
            }
          : row,
      ),
    );
  }

  async function handleSave() {
    if (busy) return;
    if (!complete) {
      notify('모든 조건의 측정값을 채워 주세요.', 'caution');
      return;
    }
    setBusy(true);
    const ok = await saveActualData(
      session.id,
      rows.map((row) => ({ value: row.value, trials: row.trials.map(Number) })),
      note,
    );
    setBusy(false);
    if (ok) {
      setEditing(false);
      notify('실제 실험 측정값을 저장했어요.');
    }
  }

  return (
    <section className="panel report-actual" aria-labelledby="actual-data-title">
      <div className="panel__head">
        <div>
          <span className="eyebrow">실제 실험</span>
          <h2 id="actual-data-title">직접 잰 값 입력</h2>
        </div>
        <span className="report-actual__badge">
          <Icon name="pencil" size={13} /> 교사 승인됨
        </span>
      </div>
      <p className="report-actual__intro">
        실제 실험을 했다면 조건마다 {requiredTrials}회 측정한 값을 적어 주세요. 입력한 값은
        시뮬레이션과 별도로 표시돼요.
      </p>
      <div className={cn('actual-table', !complete && 'is-incomplete')} role="group" aria-label="실제 실험 측정값 입력">
        <div
          className="actual-table__head"
          aria-hidden="true"
          style={{ gridTemplateColumns: `140px repeat(${requiredTrials}, minmax(70px, 1fr)) 84px` }}
        >
          <span>조건</span>
          {Array.from({ length: requiredTrials }, (_, index) => (
            <span key={index}>{index + 1}차</span>
          ))}
          <span>평균</span>
        </div>
        {rows.map((row, rowIndex) => {
          const numbers = row.trials.map(Number).filter((value) => Number.isFinite(value));
          return (
            <div
              className="actual-table__row"
              key={row.value}
              style={{ gridTemplateColumns: `140px repeat(${requiredTrials}, minmax(70px, 1fr)) 84px` }}
            >
              <strong>{row.label}</strong>
              {row.trials.map((trial, trialIndex) => (
                <label key={trialIndex}>
                  <span className="sr-only">
                    {row.label} {trialIndex + 1}차 측정값 ({unit})
                  </span>
                  <input
                    className="input input--compact"
                    inputMode="decimal"
                    value={trial}
                    onChange={(event) => updateTrial(rowIndex, trialIndex, event.target.value)}
                    placeholder="—"
                  />
                </label>
              ))}
              <span className="actual-table__average mono">
                {numbers.length === row.trials.length && numbers.length
                  ? formatNumber(average(numbers), 2)
                  : '—'}
                <small>{unit}</small>
              </span>
            </div>
          );
        })}
      </div>
      <label className="field__label" htmlFor="actual-note">
        실제 실험 메모 <span className="field__hint">(선택)</span>
      </label>
      <textarea
        id="actual-note"
        className="textarea textarea--compact"
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="예: 실제 실험은 2m 높이에서 3회씩 측정했어요."
      />
      <div className="report-actual__actions">
        <Button icon="check" onClick={handleSave} disabled={busy} aria-busy={busy}>
          {busy ? '저장 중…' : '측정값 저장'}
        </Button>
        {session.actualData && (
          <Button variant="quiet" onClick={() => setEditing(false)}>
            취소
          </Button>
        )}
      </div>
      <p className="field__hint">
        <Icon name="info" size={13} /> 실제 측정값은 선생님 승인 후에만 저장돼요.
      </p>
    </section>
  );
}
