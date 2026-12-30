/** The finish screen's headline: the AMRAP set that did best. */

import { shortExerciseName } from '@/lib/exerciseNames';
import { outcomeToStatus } from '@/lib/outcomeStatus';
import type { CompleteDayResult } from '@/features/workout/workoutSessionTypes';
import type { GymSessionState } from './gymSession';

export interface BestResult {
  headline: string;
  detail: string;
}

/** "Bench Press goes up." / "9 reps, 4 over target." Null when no lift beat its target or the server moved nothing. */
export function bestResult(state: GymSessionState, result: Pick<CompleteDayResult, 'progressionChanges'> | null | undefined): BestResult | null {
  const wentUp = new Set((result?.progressionChanges ?? []).filter((c) => outcomeToStatus(c.change) === 'success').map((c) => c.exerciseId));
  const best = state.lifts
    .filter((l) => wentUp.has(l.exerciseId))
    .map((l) => {
      const amrap = l.sets.find((s) => s.isAmrap && s.done);
      return { name: shortExerciseName(l.name), reps: amrap?.reps ?? 0, over: amrap ? amrap.reps - amrap.plannedReps : 0 };
    })
    .sort((a, b) => b.over - a.over)[0];
  if (!best) return null;
  return {
    headline: `${best.name} goes up.`,
    detail: best.over > 0 ? `${best.reps} reps, ${best.over} over target.` : 'You hit every set.',
  };
}
