/** One-line texts for gym mode's lifts and sets. */

import { formatWeight } from '@/lib/exerciseNames';
import { needsWeight, type GymLift, type GymSet } from './gymSession';

/** "5 × 5 @ 70 %" for a lift without a training max. */
export function pendingSummary(lift: GymLift): string {
  const reps = lift.sets[0]?.plannedReps ?? 0;
  const pct = lift.intensity ? ` @ ${Math.round(lift.intensity * 100)} %` : '';
  return `${lift.sets.length} × ${reps}${pct}`;
}

/** "3 × 10 · 40 kg", for a lift that is not open. */
export function liftSummary(lift: GymLift): string {
  if (lift.trainingMaxPending) return pendingSummary(lift);
  const first = lift.sets[0];
  if (!first) return '';
  const reps = [...new Set(lift.sets.map((s) => (s.isAmrap ? `${s.plannedReps}+` : String(s.plannedReps))))];
  return `${lift.sets.length} × ${reps.join(', ')}${first.weight > 0 ? ` · ${formatWeight(first.weight, lift.unit)}` : ''}`;
}

/** "75 kg × 5+", or what is known while the weight is not. */
export function setSummary(set: GymSet, lift: GymLift): string {
  const reps = set.isAmrap && !set.done ? `${set.plannedReps}+` : String(set.reps);
  if (lift.trainingMaxPending && set.weight === 0) {
    return lift.intensity ? `${reps} @ ${Math.round(lift.intensity * 100)} %` : `${reps} reps`;
  }
  if (needsWeight(lift, set)) return `Add ${lift.unit} × ${reps}`;
  return set.weight === 0 ? `${reps} reps` : `${formatWeight(set.weight, lift.unit)} × ${reps}`;
}
