import { useEffect, useId, useSyncExternalStore } from 'react';
import { Icon } from '../Icon';
import { cn } from '../../lib/utils';
import { buttonClass } from './Button';
import {
  speechSnapshot,
  speechSupported,
  stopSpeech,
  stopSpeechFor,
  subscribeSpeech,
  toggleSpeech,
} from '../../lib/speech';

export function ReadAloudButton({
  text,
  label = '이 내용 읽어 주기',
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const id = useId();
  const snapshot = useSyncExternalStore(subscribeSpeech, speechSnapshot, () => ({
    state: 'idle' as const,
    id: null,
  }));
  const active = snapshot.id === id;
  const state = active ? snapshot.state : 'idle';

  useEffect(() => {
    return () => stopSpeechFor(id);
  }, [id]);

  if (!speechSupported() || !text.trim()) return null;

  return (
    <span className={cn('read-aloud', className)}>
      <button
        type="button"
        className={cn(buttonClass({ variant: 'quiet', size: 'sm' }), 'read-aloud__button')}
        aria-label={
          state === 'playing'
            ? '읽기를 잠시 멈춥니다'
            : state === 'paused'
              ? '읽기를 이어서 합니다'
              : label
        }
        aria-pressed={active}
        onClick={() => toggleSpeech(id, text)}
      >
        <Icon
          name={state === 'playing' ? 'pause' : state === 'paused' ? 'play' : 'speaker'}
          size={16}
        />
        <span>{state === 'playing' ? '읽는 중' : state === 'paused' ? '이어 읽기' : '읽어 주기'}</span>
      </button>
      {active && (
        <button
          type="button"
          className="read-aloud__stop"
          aria-label="읽기 그만두기"
          onClick={stopSpeech}
        >
          <Icon name="close" size={14} />
        </button>
      )}
      <span className="sr-only" aria-live="polite">
        {state === 'playing' ? '읽는 중입니다.' : state === 'paused' ? '읽기를 잠시 멈췄습니다.' : ''}
      </span>
    </span>
  );
}
