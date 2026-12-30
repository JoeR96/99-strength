/** Pure helpers for the Train tab: one row per session of a program week, done or still to do. */

import type { CycleDto, PlannedExerciseDto } from '@/api/workouts';
import type { WorkoutDto } from '@/types/workoutDtos';
import { setSummary } from '@/features/current/cycle';
import { shortExerciseName } from '@/lib/exerciseNames';

export interface WeekSession {
  day: number;
  label: string;
  /** "Squat · Leg Curl · Treadmill": the first exercises and the cardio. */
  summary: string;
  status: 'done' | 'next' | 'todo';
}

export const isDeloadWeek = (week: number) => week % 7 === 0;

export function sessionLabel(cycle: CycleDto | null | undefined, day: number): string {
  return cycle?.sessions.find((s) => s.day === day)?.label ?? `Day ${day}`;
}

function summaryOf(workout: WorkoutDto, cycle: CycleDto | null | undefined, day: number): string {
  const names = workout.exercises
    .filter((e) => e.assignedDay === day)
    .sort((a, b) => a.orderInDay - b.orderInDay)
    .map((e) => shortExerciseName(e.name));
  const cardio = cycle?.sessions.find((s) => s.day === day)?.plan.cardio?.name;
  const shown = names.slice(0, cardio ? 2 : 3);
  const rest = names.length - shown.length;
  return [...shown, ...(rest > 0 ? [`${rest} more`] : []), ...(cardio ? [cardio] : [])].join(' · ');
}

/** The sessions of `week`. Weeks behind the current one are done, weeks ahead are still to do. */
export function weekSessions(workout: WorkoutDto, cycle: CycleDto | null | undefined, week: number): WeekSession[] {
  const done = new Set(workout.completedDaysInCurrentWeek);
  const next = cycle?.sessions.find((s) => s.isCurrent && s.week === workout.currentWeek)?.day ?? workout.currentDay;
  return Array.from({ length: workout.daysPerWeek }, (_, i) => i + 1).map((day) => ({
    day,
    label: sessionLabel(cycle, day),
    summary: summaryOf(workout, cycle, day),
    status:
      week < workout.currentWeek || (week === workout.currentWeek && done.has(day))
        ? 'done'
        : week === workout.currentWeek && day === next
          ? 'next'
          : 'todo',
  }));
}

/** Splits a one-line summary for a two-column row: "4 × 5, 1 × 10+ · 100 kg" → sets on the left, weight on the right. */
export function setsAndWeight(exercise: PlannedExerciseDto): { sets: string; weight: string | null } {
  if (exercise.cardioBlock) return { sets: setSummary(exercise), weight: null };
  const [sets, weight] = setSummary(exercise).split(' · ');
  if (exercise.metadata.isTrainingMaxPending) return { sets, weight: 'Set weight' };
  if (exercise.metadata.isWeightPending) return { sets, weight: 'Weight to set' };
  return { sets, weight: weight ?? null };
}
