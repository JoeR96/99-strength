/** Logged weeks for the Progress tab's strength chart: bench and squat climbing over six weeks, week 4 a deload. */

import type { ExerciseHistoryDto, WorkoutActivityHistoryDto, WorkoutHistoryResponse } from '@/types/workoutDtos';

const set = (weight: number, reps: number, wasAmrap = false) => ({ setNumber: 1, weight, weightUnit: 'Kilograms', actualReps: reps, wasAmrap });

function lift(exerciseId: string, name: string, category: string, assignedDay: number, weeks: [number, number][]): ExerciseHistoryDto {
  return {
    exerciseId,
    name,
    progressionType: 'Linear',
    assignedDay,
    category,
    equipment: 'Barbell',
    currentWeight: weeks[weeks.length - 1][0],
    weightUnit: 'Kilograms',
    currentSets: 5,
    targetSets: 5,
    weeklyHistory: weeks.map(([weight, reps], i) => ({
      weekNumber: i + 1,
      blockNumber: 1,
      isDeloadWeek: i === 3,
      totalVolume: weight * reps,
      averageWeight: weight,
      totalReps: reps,
      setsCompleted: 5,
      sets: [set(weight, 5), set(weight, reps, true)],
    })),
  };
}

const lifts = [
  lift('ex-bench', 'Bench Press', 'MainLift', 1, [[70, 8], [72.5, 7], [75, 7], [60, 5], [75, 9], [77.5, 8]]),
  lift('ex-squat', 'Squat', 'MainLift', 2, [[100, 7], [102.5, 7], [105, 6], [85, 5], [107.5, 7], [110, 6]]),
];

/** Bench on Mondays, squat on Tuesdays, from 9 November; week 6's squat came with a cardio finisher. */
const activities: WorkoutActivityHistoryDto[] = lifts.flatMap((l) =>
  l.weeklyHistory.map((w) => {
    const completedAt = new Date(Date.UTC(2026, 10, 9 + (w.weekNumber - 1) * 7 + l.assignedDay - 1, 18)).toISOString();
    w.completedAt = completedAt;
    w.weightAtWeek = w.sets[0].weight;
    return {
      day: `Day${l.assignedDay}`,
      dayNumber: l.assignedDay,
      weekNumber: w.weekNumber,
      blockNumber: 1,
      completedAt,
      isDeloadWeek: w.isDeloadWeek,
      performances: [
        { exerciseId: l.exerciseId, completedAt, completedSets: w.sets },
        ...(l.assignedDay === 2 && w.weekNumber === 6 ? [{ exerciseId: 'ex-stairs', completedAt, completedSets: [], cardioSummary: '7 min @ level 6 · Easy' }] : []),
      ],
    };
  })
);

export const workoutHistoryFixture: WorkoutHistoryResponse = {
  workoutId: 'w-1',
  workoutName: 'Cut to 85 — A2S2',
  variant: '4',
  totalWeeks: 21,
  currentWeek: 7,
  currentBlock: 1,
  daysPerWeek: 4,
  startedAt: '2026-11-09T00:00:00Z',
  totalWorkoutsCompleted: 24,
  completedActivities: activities,
  exerciseHistories: [...lifts, { ...lifts[1], exerciseId: 'ex-stairs', name: 'Stair Machine (Floors)', category: 'Cardio', weeklyHistory: [] }],
};

const shifted = (iso: string, weeks: number) => new Date(Date.parse(iso) - weeks * 7 * 86_400_000).toISOString();
const lighter = <T extends { weight: number }>(s: T): T => ({ ...s, weight: s.weight - 15 });

/** The plan before it, ten weeks earlier: a lighter squat under the same name, and a row the new plan dropped. */
export const earlierPlanFixture: WorkoutHistoryResponse = {
  ...workoutHistoryFixture,
  workoutId: 'w-0',
  workoutName: 'Strength Phase',
  completedActivities: activities
    .filter((a) => a.dayNumber === 2)
    .map((a) => ({ ...a, completedAt: shifted(a.completedAt, 10), performances: a.performances.slice(0, 1).map((p) => ({ ...p, exerciseId: 'old-squat', completedSets: p.completedSets.map(lighter) })) })),
  exerciseHistories: [
    { ...lifts[1], exerciseId: 'old-squat', weeklyHistory: lifts[1].weeklyHistory.map((w) => ({ ...w, completedAt: shifted(w.completedAt!, 10), sets: w.sets.map(lighter) })) },
    { ...lifts[0], exerciseId: 'old-row', name: 'Pendlay Row', weeklyHistory: lifts[0].weeklyHistory.map((w) => ({ ...w, completedAt: shifted(w.completedAt!, 10) })) },
  ],
};
