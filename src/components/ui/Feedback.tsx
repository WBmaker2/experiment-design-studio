import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export function ProgressBar({
  value,
  max = 100,
  label,
  tone = 'teal',
  showValue = false,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: 'teal' | 'orange' | 'red' | 'blue';
  showValue?: boolean;
}) {
  const percent = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div className={cn('progress-wrap', `progress-wrap--${tone}`)}>
      <div
        className="progress"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value} / ${max}`}
      >
        <span className="progress__bar" style={{ width: `${percent}%` }} />
      </div>
      {showValue && (
        <span className="progress__value mono" aria-hidden="true">
          {value}/{max}
        </span>
      )}
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  icon,
  children,
  className,
}: {
  tone?: 'info' | 'success' | 'caution' | 'danger';
  title?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('notice', `notice--${tone}`, className)} role={tone === 'danger' ? 'alert' : undefined}>
      {icon && <span className="notice__icon">{icon}</span>}
      <div className="notice__body">
        {title && <strong className="notice__title">{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      {icon && <div className="empty-state__icon">{icon}</div>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
