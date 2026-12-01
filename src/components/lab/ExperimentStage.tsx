import { cn } from '../../lib/utils';
import type { SimulationKind } from '../../types';
import { SIMULATION_KIND_LABEL } from '../../data/studio';
import { ExperimentIcon } from '../ExperimentIcon';

export function PaperHelicopterArt({
  className,
  spinning = false,
}: {
  className?: string;
  spinning?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 160 140"
      className={cn('paper-heli', spinning && 'is-spinning', className)}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="paper-heli__shadow" cx="80" cy="132" rx="38" ry="5" fill="rgba(31,42,36,.14)" />
      <g className="paper-heli__rotor">
        <rect x="17" y="15" width="126" height="9" rx="4.5" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="3" transform="rotate(-2 80 20)" />
        <path d="M80 15v9" stroke="var(--ink)" strokeWidth="2" opacity=".5" />
        <path d="M24 24l8 4M136 24l-8 4" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" opacity=".4" />
      </g>
      <rect x="77" y="22" width="6" height="20" rx="2" fill="var(--teal-deep)" stroke="var(--ink)" strokeWidth="2.5" />
      <path d="M80 40L28 51l6 13 46-11z" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M80 40l52 11-6 13-46-11z" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M47 53l26-7M113 53l-26-7" stroke="var(--line)" strokeWidth="2" />
      <path d="M66 48h28l6 18-9 31H69l-9-31z" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M68 64h24M69 96h22" stroke="var(--line)" strokeWidth="2" />
      <path d="M73 55h14" stroke="var(--orange)" strokeWidth="4" strokeLinecap="round" />
      <rect x="89" y="82" width="10" height="26" rx="5" fill="var(--blue)" stroke="var(--ink)" strokeWidth="2.2" transform="rotate(8 94 95)" />
      <path d="M92 88v12" stroke="var(--paper-3)" strokeWidth="2" strokeLinecap="round" transform="rotate(8 94 95)" />
      <g className="paper-heli__sparkles" stroke="var(--teal)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M31 84v8M27 88h8" />
        <path d="M130 94v6M127 97h6" />
      </g>
    </svg>
  );
}

export function PendulumArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 230" className={cn('pendulum-art', className)} aria-hidden="true" focusable="false">
      <ellipse cx="110" cy="213" rx="58" ry="6" fill="rgba(31,42,36,.12)" />
      <rect x="34" y="24" width="152" height="10" rx="5" fill="var(--teal-deep)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="44" y="30" width="10" height="172" rx="4" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="26" y="196" width="168" height="12" rx="6" fill="var(--orange)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M110 34v-8M88 18h44" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
      <path d="M40 40v168" stroke="var(--line)" strokeWidth="2" strokeDasharray="4 6" />
      <g className="pendulum-art__arm">
        <line x1="110" y1="34" x2="110" y2="154" stroke="var(--ink)" strokeWidth="2.6" />
        <circle cx="110" cy="166" r="14" fill="var(--blue)" stroke="var(--ink)" strokeWidth="3" />
        <circle cx="105" cy="161" r="4" fill="var(--paper-3)" opacity=".7" />
      </g>
      <path d="M110 34a64 64 0 0 1 50 30" stroke="var(--line)" strokeWidth="2" strokeDasharray="3 5" fill="none" />
      <text x="166" y="72" fill="var(--ink-soft)" fontSize="11" fontFamily="var(--font-mono)">
        15°
      </text>
    </svg>
  );
}

export function ExperimentStage({
  kind,
  running,
  hasRun,
  average,
  unit,
  focusLabel,
  measureLabel,
  runKey,
}: {
  kind: SimulationKind;
  running: boolean;
  hasRun: boolean;
  average?: number;
  unit: string;
  focusLabel: string;
  measureLabel: string;
  runKey: number;
}) {
  return (
    <div
      className={cn(
        'experiment-stage',
        `experiment-stage--${kind}`,
        running && 'is-running',
        hasRun && !running && 'is-complete',
      )}
      aria-hidden="true"
    >
      {kind === 'paper_helicopter' && (
        <>
          <div className="stage-ruler">
            <span>2m</span>
            <span>1m</span>
            <span>0</span>
          </div>
          <div className="stage-line stage-line--top" />
          <div className="stage-line stage-line--mid" />
          <div className="stage-line stage-line--bottom" />
        </>
      )}
      <div className="stage-grid" />
      <div className="stage-flyer" key={runKey}>
        {kind === 'paper_helicopter' ? (
          <PaperHelicopterArt spinning={running} />
        ) : kind === 'pendulum' ? (
          <PendulumArt />
        ) : (
          <ExperimentIcon kind={kind} size={190} className="stage-kind-icon" />
        )}
      </div>
      <div className="stage-floor">
        <span className="stage-floor__label">
          {kind === 'paper_helicopter' ? '바닥' : '실험대'}
        </span>
      </div>
      <div className="stage-timer">
        <span className="stage-timer__label">
          {running ? '측정 중' : hasRun ? `평균 ${measureLabel}` : '측정 준비'}
        </span>
        <span className="stage-timer__value mono">
          {running ? (
            <span className="stage-timer__dots">···</span>
          ) : hasRun && average !== undefined ? (
            average
          ) : (
            '—'
          )}
        </span>
        <span className="stage-timer__unit">{unit}</span>
        <span className="stage-timer__condition">{focusLabel}</span>
      </div>
      <span className="stage-tape">실험실 · {SIMULATION_KIND_LABEL[kind]}</span>
    </div>
  );
}
