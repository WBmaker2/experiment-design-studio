import { useStudio } from '../context/StudioContext';
import { Icon } from './Icon';
import { cn } from '../lib/utils';

export function Toast() {
  const { toast, dismissToast } = useStudio();
  if (!toast) return null;
  const icon = toast.tone === 'caution' ? 'alert' : toast.tone === 'info' ? 'info' : 'check';
  return (
    <div className={cn('toast', `toast--${toast.tone}`)} role="status" aria-live="polite">
      <span className="toast__icon">
        <Icon name={icon} size={18} />
      </span>
      <span className="toast__message">{toast.message}</span>
      <button type="button" className="toast__close" onClick={dismissToast} aria-label="알림 닫기">
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
