/**
 * Joins a lift's history across plans. Lifts are matched by name. Weeks of earlier plans count back from the active
 * plan's first week (0, -1, -2 …) by the calendar, so sorting by week and the gaps between plans stay right.
 */

import type { ExerciseHistoryDto, WeeklyPerformanceDto, WorkoutHistoryResponse } from '@/types/workoutDtos';

const WEEK_MS = 7 * 86_400_000;
const key = (name: string) => name.trim().toLowerCase();

function firstDay(current: WorkoutHistoryResponse | null | undefined): number {
  const days = (current?.completedActivities ?? []).map((a) => Date.parse(a.completedAt)).filter(Number.isFinite);
  if (days.length > 0) return Math.min(...days);
  return current?.startedAt ? Date.parse(current.startedAt) : Date.now();
}

function countedBack(w: WeeklyPerformanceDto, start: number): WeeklyPerformanceDto {
  return { ...w, weekNumber: Math.min(0, Math.floor((Date.parse(w.completedAt!) - start) / WEEK_MS) + 1) };
}

export function joinHistory(current: WorkoutHistoryResponse | null | undefined, earlier: WorkoutHistoryResponse[]): ExerciseHistoryDto[] {
  const start = firstDay(current);
  const before = new Map<string, ExerciseHistoryDto>();
  for (const e of earlier.flatMap((h) => h.exerciseHistories)) {
    const weeks = e.weeklyHistory.filter((w) => w.completedAt).map((w) => countedBack(w, start));
    if (weeks.length === 0) continue;
    const seen = before.get(key(e.name));
    // The newest plan comes first, so its copy of the lift keeps its name and id.
    before.set(key(e.name), seen ? { ...seen, weeklyHistory: [...seen.weeklyHistory, ...weeks] } : { ...e, weeklyHistory: weeks });
  }
  const now = current?.exerciseHistories ?? [];
  const names = new Set(now.map((e) => key(e.name)));
  return [
    ...now.map((e) => ({ ...e, weeklyHistory: [...(before.get(key(e.name))?.weeklyHistory ?? []), ...e.weeklyHistory] })),
    ...[...before].filter(([name]) => !names.has(name)).map(([, e]) => e),
  ];
}
