/**
 * Pure helpers for the Progress tab's strength chart: an estimated one-rep max per week for each lift,
 * from the sets you actually logged.
 */

import { formatWeight } from '@/lib/exerciseNames';
import type { ExerciseHistoryDto, WorkoutHistoryResponse } from '@/types/workoutDtos';

export interface StrengthPoint {
  week: number;
  e1rm: number;
  isDeloadWeek: boolean;
}

export interface LiftSeries {
  exerciseId: string;
  name: string;
  unit: string;
  points: StrengthPoint[];
}

/** Epley's estimate, rounded to 0.5. A single is its own max; reps above 12 say little, so they are capped. */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  const r = Math.min(reps, 12);
  const raw = r === 1 ? weight : weight * (1 + r / 30);
  return Math.round(raw * 2) / 2;
}

const isLiftRow = (e: ExerciseHistoryDto) => !/cardio/i.test(e.category) && e.weeklyHistory.some((w) => w.sets.some((s) => s.weight > 0 && s.actualReps > 0));

/** One point per logged week: the best set's estimate that week. */
export function liftSeries(e: ExerciseHistoryDto): LiftSeries {
  const points = e.weeklyHistory
    .map((w) => ({
      week: w.weekNumber,
      isDeloadWeek: w.isDeloadWeek,
      e1rm: Math.max(0, ...w.sets.map((s) => estimateOneRepMax(s.weight, s.actualReps))),
    }))
    .filter((p) => p.e1rm > 0)
    .sort((a, b) => a.week - b.week);
  const unit = e.weeklyHistory.find((w) => w.sets.length > 0)?.sets[0].weightUnit ?? e.weightUnit;
  return { exerciseId: e.exerciseId, name: e.name, unit: /pound|lb/i.test(unit) ? 'lbs' : 'kg', points };
}

/** Lifts with logged sets, main lifts first, then by how often they were logged. */
export function strengthLifts(history: WorkoutHistoryResponse | null | undefined): LiftSeries[] {
  if (!history) return [];
  return history.exerciseHistories
    .filter(isLiftRow)
    .map((e) => ({ e, s: liftSeries(e) }))
    .filter(({ s }) => s.points.length > 0)
    .sort((a, b) => Number(b.e.category === 'MainLift') - Number(a.e.category === 'MainLift') || b.s.points.length - a.s.points.length)
    .map(({ s }) => s);
}

/** Points from the last `weeks` program weeks (all of them for `null`). */
export function lastWeeks(points: StrengthPoint[], weeks: number | null): StrengthPoint[] {
  if (weeks === null || points.length === 0) return points;
  const latest = points[points.length - 1].week;
  return points.filter((p) => p.week > latest - weeks);
}

/** Latest value and its change from the first point shown. Deload weeks are light on purpose, so they don't count. */
export function headline(points: StrengthPoint[]): { latest: number; change: number } | null {
  const training = points.filter((p) => !p.isDeloadWeek);
  const counted = training.length > 0 ? training : points;
  if (counted.length === 0) return null;
  const latest = counted[counted.length - 1].e1rm;
  return { latest, change: Math.round((latest - counted[0].e1rm) * 2) / 2 };
}

export interface LiftSession {
  key: string;
  date: string;
  /** "75 kg · 5, 5, 5, 5, 9" */
  sets: string;
}

/** A lift's logged sessions, newest first. Sets on different weights are written one by one. */
export function liftSessions(e: ExerciseHistoryDto | undefined): LiftSession[] {
  return (e?.weeklyHistory ?? [])
    .filter((w) => w.sets.length > 0)
    .sort((a, b) => b.weekNumber - a.weekNumber)
    .map((w) => {
      const weights = [...new Set(w.sets.map((s) => s.weight))];
      const reps = (s: { actualReps: number }) => String(s.actualReps);
      const text =
        weights.length === 1
          ? `${weights[0] > 0 ? `${formatWeight(weights[0], w.sets[0].weightUnit)} · ` : ''}${w.sets.map(reps).join(', ')}`
          : w.sets.map((s) => `${formatWeight(s.weight, s.weightUnit)} × ${s.actualReps}`).join(', ');
      const day = w.completedAt ? new Date(w.completedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : `Week ${w.weekNumber}`;
      return { key: `${w.weekNumber}-${w.completedAt ?? ''}`, date: w.isDeloadWeek ? `${day} · Deload` : day, sets: text };
    });
}
