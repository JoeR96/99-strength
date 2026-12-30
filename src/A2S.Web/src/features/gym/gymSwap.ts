/**
 * Replacing a lift mid-session. The swap is for today unless it is kept: the planned exercise's progression
 * waits, and Hevy gets what was actually lifted. Pure steps, like `gymSession.ts`.
 */

import type { ExerciseTemplate } from '@/types/workout';
import type { GymLift, GymSessionState } from './gymSession';

const mapLift = (state: GymSessionState, index: number, change: (l: GymLift) => GymLift): GymSessionState => ({
  ...state,
  lifts: state.lifts.map((l, i) => (i === index ? change(l) : l)),
});

/** A lift can be replaced until one of its sets is ticked: logged sets belong to the exercise they were done on. */
export function canReplace(lift: GymLift): boolean {
  return !lift.extraSet?.done && lift.sets.every((s) => !s.done && !s.leftDone);
}

/** Same sets and reps with the new exercise; its weight is asked for on the first set. */
export function replaceLift(state: GymSessionState, index: number, template: Pick<ExerciseTemplate, 'name' | 'equipment'>): GymSessionState {
  return mapLift(state, index, (lift) => ({
    ...lift,
    name: template.name,
    sets: lift.sets.map((s) => ({ ...s, plannedWeight: 0, weight: 0, reps: s.plannedReps, isAmrap: false, done: false, leftDone: false })),
    extraSet: null,
    trainingMaxPending: false,
    intensity: null,
    unilateral: false,
    substitution: { original: lift.substitution?.original ?? lift, equipment: template.equipment, kept: false, counts: false },
  }));
}

export function undoReplace(state: GymSessionState, index: number): GymSessionState {
  return mapLift(state, index, (lift) => (lift.substitution && !lift.substitution.kept ? lift.substitution.original : lift));
}

/** The plan now has the new exercise. `counts`: today's sets move its progression (same kind as before). */
export function keepReplacement(state: GymSessionState, index: number, counts: boolean): GymSessionState {
  return mapLift(state, index, (lift) => (lift.substitution ? { ...lift, substitution: { ...lift.substitution, kept: true, counts } } : lift));
}

export function setLiftNote(state: GymSessionState, index: number, note: string): GymSessionState {
  return mapLift(state, index, (lift) => ({ ...lift, note: note.trim() === '' ? null : note.trim().slice(0, 500) }));
}
