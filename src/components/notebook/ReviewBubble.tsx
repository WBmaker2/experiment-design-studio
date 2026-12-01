import type { ReactNode } from 'react';
import { Lumi, type LumiMood } from '../Lumi';

export function ReviewBubble({
  children,
  mood = 'curious',
  name = '루미',
  compact = false,
}: {
  children: ReactNode;
  mood?: LumiMood;
  name?: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'lumi-bubble lumi-bubble--compact' : 'lumi-bubble'}>
      <Lumi mood={mood} size={compact ? 58 : 84} decorative />
      <div className="lumi-bubble__body">
        <span className="lumi-bubble__name">{name}</span>
        <div className="lumi-bubble__text">{children}</div>
      </div>
    </div>
  );
}
