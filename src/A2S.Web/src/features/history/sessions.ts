/** Finished sessions, newest first, each with what was done and which lifts went up afterwards. */

import type { ExerciseHistoryDto, WorkoutHistoryResponse } from '@/types/workoutDtos';
import { shortExerciseName } from '@/lib/exerciseNames';
import { setsText } from '@/features/progress/strength';

export interface PastSession {
  key: string;
  week: number;
  day: number;
  isDeload: boolean;
  completedAt: string;
  /** "Tue 29 Dec" */
  date: string;
  exercises: { id: string; name: string; detail: string }[];
  /** Short names of the lifts whose training max or weight rose after this session. */
  wentUp: string[];
}

/** Did the next session start from a higher number than this one? Unknown (no snapshot) counts as no. */
function wentUp(e: ExerciseHistoryDto, week: number): boolean {
  const weeks = [...e.weeklyHistory].sort((a, b) => a.weekNumber - b.weekNumber);
  const i = weeks.findIndex((w) => w.weekNumber === week);
  if (i < 0 || weeks[i].isDeloadWeek) return false;
  const next = weeks[i + 1];
  const pairs = [
    [weeks[i].trainingMaxAtWeek, next ? next.trainingMaxAtWeek : e.trainingMax],
    [weeks[i].weightAtWeek, next ? next.weightAtWeek : e.currentWeight],
  ];
  const known = pairs.find(([before, after]) => before != null && after != null);
  return known !== undefined && known[1]! > known[0]!;
}

export function pastSessions(history: WorkoutHistoryResponse | null | undefined): PastSession[] {
  if (!history) return [];
  const byId = new Map(history.exerciseHistories.map((e) => [e.exerciseId, e]));
  return [...history.completedActivities]
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .map((a) => ({
      key: `${a.weekNumber}-${a.dayNumber}-${a.completedAt}`,
      week: a.weekNumber,
      day: a.dayNumber,
      isDeload: a.isDeloadWeek,
      completedAt: a.completedAt,
      date: new Date(a.completedAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''),
      exercises: a.performances
        .filter((p) => p.cardioSummary || p.completedSets.length > 0)
        .map((p) => ({
          id: p.exerciseId,
          name: shortExerciseName(byId.get(p.exerciseId)?.name ?? 'Removed exercise'),
          detail: `${p.cardioSummary ?? setsText(p.completedSets)}${p.wasSubstituted ? ' · replaced that day' : ''}`,
        })),
      wentUp: a.performances.flatMap((p) => {
        const e = byId.get(p.exerciseId);
        return e && !p.wasSubstituted && wentUp(e, a.weekNumber) ? [shortExerciseName(e.name)] : [];
      }),
    }));
}

/** "Bench up", "3 lifts up", or nothing. */
export function wentUpText(names: string[]): string | null {
  if (names.length === 0) return null;
  return names.length === 1 ? `${names[0]} up` : `${names.length} lifts up`;
}

/** Sessions under their program week, keeping the order they come in. */
export function byWeek(sessions: PastSession[]): { week: number; isDeload: boolean; sessions: PastSession[] }[] {
  const groups: { week: number; isDeload: boolean; sessions: PastSession[] }[] = [];
  for (const s of sessions) {
    const last = groups[groups.length - 1];
    if (last?.week === s.week) last.sessions.push(s);
    else groups.push({ week: s.week, isDeload: s.isDeload, sessions: [s] });
  }
  return groups;
}

/** Every logged set of the given plans as a CSV file's text. */
export function historyCsv(plans: WorkoutHistoryResponse[]): string {
  const rows: (string | number)[][] = [['Plan', 'Exercise', 'Day', 'Week', 'Block', 'Date', 'Set', 'Weight', 'Unit', 'Reps', 'AMRAP', 'Volume']];
  for (const plan of plans)
    for (const e of plan.exerciseHistories)
      for (const w of e.weeklyHistory)
        for (const s of w.sets)
          rows.push([
            plan.workoutName, e.name, e.assignedDay, w.weekNumber, w.blockNumber, w.completedAt ? new Date(w.completedAt).toLocaleDateString('en-GB') : '',
            s.setNumber, s.weight, s.weightUnit, s.actualReps, s.wasAmrap ? 'Yes' : 'No', s.weight * s.actualReps,
          ]);
  return rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
}
