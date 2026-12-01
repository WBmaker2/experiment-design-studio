import type { ReactNode } from 'react';
import { Icon, type IconName } from '../Icon';
import { cn } from '../../lib/utils';
import type {
  Difficulty,
  IssueSeverity,
  RankName,
  SessionStatus,
} from '../../types';
import { DIFFICULTY_LABEL } from '../../data/studio';

const STATUS_META: Record<
  SessionStatus,
  { label: string; tone: string; icon: IconName }
> = {
  designing: { label: '설계 중', tone: 'teal', icon: 'pencil' },
  reviewing: { label: '검토 중', tone: 'sun', icon: 'refresh' },
  needs_revision: { label: '수정 필요', tone: 'red', icon: 'alert' },
  approved: { label: '시뮬레이션 승인', tone: 'success', icon: 'check' },
  running: { label: '실험 중', tone: 'orange', icon: 'play' },
  analyzing: { label: '분석 중', tone: 'blue', icon: 'chart' },
  report: { label: '보고서 완성', tone: 'ink', icon: 'notebook' },
};

export function StatusBadge({ status, className }: { status: SessionStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span className={cn('status-badge', `status-badge--${meta.tone}`, className)}>
      <Icon name={meta.icon} size={14} />
      {meta.label}
    </span>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span className={cn('difficulty-badge', `difficulty-badge--${difficulty}`)}>
      난이도 · {DIFFICULTY_LABEL[difficulty]}
    </span>
  );
}

const SEVERITY_META: Record<
  IssueSeverity,
  { label: string; icon: IconName; tone: string }
> = {
  critical: { label: '꼭 고쳐요', icon: 'alert', tone: 'red' },
  major: { label: '고쳐 보아요', icon: 'pencil', tone: 'orange' },
  minor: { label: '한 번 더', icon: 'info', tone: 'blue' },
};

export function SeverityBadge({ severity }: { severity: IssueSeverity }) {
  const meta = SEVERITY_META[severity];
  return (
    <span className={cn('severity-badge', `severity-badge--${meta.tone}`)}>
      <Icon name={meta.icon} size={14} />
      {meta.label}
    </span>
  );
}

export function RankBadge({
  rank,
  size = 'md',
}: {
  rank: RankName;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span className={cn('rank-badge', `rank-badge--${size}`, rank === '수석 연구원' && 'rank-badge--gold')}>
      <span className="rank-badge__seal" aria-hidden="true">
        <Icon name="stamp" size={size === 'sm' ? 16 : size === 'lg' ? 26 : 20} />
      </span>
      <span className="rank-badge__text">
        <span className="rank-badge__label">연구 등급</span>
        <strong>{rank}</strong>
      </span>
    </span>
  );
}

export function Tag({
  children,
  tone = 'paper',
  icon,
}: {
  children: ReactNode;
  tone?: 'paper' | 'teal' | 'orange' | 'blue' | 'sun' | 'red';
  icon?: IconName;
}) {
  return (
    <span className={cn('tag', `tag--${tone}`)}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}
