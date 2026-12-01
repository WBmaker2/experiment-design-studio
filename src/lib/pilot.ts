import type { DesignSession, PilotMetrics } from '../types';

function latestReview(session: DesignSession) {
  return session.reviews[session.reviews.length - 1];
}

function average(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function computePilotMetrics(
  sessions: DesignSession[],
  classroomId = 'all',
): PilotMetrics {
  const filtered = sessions.filter(
    (session) => classroomId === 'all' || session.classroomId === classroomId,
  );
  const reviewed = filtered.filter((session) => session.reviews.length > 0);
  const withScore = (key: 'variables' | 'hypothesis' | 'procedure' | 'dataPlan', min: number) =>
    reviewed.filter((session) => {
      const review = latestReview(session);
      return review && review.scores[key] >= min;
    }).length;
  const totalReviewed = Math.max(1, reviewed.length);
  const analyses = filtered.filter((session) => typeof session.analysisScore === 'number');
  const completed = filtered.filter((session) => session.report);

  const byStudent = new Map<string, DesignSession[]>();
  for (const session of analyses) {
    const list = byStudent.get(session.studentUid) ?? [];
    list.push(session);
    byStudent.set(session.studentUid, list);
  }
  const improvements: number[] = [];
  for (const list of byStudent.values()) {
    if (list.length < 2) continue;
    const ordered = list
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const first = ordered[0].analysisScore;
    const last = ordered[ordered.length - 1].analysisScore;
    if (typeof first === 'number' && typeof last === 'number') {
      improvements.push(last - first);
    }
  }

  const durations = completed
    .map((session) => {
      const created = new Date(session.createdAt).getTime();
      const finished = new Date(session.report?.createdAt ?? session.updatedAt).getTime();
      return (finished - created) / 60_000;
    })
    .filter((minutes) => Number.isFinite(minutes) && minutes > 0 && minutes < 240);

  return {
    totalSessions: filtered.length,
    students: new Set(filtered.map((session) => session.studentUid)).size,
    completionRate: filtered.length
      ? Math.round((completed.length / filtered.length) * 100)
      : 0,
    variableAccuracy: Math.round((withScore('variables', 20) / totalReviewed) * 100),
    hypothesisReady: Math.round((withScore('hypothesis', 16) / totalReviewed) * 100),
    procedureReady: Math.round((withScore('procedure', 14) / totalReviewed) * 100),
    dataReady: Math.round((withScore('dataPlan', 8) / totalReviewed) * 100),
    analysisAverage: analyses.length
      ? Math.round(
          average(
            analyses
              .map((session) => session.analysisScore)
              .filter((score): score is number => typeof score === 'number'),
          ),
        )
      : 0,
    analysisImprovement: improvements.length
      ? Math.round(average(improvements))
      : null,
    averageMinutes: durations.length ? Math.round(average(durations)) : null,
    hintsUsed: filtered.reduce((sum, session) => sum + session.hintsUsed, 0),
    safetyFlags: filtered.filter((session) => session.safetyFlags.length > 0).length,
    reviews: filtered.reduce((sum, session) => sum + session.reviews.length, 0),
  };
}
