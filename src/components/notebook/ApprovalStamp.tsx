import { cn } from '../../lib/utils';

type StampKind = 'simulation' | 'revision' | 'report' | 'real';

const STAMP_COPY: Record<StampKind, { top: string; main: string; bottom: string }> = {
  simulation: { top: '시뮬레이션', main: '승인', bottom: '실험 실행 가능' },
  revision: { top: '검토 결과', main: '수정 필요', bottom: '다시 설계해요' },
  report: { top: '실험 노트', main: '완성', bottom: '보고서 저장됨' },
  real: { top: '실제 실험', main: '승인', bottom: '교사 확인 완료' },
};

function stampDate(date?: string): string {
  if (!date) return '';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

export function ApprovalStamp({
  kind = 'simulation',
  date,
  className,
  animate = false,
}: {
  kind?: StampKind;
  date?: string;
  className?: string;
  animate?: boolean;
}) {
  const copy = STAMP_COPY[kind];
  return (
    <div
      className={cn(
        'stamp-badge',
        `stamp-badge--${kind}`,
        animate && 'stamp-badge--animate',
        className,
      )}
      role="img"
      aria-label={`${copy.top} ${copy.main}${date ? `, ${stampDate(date)}` : ''}`}
    >
      <span className="stamp-badge__inner">
        <span className="stamp-badge__top">{copy.top}</span>
        <span className="stamp-badge__main">{copy.main}</span>
        <span className="stamp-badge__bottom">{copy.bottom}</span>
        {date && <span className="stamp-badge__date mono">{stampDate(date)}</span>}
      </span>
    </div>
  );
}
