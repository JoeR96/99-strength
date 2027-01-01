/**
 * Pure rules for home sessions: the three lengths, what a finished session worked, weekly totals from the
 * history, and which session is furthest behind.
 */

import type { PlayerState, PlayerStep } from '@/features/routines/routinePlayer';
import { PREP_SECONDS, buildSteps } from '@/features/routines/routinePlayer';
import { addDays, weekStartLocal, type LocalDate } from '@/lib/localDate';
import { MobilityRoutineKind, type DrillWorkDto, type HomeSessionKey, type HomeSessionLogDto, type MobilityRoutineDto } from '@/types/mobility';
import { POSTURE_AREAS, STRETCH_AREAS, drillInfo } from './drills';

export const SESSION_LENGTHS = ['short', 'medium', 'long'] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];

export const toLength = (value: string | null): SessionLength => SESSION_LENGTHS.find((l) => l === value) ?? 'medium';

/** Short is one set of each (the first four moves of Whole body); long is one more set of everything that counts. */
export function withLength(routine: MobilityRoutineDto, length: SessionLength): MobilityRoutineDto {
  if (length === 'medium' || !routine.homeSession) return routine;
  if (length === 'long') return { ...routine, drills: routine.drills.map((d) => (drillInfo(d.name)?.area ? { ...d, sets: d.sets + 1 } : d)) };
  const drills = routine.homeSession === 'whole' ? routine.drills.slice(0, 4) : routine.drills;
  return { ...routine, drills: drills.map((d) => ({ ...d, sets: 1 })) };
}

/** Seconds a step takes for the clock; a rep counts as three. */
const stepTime = (step: PlayerStep) => step.seconds ?? step.amount * 3;

/** What the finished steps add up to, one entry per drill. */
export function workDone(steps: PlayerStep[], done: boolean[]): DrillWorkDto[] {
  const byDrill = new Map<string, { left: number; right: number; both: number; sets: number }>();
  steps.forEach((step, i) => {
    if (!done[i]) return;
    const sum = byDrill.get(step.drillName) ?? { left: 0, right: 0, both: 0, sets: 0 };
    sum[step.side ?? 'both'] += stepTime(step);
    sum.sets += 1;
    byDrill.set(step.drillName, sum);
  });
  return [...byDrill].map(([drill, s]) => ({ drill, area: drillInfo(drill)?.area ?? null, seconds: s.both + Math.max(s.left, s.right), sets: s.sets }));
}

/** Everything in the routine, for "Mark as complete". */
export function plannedWork(routine: MobilityRoutineDto): DrillWorkDto[] {
  const steps = buildSteps(routine);
  return workDone(steps, steps.map(() => true));
}

/** Whole minutes spent on the finished steps, with the get-ready gaps. */
export function minutesDone(state: Pick<PlayerState, 'steps' | 'done'>): number {
  const seconds = state.steps.reduce((sum, step, i) => sum + (state.done[i] ? stepTime(step) + PREP_SECONDS : 0), 0);
  return Math.max(1, Math.ceil(seconds / 60));
}

export interface AreaTotals {
  /** Minutes of stretch a side, by area. */
  stretch: Record<string, number>;
  /** Sets, by area. */
  posture: Record<string, number>;
}

export function areaTotals(work: DrillWorkDto[]): AreaTotals {
  const totals: AreaTotals = { stretch: {}, posture: {} };
  for (const w of work) {
    if (!w.area) continue;
    if ((POSTURE_AREAS as readonly string[]).includes(w.area)) totals.posture[w.area] = (totals.posture[w.area] ?? 0) + w.sets;
    else totals.stretch[w.area] = (totals.stretch[w.area] ?? 0) + w.seconds / 60;
  }
  return totals;
}

export interface HomeWeek extends AreaTotals {
  start: LocalDate;
  minutes: number;
  sessions: number;
}

/** The last `count` weeks (Monday first), oldest first, empty weeks included. */
export function homeWeeks(logs: HomeSessionLogDto[], today: LocalDate, count: number): HomeWeek[] {
  const thisWeek = weekStartLocal(today);
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(thisWeek, (i - count + 1) * 7);
    const inWeek = logs.filter((l) => weekStartLocal(l.date) === start);
    return { start, sessions: inWeek.length, minutes: inWeek.reduce((n, l) => n + (l.minutes ?? 0), 0), ...areaTotals(inWeek.flatMap((l) => l.work ?? [])) };
  });
}

/** The plan's older home routines, and the built-in session that took each one's place. */
const REPLACES: Record<string, HomeSessionKey> = {
  'Hips & lower back': 'pelvis',
  'Upper back & chest': 'posture',
  'Full-body flow': 'whole',
};

/** The built-in session a scheduled routine stands for, if any. */
export const sessionFor = (routine: MobilityRoutineDto): HomeSessionKey | null => routine.homeSession ?? REPLACES[routine.name] ?? null;

/**
 * What to do tonight: the session the week plans for today, else the pelvis or posture session done least in the
 * last seven days (then the one done longest ago).
 */
export function suggestSession(scheduled: MobilityRoutineDto[], routines: MobilityRoutineDto[], logs: HomeSessionLogDto[], today: LocalDate): HomeSessionKey {
  const planned = scheduled.map(sessionFor).find(Boolean);
  if (planned) return planned;
  const since = addDays(today, -6);
  const score = (key: HomeSessionKey) => {
    const id = routines.find((r) => r.homeSession === key)?.id;
    const own = logs.filter((l) => l.routineId === id);
    return { key, recent: own.filter((l) => l.date >= since).length, last: own.at(-1)?.date ?? '' };
  };
  return [score('pelvis'), score('posture')].sort((a, b) => a.recent - b.recent || a.last.localeCompare(b.last))[0].key;
}

export const isVideo = (r: MobilityRoutineDto) => r.kind === MobilityRoutineKind.FollowAlong;

/** Named areas of a total in display order. */
export const stretchAreas: readonly string[] = STRETCH_AREAS;
export const postureAreas: readonly string[] = POSTURE_AREAS;
