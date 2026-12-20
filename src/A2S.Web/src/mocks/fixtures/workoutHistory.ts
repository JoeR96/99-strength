/** Logged weeks for the Progress tab's strength chart: bench and squat climbing over six weeks, week 4 a deload. */

import type { ExerciseHistoryDto, WorkoutHistoryResponse } from '@/types/workoutDtos';

const set = (weight: number, reps: number, wasAmrap = false) => ({ setNumber: 1, weight, weightUnit: 'Kilograms', actualReps: reps, wasAmrap });

function lift(exerciseId: string, name: string, category: string, weeks: [number, number][]): ExerciseHistoryDto {
  return {
    exerciseId,
    name,
    progressionType: 'Linear',
    assignedDay: 1,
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
  completedActivities: [],
  exerciseHistories: [
    lift('ex-bench', 'Bench Press', 'MainLift', [[70, 8], [72.5, 7], [75, 7], [60, 5], [75, 9], [77.5, 8]]),
    lift('ex-squat', 'Squat', 'MainLift', [[100, 7], [102.5, 7], [105, 6], [85, 5], [107.5, 7], [110, 6]]),
  ],
};
