/** Story/test handlers for the parts of `workoutsApi` the new pages read. */

import { workoutsApi } from '@/api/workouts';
import type { WorkoutDto } from '@/types/workout';
import { installHandlers, never, rejectWith } from './install';
import { cycleFixture, sessionPlan, type CycleOptions } from '../fixtures/cycle';
import { exerciseLibraryFixture, planExercises, planHistory, programsFixture } from '../fixtures/trainPlan';
import { musclesWorkedFixture } from '../fixtures/musclesWorked';
import { startingNumbers } from '../fixtures/startingNumbers';
import { earlierPlanFixture, workoutHistoryFixture } from '../fixtures/workoutHistory';
import { todayLocal } from '@/lib/localDate';
import type { StartingNumbersSuggestions } from '@/api/workouts';

type WorkoutsHandlers = Partial<typeof workoutsApi>;

export const activeWorkoutFixture: WorkoutDto = {
  id: 'w-1',
  name: 'Cut to 85 — A2S2',
  variant: 4,
  status: 2,
  currentWeek: 2,
  currentBlock: 1,
  currentDay: 2,
  daysPerWeek: 4,
  completedDaysInCurrentWeek: [1],
  isWeekComplete: false,
  totalWeeks: 21,
  blockSequence: [1, 2, 3],
  startDate: '2026-11-09T00:00:00Z',
  createdAt: '2026-11-08T00:00:00Z',
  startedAt: '2026-11-09T00:00:00Z',
  exerciseCount: 0,
  exercises: [],
};

/** What every set of handlers answers unless it says otherwise: no earlier plans, nothing known about muscles. */
const QUIET: WorkoutsHandlers = { getEarlierHistory: async () => [], getMusclesWorked: async () => ({ lifts: [], sessions: [] }) };
const muscles: WorkoutsHandlers = { getMusclesWorked: async () => musclesWorkedFixture(todayLocal()) };

export const workoutsHandlers = {
  default: (): WorkoutsHandlers => ({ getCurrentWorkout: async () => activeWorkoutFixture, getWorkoutHistory: async () => workoutHistoryFixture }),
  /** A new plan with a finished one behind it. */
  secondPlan: (): WorkoutsHandlers => ({ ...workoutsHandlers.default(), getEarlierHistory: async () => [earlierPlanFixture] }),
  /** An active workout with nothing logged yet. */
  noHistory: (): WorkoutsHandlers => ({ getCurrentWorkout: async () => activeWorkoutFixture, getWorkoutHistory: async () => ({ ...workoutHistoryFixture, completedActivities: [], exerciseHistories: [] }) }),
  none: (): WorkoutsHandlers => ({ getCurrentWorkout: async () => null, getCurrentCycle: rejectWith(404), getWorkoutHistory: async () => null }),
  /** The Current workout page's cycle (week 1 session 1 unless told otherwise); week plans answer from the same data; `suggestions` answers the Hevy starting numbers. */
  cycle: (options: CycleOptions & { suggestions?: StartingNumbersSuggestions } = {}): WorkoutsHandlers => {
    const cycle = cycleFixture(options);
    return {
      ...muscles,
      getCurrentWorkout: async () => ({ ...activeWorkoutFixture, currentWeek: cycle.currentWeek, currentDay: cycle.currentDay }),
      getCurrentCycle: async () => cycle,
      getStartingNumberSuggestions: async () => options.suggestions ?? startingNumbers.none(),
      getWeekPlan: async (_id: string, week: number, day: number) =>
        (cycle.sessions.find((s) => s.week === week && s.day === day) ?? cycle.sessions[0]).plan,
    };
  },
  /** A running plan with everything the Train tab reads: exercises, cycle, week plans, history and the program list. */
  plan: (options: CycleOptions & { completed?: number[] } = {}): WorkoutsHandlers => {
    const cycle = cycleFixture({ week: 3, day: 2, ...options });
    const workout: WorkoutDto = {
      ...activeWorkoutFixture,
      currentWeek: cycle.currentWeek,
      currentDay: cycle.currentDay,
      completedDaysInCurrentWeek: options.completed ?? [1],
      exerciseCount: planExercises.length,
      exercises: planExercises,
    };
    return {
      ...muscles,
      getCurrentWorkout: async () => workout,
      getCurrentCycle: async () => cycle,
      getWeekPlan: async (_id: string, week: number, day: number) => sessionPlan(week, day, { current: week === cycle.currentWeek && day === cycle.currentDay }),
      getWorkoutHistory: async () => planHistory,
      getAllWorkouts: async () => programsFixture,
      getExerciseLibrary: async () => exerciseLibraryFixture,
      getStartingNumberSuggestions: async () => startingNumbers.none(),
    };
  },
  cycleLoading: (): WorkoutsHandlers => ({ getCurrentCycle: never }),
  loading: (): WorkoutsHandlers => ({ getCurrentWorkout: never }),
  error: (): WorkoutsHandlers => ({ getCurrentWorkout: rejectWith(500) }),
};

export function installWorkoutsHandlers(handlers: WorkoutsHandlers = workoutsHandlers.default()): void {
  installHandlers(workoutsApi, { ...QUIET, ...handlers });
}
