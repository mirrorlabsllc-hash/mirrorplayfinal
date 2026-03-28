export interface ScoreBreakdown {
  clarity: number;
  emotionalControl: number;
  assertiveness: number;
  empathy: number;
  effectiveness: number;
}

export interface UserStats {
  sessionsCompleted: number;
  averageClarity: number;
  averageEmotionalControl: number;
  averageAssertiveness: number;
  averageEmpathy: number;
  averageEffectiveness: number;
  lastBreakdown: ScoreBreakdown | null;
  previousBreakdown: ScoreBreakdown | null;
}

export function createDefaultStats(): UserStats {
  return {
    sessionsCompleted: 0,
    averageClarity: 50,
    averageEmotionalControl: 50,
    averageAssertiveness: 50,
    averageEmpathy: 50,
    averageEffectiveness: 50,
    lastBreakdown: null,
    previousBreakdown: null,
  };
}

export function updateStats(
  stats: UserStats,
  breakdown: ScoreBreakdown
): UserStats {
  const n = stats.sessionsCompleted + 1;

  return {
    sessionsCompleted: n,
    averageClarity:
      (stats.averageClarity * stats.sessionsCompleted + breakdown.clarity) / n,
    averageEmotionalControl:
      (stats.averageEmotionalControl * stats.sessionsCompleted + breakdown.emotionalControl) / n,
    averageAssertiveness:
      (stats.averageAssertiveness * stats.sessionsCompleted + breakdown.assertiveness) / n,
    averageEmpathy:
      (stats.averageEmpathy * stats.sessionsCompleted + breakdown.empathy) / n,
    averageEffectiveness:
      (stats.averageEffectiveness * stats.sessionsCompleted + breakdown.effectiveness) / n,
    lastBreakdown: { ...breakdown },
    previousBreakdown: stats.lastBreakdown ? { ...stats.lastBreakdown } : null,
  };
}
