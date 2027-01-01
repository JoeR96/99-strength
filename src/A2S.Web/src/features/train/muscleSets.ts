/** Pure rules for the muscle map: what a lift or session works, and sets per muscle week by week. */

import { combine, type Muscle, type Worked } from '@/features/home/muscles';
import { addDays, formatLocal, weekStartLocal, type LocalDate } from '@/lib/localDate';
import type { LiftMusclesDto, MusclesWorkedDto } from '@/types/musclesWorked';

/** Front of the body first, top to bottom, then the back. */
export const MUSCLES: readonly Muscle[] = [
  'neck', 'shoulders', 'chest', 'biceps', 'triceps', 'forearms', 'abdominals', 'adductors', 'quadriceps',
  'traps', 'upper_back', 'lats', 'lower_back', 'abductors', 'glutes', 'hamstrings', 'calves',
];

const isMuscle = (name: string): name is Muscle => (MUSCLES as readonly string[]).includes(name);

/** Library groups that are not on the body ("full_body", "cardio") are dropped. */
export const liftWorks = (lift: LiftMusclesDto): Worked => ({ main: [lift.main].filter(isMuscle), helps: lift.helps.filter(isMuscle) });

/** What all of a day's lifts work together; null when the library knows none of them. */
export function dayWorks(data: MusclesWorkedDto | undefined, day: number): Worked | null {
  const worked = combine((data?.lifts ?? []).filter((l) => l.day === day).map(liftWorks));
  return worked.main.length > 0 ? worked : null;
}

export type MuscleSets = Partial<Record<Muscle, number>>;

function add(totals: MuscleSets, sets: Record<string, number>): MuscleSets {
  for (const [name, n] of Object.entries(sets)) if (isMuscle(name)) totals[name] = (totals[name] ?? 0) + n;
  return totals;
}

/** The program's current week as planned: each set counts once for the main muscle and half for helpers. */
export const plannedSets = (lifts: LiftMusclesDto[]): MuscleSets =>
  lifts.reduce<MuscleSets>((totals, l) => {
    add(totals, { [l.main]: l.sets });
    l.helps.forEach((h) => add(totals, { [h]: l.sets / 2 }));
    return totals;
  }, {});

export interface MuscleWeek {
  start: LocalDate;
  sessions: number;
  sets: MuscleSets;
}

/** The last `count` weeks (Monday first) as trained, oldest first, empty weeks included. */
export function muscleWeeks(data: MusclesWorkedDto, today: LocalDate, count: number): MuscleWeek[] {
  const thisWeek = weekStartLocal(today);
  const dated = data.sessions.map((s) => ({ ...s, week: weekStartLocal(formatLocal(new Date(s.completedAt))) }));
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(thisWeek, (i - count + 1) * 7);
    const own = dated.filter((s) => s.week === start);
    return { start, sessions: own.length, sets: own.reduce<MuscleSets>((totals, s) => add(totals, s.sets), {}) };
  });
}

/** Muscles for the map's three shades: under 5 sets, 5 to 9, 10 or more. */
export function shades(sets: MuscleSets): [Muscle[], Muscle[], Muscle[]] {
  const between = (from: number, to: number) => MUSCLES.filter((m) => (sets[m] ?? 0) > from && (sets[m] ?? 0) <= to);
  return [between(0, 4.99), between(4.99, 9.99), between(9.99, Infinity)];
}

/** Trained muscles, most sets first. */
export const ranked = (sets: MuscleSets): [Muscle, number][] => MUSCLES.filter((m) => (sets[m] ?? 0) > 0).map((m): [Muscle, number] => [m, sets[m]!]).sort((a, b) => b[1] - a[1]);
