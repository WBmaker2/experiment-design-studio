import type { DesignSession, SessionStatus } from '../types';

export function sessionPath(session: Pick<DesignSession, 'id' | 'status'>): string {
  switch (session.status) {
    case 'reviewing':
      return `/student/review/${session.id}`;
    case 'approved':
    case 'running':
      return `/student/lab/${session.id}`;
    case 'analyzing':
      return `/student/analysis/${session.id}`;
    case 'report':
      return `/student/report/${session.id}`;
    default:
      return `/student/design/${session.id}`;
  }
}

export function sessionActionLabel(status: SessionStatus): string {
  switch (status) {
    case 'reviewing':
      return '검토 결과 보기';
    case 'approved':
      return '실험실로 가기';
    case 'running':
      return '실험실로 가기';
    case 'analyzing':
      return '분석 이어가기';
    case 'report':
      return '보고서 보기';
    case 'needs_revision':
      return '설계 고치기';
    default:
      return '설계 이어가기';
  }
}

export function teacherDesignPath(sessionId: string): string {
  return `/teacher/designs/${sessionId}`;
}
