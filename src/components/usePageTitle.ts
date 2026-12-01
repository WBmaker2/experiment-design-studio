import { useEffect } from 'react';

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · 실험설계 스튜디오`;
  }, [title]);
}
