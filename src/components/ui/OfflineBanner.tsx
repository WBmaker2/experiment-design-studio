import { useSyncExternalStore } from 'react';
import { Icon } from '../Icon';
import { useStudio } from '../../context/StudioContext';

function subscribeOnline(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

function onlineSnapshot() {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export function OfflineBanner() {
  const online = useSyncExternalStore(subscribeOnline, onlineSnapshot, () => true);
  const { mode } = useStudio();
  if (online) return null;

  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <Icon name="info" size={16} />
      {mode === 'local'
        ? '오프라인 모드예요. 지금 만드는 기록은 이 기기에만 저장됩니다.'
        : '인터넷이 끊겼어요. 새로고침하면 이 기기에 저장된 체험 모드로 열립니다.'}
    </div>
  );
}
