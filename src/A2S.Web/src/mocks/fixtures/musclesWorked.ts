/** Muscles behind `workoutsHandlers`: the plan fixture's lifts, and eight weeks of sessions up to `today`. */

import { addDays, weekStartLocal, type LocalDate } from '@/lib/localDate';
import type { LiftMusclesDto, MusclesWorkedDto } from '@/types/musclesWorked';
import { planExercises } from './trainPlan';

const WORKS: [RegExp, string, string[]][] = [
  [/bench/i, 'chest', ['triceps', 'shoulders']],
  [/squat/i, 'quadriceps', ['glutes', 'hamstrings', 'lower_back']],
  [/press/i, 'shoulders', ['triceps']],
  [/deadlift/i, 'glutes', ['hamstrings', 'lower_back', 'traps', 'forearms']],
  [/row|pull/i, 'upper_back', ['lats', 'biceps']],
  [/leg curl/i, 'hamstrings', ['calves']],
  [/thrust/i, 'glutes', ['hamstrings', 'adductors', 'abductors']],
  [/calf/i, 'calves', []],
];

const liftMuscles: LiftMusclesDto[] = planExercises.map((e) => {
  const [, main, helps] = WORKS.find(([name]) => name.test(e.name)) ?? [null, 'abdominals', []];
  return { exerciseId: e.id, name: e.name, day: e.assignedDay, sets: e.category === 1 ? 5 : 3, main, helps };
});

/** Three sessions a week, a little more each week; the week three back was missed. */
export function musclesWorkedFixture(today: LocalDate): MusclesWorkedDto {
  const monday = weekStartLocal(today);
  const sessions = [7, 6, 5, 4, 2, 1].flatMap((ago) =>
    [1, 2, 3].map((day) => ({
      completedAt: `${addDays(monday, -7 * ago + day)}T18:00:00Z`,
      sets: liftMuscles
        .filter((l) => l.day === day)
        .reduce<Record<string, number>>((sum, l) => {
          const n = l.sets + (7 - ago > 3 ? 1 : 0);
          sum[l.main] = (sum[l.main] ?? 0) + n;
          l.helps.forEach((h) => (sum[h] = (sum[h] ?? 0) + n / 2));
          return sum;
        }, {}),
    }))
  );
  return { lifts: liftMuscles, sessions };
}
