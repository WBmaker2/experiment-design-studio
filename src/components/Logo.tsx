import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className={cn('brand', compact && 'brand--compact')}>
      <span className="brand__mark" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="100%" height="100%">
          <rect x="7" y="5" width="34" height="38" rx="5" fill="#FFFDF7" stroke="currentColor" strokeWidth="2.4" />
          <path d="M15 14h18M15 20h18" stroke="#D8CBB4" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M24 19v8l-5.5 9.4A3 3 0 0 0 21 41h6a3 3 0 0 0 2.6-4.5L24 27"
            fill="#2C7A7B"
            stroke="#1F2A24"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="35" cy="34" r="6" fill="#F28C28" stroke="#1F2A24" strokeWidth="2" />
          <path d="M32.5 34l1.7 1.7 3.2-3.2" stroke="#1F2A24" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        </svg>
      </span>
      <span className="brand__text">
        <span className="brand__name">실험설계 스튜디오</span>
        {!compact && <span className="brand__tag">질문에서 보고서까지</span>}
      </span>
    </span>
  );
}

export function LogoLink({ compact = false, to = '/' }: { compact?: boolean; to?: string }) {
  return (
    <Link to={to} className="brand-link">
      <Logo compact={compact} />
      <span className="sr-only">홈으로</span>
    </Link>
  );
}
