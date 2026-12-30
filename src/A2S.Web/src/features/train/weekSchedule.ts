/** Pure edits to the plan's weekly schedule, for Train's "Your week". Lifts belong to the program, so they only move. */

import type { CardioTrackDto } from '@/types/cardioTracks';
import type { MobilityRoutineDto } from '@/types/mobility';
import { SessionKind, type DayOfWeek, type ScheduledSessionDto } from '@/types/plan';

/** Monday first. */
export const WEEK_DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];
export const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type Schedule = ScheduledSessionDto[];

export const sessionsOn = (schedule: Schedule, day: DayOfWeek) => schedule.filter((s) => s.day === day && s.kind !== SessionKind.Rest);

/** A day with something on it is no longer a rest day. */
const add = (schedule: Schedule, session: ScheduledSessionDto): Schedule => [...schedule.filter((s) => !(s.day === session.day && s.kind === SessionKind.Rest)), session];

const blank = { liftDay: null, cardioProtocolId: null, mobilityRoutineId: null };

export const addTrack = (schedule: Schedule, day: DayOfWeek, track: Pick<CardioTrackDto, 'id' | 'name'>) =>
  add(schedule, { ...blank, day, kind: SessionKind.Cardio, cardioTrackId: track.id, label: track.name });

export const addRoutine = (schedule: Schedule, day: DayOfWeek, routine: Pick<MobilityRoutineDto, 'id' | 'name'>) =>
  add(schedule, { ...blank, day, kind: SessionKind.Mobility, mobilityRoutineId: routine.id, label: routine.name });

export const removeSession = (schedule: Schedule, session: ScheduledSessionDto) => schedule.filter((s) => s !== session);

export const moveSession = (schedule: Schedule, session: ScheduledSessionDto, day: DayOfWeek) => add(removeSession(schedule, session), { ...session, day });

/** "4 gym · 2 cardio · 1 at home" */
export function weekCounts(schedule: Schedule): string {
  const count = (kind: SessionKind) => schedule.filter((s) => s.kind === kind).length;
  return [
    [count(SessionKind.Lift), 'gym'],
    [count(SessionKind.Cardio), 'cardio'],
    [count(SessionKind.Mobility), 'at home'],
  ]
    .filter(([n]) => n)
    .map(([n, what]) => `${n} ${what}`)
    .join(' · ');
}

/** A track with days in the week belongs to those days; one without is there every day. */
export function trackIsForDay(schedule: Schedule | undefined, trackId: string, day: number): boolean {
  const slots = (schedule ?? []).filter((s) => s.cardioTrackId === trackId);
  return slots.length === 0 || slots.some((s) => s.day === day);
}
