/** The plan behind `workoutsHandlers.plan()`: the cycle fixture's exercises with their progression, history and programs. */

import type { ExerciseDto, ExerciseLibrary, LinearProgressionDto, RepsPerSetProgressionDto, WorkoutHistoryResponse, WorkoutSummaryDto } from '@/types/workout';
import { sessionPlan } from './cycle';
import { workoutHistoryFixture } from './workoutHistory';

const TRAINING_MAX: Record<number, number> = { 1: 100, 2: 132.5, 3: 60, 4: 172.5 };

export const planExercises: ExerciseDto[] = [1, 2, 3, 4].flatMap((day) =>
  sessionPlan(3, day).exercises.map((e, i): ExerciseDto => {
    const progression: LinearProgressionDto | RepsPerSetProgressionDto =
      e.progressionType === 'Linear'
        ? { type: 'Linear', trainingMax: { value: TRAINING_MAX[day], unit: 1 }, useAmrap: true, baseSetsPerExercise: 5 }
        : {
            type: 'RepsPerSet',
            repRange: { minimum: 8, maximum: 12 },
            startingSets: 3,
            currentSetCount: 3,
            targetSets: 5,
            currentWeight: e.plannedSets[0].weightKg,
            weightUnit: 'Kilograms',
            isUnilateral: false,
            isWeightPending: false,
            pendingWeightConfirmation: false,
            suggestedWeight: null,
          };
    return {
      id: e.exerciseId,
      name: e.name,
      category: e.progressionType === 'Linear' ? 1 : 3,
      equipment: e.progressionType === 'Linear' ? 1 : 3,
      assignedDay: day as ExerciseDto['assignedDay'],
      orderInDay: i + 1,
      hevyExerciseTemplateId: 'T',
      progression,
    };
  })
);

const bench = workoutHistoryFixture.exerciseHistories[0];
const DATES = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'];
export const planHistory: WorkoutHistoryResponse = {
  ...workoutHistoryFixture,
  exerciseHistories: [
    {
      ...bench,
      exerciseId: planExercises[0].id,
      name: planExercises[0].name,
      trainingMax: 100,
      weeklyHistory: bench.weeklyHistory.map((w, i) => ({
        ...w,
        completedAt: `${DATES[i]}T18:00:00Z`,
        trainingMaxAtWeek: i === bench.weeklyHistory.length - 1 ? 98 : 96,
        sets: [1, 2, 3, 4].map(() => ({ ...w.sets[0], wasAmrap: false })).concat({ ...w.sets[1], wasAmrap: true }),
      })),
    },
    workoutHistoryFixture.exerciseHistories[1],
  ],
};

const program = (over: Partial<WorkoutSummaryDto> & Pick<WorkoutSummaryDto, 'id' | 'name'>): WorkoutSummaryDto => ({
  variant: '4',
  totalWeeks: 21,
  currentWeek: 1,
  currentBlock: 1,
  currentDay: 1,
  daysPerWeek: 4,
  completedDaysInCurrentWeek: [],
  isWeekComplete: false,
  blockSequence: [1, 2, 3],
  status: 'NotStarted',
  createdAt: '2026-01-15T00:00:00Z',
  exerciseCount: 8,
  isActive: false,
  ...over,
});

export const programsFixture: WorkoutSummaryDto[] = [
  program({ id: 'w-3', name: 'Peaking Program' }),
  program({ id: 'w-1', name: 'Cut to 85 — A2S2', status: 'Active', isActive: true, currentWeek: 3, startedAt: '2026-11-09T00:00:00Z' }),
  program({ id: 'w-2', name: 'Strength Phase', status: 'Completed', currentWeek: 21, startedAt: '2025-09-05T00:00:00Z', completedAt: '2026-01-10T00:00:00Z' }),
];

const template = (name: string, equipment: number, muscleGroup: string) => ({ name, equipment, muscleGroup, description: '' }) as ExerciseLibrary['templates'][number];
export const exerciseLibraryFixture: ExerciseLibrary = {
  templates: [
    template('Bench Press (Barbell)', 1, 'chest'),
    template('Bench Press (Dumbbell)', 2, 'chest'),
    template('Incline Bench Press (Barbell)', 1, 'chest'),
    template('Chest Press (Machine)', 4, 'chest'),
    template('Seated Cable Row', 3, 'upper_back'),
    template('Lat Pulldown', 3, 'lats'),
  ],
};
