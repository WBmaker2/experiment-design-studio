import { cn } from '../lib/utils';

export type LumiMood = 'curious' | 'thinking' | 'careful' | 'approve' | 'oops';

const MOOD_LABEL: Record<LumiMood, string> = {
  curious: '궁금한 표정으로 묻는 루미',
  thinking: '생각하고 있는 루미',
  careful: '안전을 살피는 조심스러운 루미',
  approve: '기뻐하며 승인하는 루미',
  oops: '미안한 표정의 루미',
};

function Eyes({ mood }: { mood: LumiMood }) {
  if (mood === 'approve') {
    return (
      <>
        <path d="M63 60q6-7 12 0" stroke="#FBF7EC" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <path d="M85 60q6-7 12 0" stroke="#FBF7EC" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      </>
    );
  }
  if (mood === 'thinking') {
    return (
      <>
        <path d="M63 58h12" stroke="#FBF7EC" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="92" cy="57" r="5" fill="#FBF7EC" />
        <circle cx="93.5" cy="55.5" r="2" fill="#12201B" />
      </>
    );
  }
  if (mood === 'careful') {
    return (
      <>
        <circle cx="69" cy="58" r="6.2" fill="#FBF7EC" />
        <circle cx="69" cy="58" r="2.1" fill="#12201B" />
        <circle cx="91" cy="58" r="6.2" fill="#FBF7EC" />
        <circle cx="91" cy="58" r="2.1" fill="#12201B" />
        <path d="M61 48l8 3M99 48l-8 3" stroke="#FBF7EC" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
      </>
    );
  }
  if (mood === 'oops') {
    return (
      <>
        <circle cx="69" cy="58" r="4.8" fill="#FBF7EC" />
        <circle cx="70.5" cy="59" r="1.6" fill="#12201B" />
        <circle cx="91" cy="58" r="4.8" fill="#FBF7EC" />
        <circle cx="89.5" cy="59" r="1.6" fill="#12201B" />
        <path d="M62 45l6 4M98 45l-6 4" stroke="#FBF7EC" strokeWidth="2.2" strokeLinecap="round" opacity=".6" />
      </>
    );
  }
  return (
    <>
      <circle cx="69" cy="58" r="5.4" fill="#FBF7EC" />
      <circle cx="70.6" cy="57.6" r="2.1" fill="#12201B" />
      <circle cx="91" cy="58" r="5.4" fill="#FBF7EC" />
      <circle cx="92.6" cy="57.6" r="2.1" fill="#12201B" />
    </>
  );
}

function Mouth({ mood }: { mood: LumiMood }) {
  if (mood === 'approve') {
    return <path d="M72 80q8 8 16 0" stroke="var(--ink)" strokeWidth="2.6" fill="none" strokeLinecap="round" />;
  }
  if (mood === 'thinking') {
    return <path d="M76 83q4-2 8 0" stroke="var(--ink)" strokeWidth="2.6" fill="none" strokeLinecap="round" />;
  }
  if (mood === 'careful') {
    return <path d="M74 83h12" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />;
  }
  if (mood === 'oops') {
    return <circle cx="80" cy="84" r="3.2" fill="var(--ink)" />;
  }
  return <path d="M75 81q5 4 10 0" stroke="var(--ink)" strokeWidth="2.6" fill="none" strokeLinecap="round" />;
}

interface LumiProps {
  mood?: LumiMood;
  size?: number;
  className?: string;
  decorative?: boolean;
  bob?: boolean;
}

export function Lumi({
  mood = 'curious',
  size = 120,
  className,
  decorative = false,
  bob = true,
}: LumiProps) {
  return (
    <svg
      className={cn('lumi', bob && 'lumi--bob', className)}
      style={{ width: size, height: size }}
      viewBox="0 0 160 160"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : MOOD_LABEL[mood]}
      aria-hidden={decorative ? true : undefined}
    >
      <ellipse cx="80" cy="151" rx="36" ry="5.5" fill="rgba(31,42,36,.14)" />
      <line x1="80" y1="30" x2="80" y2="16" stroke="var(--ink)" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="80" cy="12" r="6" fill="var(--orange)" stroke="var(--ink)" strokeWidth="3" />
      <circle cx="36" cy="62" r="7.5" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="3" />
      <circle cx="124" cy="62" r="7.5" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="40" y="28" width="80" height="66" rx="23" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="3.5" />
      <rect x="50" y="45" width="60" height="28" rx="14" fill="var(--teal-deep)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M58 54q6-6 15-6" stroke="rgba(255,255,255,.28)" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <Eyes mood={mood} />
      <Mouth mood={mood} />
      <circle cx="63" cy="77" r="3.4" fill="var(--orange)" opacity=".32" />
      <circle cx="97" cy="77" r="3.4" fill="var(--orange)" opacity=".32" />
      <path d="M50 104Q38 110 34 124" stroke="var(--ink)" strokeWidth="11" strokeLinecap="round" fill="none" />
      <path d="M50 104Q38 110 34 124" stroke="var(--paper-2)" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      <path d="M110 104q12 6 16 20" stroke="var(--ink)" strokeWidth="11" strokeLinecap="round" fill="none" />
      <path d="M110 104q12 6 16 20" stroke="var(--paper-2)" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      <rect x="48" y="94" width="64" height="44" rx="18" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="3.5" />
      <rect x="64" y="104" width="32" height="24" rx="8" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="2.4" />
      <circle cx="80" cy="116" r="6.5" fill="var(--teal)" />
      <path d="M77 116l2 2 4-4" stroke="var(--paper-3)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="58" y="138" width="16" height="8" rx="4" fill="var(--teal-deep)" stroke="var(--ink)" strokeWidth="2.4" />
      <rect x="86" y="138" width="16" height="8" rx="4" fill="var(--teal-deep)" stroke="var(--ink)" strokeWidth="2.4" />
      <circle cx="34" cy="126" r="5" fill="var(--orange)" stroke="var(--ink)" strokeWidth="2.4" />
      <circle cx="126" cy="126" r="5" fill="var(--orange)" stroke="var(--ink)" strokeWidth="2.4" />
    </svg>
  );
}
