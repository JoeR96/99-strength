/** What was lifted the last time an exercise was done, for the "Last time" column. */

import type { WorkoutHistoryResponse } from '@/types/workoutDtos';

export interface LastSet {
  weight: number;
  reps: number;
  wasAmrap: boolean;
}

/** The newest logged sets for each exercise, in set order. Days another exercise was done instead are skipped. */
export function lastTimeByExercise(history: WorkoutHistoryResponse | null | undefined): Map<string, LastSet[]> {
  const latest = new Map<string, LastSet[]>();
  const newestFirst = [...(history?.completedActivities ?? [])].sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  for (const activity of newestFirst) {
    for (const p of activity.performances) {
      if (p.wasSubstituted || p.completedSets.length === 0 || latest.has(p.exerciseId)) continue;
      latest.set(
        p.exerciseId,
        [...p.completedSets].sort((a, b) => a.setNumber - b.setNumber).map((s) => ({ weight: s.weight, reps: s.actualReps, wasAmrap: s.wasAmrap }))
      );
    }
  }
  return latest;
}
