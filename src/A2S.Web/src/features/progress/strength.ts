/**
 * Pure helpers for the Progress tab's strength chart: an estimated one-rep max per week for each lift,
 * from the sets you actually logged.
 */

import { formatWeight } from '@/lib/exerciseNames';
import type { CompletedSetHistoryDto, ExerciseHistoryDto, WeeklyPerformanceDto } from '@/types/workoutDtos';

export interface StrengthPoint {
  week: number;
  e1rm: number;
  isDeloadWeek: boolean;
  completedAt?: string;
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

/** One point per logged week: the best set's estimate that week. An earlier plan can have trained a lift twice in one. */
export function liftSeries(e: ExerciseHistoryDto): LiftSeries {
  const byWeek = new Map<number, StrengthPoint>();
  for (const w of e.weeklyHistory) {
    const e1rm = Math.max(0, ...w.sets.map((s) => estimateOneRepMax(s.weight, s.actualReps)));
    if (e1rm > (byWeek.get(w.weekNumber)?.e1rm ?? 0)) byWeek.set(w.weekNumber, { week: w.weekNumber, isDeloadWeek: w.isDeloadWeek, e1rm, completedAt: w.completedAt });
  }
  const points = [...byWeek.values()].sort((a, b) => a.week - b.week);
  const unit = e.weeklyHistory.find((w) => w.sets.length > 0)?.sets[0].weightUnit ?? e.weightUnit;
  return { exerciseId: e.exerciseId, name: e.name, unit: /pound|lb/i.test(unit) ? 'lbs' : 'kg', points };
}

/** Lifts with logged sets, main lifts first, then by how often they were logged. */
export function strengthLifts(lifts: ExerciseHistoryDto[]): LiftSeries[] {
  return lifts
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

/** "75 kg · 5, 5, 5, 5, 9"; sets on different weights are written one by one. */
export function setsText(sets: CompletedSetHistoryDto[]): string {
  if (sets.length === 0) return '';
  const { weight, weightUnit } = sets[0];
  if (sets.some((s) => s.weight !== weight)) return sets.map((s) => `${formatWeight(s.weight, s.weightUnit)} × ${s.actualReps}`).join(', ');
  return `${weight > 0 ? `${formatWeight(weight, weightUnit)} · ` : ''}${sets.map((s) => s.actualReps).join(', ')}`;
}

export interface BestSet {
  reps: number;
  weight: string;
  date: string;
}

/** The heaviest set at each rep count worth beating: a lighter set for fewer reps is left out. At most five. */
export function bestSets(e: ExerciseHistoryDto): BestSet[] {
  const best = new Map<number, { weight: number; unit: string; date: string }>();
  for (const w of [...e.weeklyHistory].sort(oldestFirst))
    for (const s of w.sets)
      if (s.weight > 0 && s.actualReps > 0 && s.weight > (best.get(s.actualReps)?.weight ?? 0))
        best.set(s.actualReps, { weight: s.weight, unit: s.weightUnit, date: sessionDate(w) });
  const all = [...best].map(([reps, b]) => ({ reps, ...b })).sort((a, b) => a.reps - b.reps);
  return all
    .filter((x) => !all.some((y) => y.reps > x.reps && y.weight >= x.weight))
    .slice(0, 5)
    .map((x) => ({ reps: x.reps, weight: formatWeight(x.weight, x.unit), date: x.date }));
}

const oldestFirst = (a: WeeklyPerformanceDto, b: WeeklyPerformanceDto) => a.weekNumber - b.weekNumber || (a.completedAt ?? '').localeCompare(b.completedAt ?? '');

const sessionDate = (w: WeeklyPerformanceDto) =>
  w.completedAt ? new Date(w.completedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : `Week ${w.weekNumber}`;

/** A lift's logged sessions, newest first. */
export function liftSessions(e: ExerciseHistoryDto | undefined): LiftSession[] {
  return (e?.weeklyHistory ?? [])
    .filter((w) => w.sets.length > 0)
    .sort((a, b) => oldestFirst(b, a))
    .map((w) => {
      const day = sessionDate(w);
      return { key: `${w.weekNumber}-${w.completedAt ?? ''}`, date: w.isDeloadWeek ? `${day} · Deload` : day, sets: setsText(w.sets) };
    });
}
