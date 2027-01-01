import { describe, it, expect } from 'vitest';
import { estimateOneRepMax, headline, lastWeeks, liftSeries, strengthLifts } from './strength';
import type { ExerciseHistoryDto, WorkoutHistoryResponse } from '@/types/workoutDtos';

const set = (weight: number, reps: number) => ({ setNumber: 1, weight, weightUnit: 'Kilograms', actualReps: reps, wasAmrap: false });
const week = (n: number, sets: ReturnType<typeof set>[], isDeloadWeek = false) => ({
  weekNumber: n, blockNumber: 1, isDeloadWeek, totalVolume: 0, averageWeight: 0, totalReps: 0, setsCompleted: sets.length, sets,
});
const exercise = (over: Partial<ExerciseHistoryDto>): ExerciseHistoryDto => ({
  exerciseId: 'ex', name: 'Bench Press', progressionType: 'Linear', assignedDay: 1, category: 'MainLift', equipment: 'Barbell',
  currentWeight: 75, weightUnit: 'Kilograms', currentSets: 5, targetSets: 5, weeklyHistory: [], ...over,
});

describe('estimateOneRepMax', () => {
  it('uses Epley, treats a single as the max and ignores empty sets', () => {
    expect(estimateOneRepMax(75, 9)).toBe(97.5);
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(0, 5)).toBe(0);
    expect(estimateOneRepMax(60, 30)).toBe(estimateOneRepMax(60, 12));
  });
});

describe('liftSeries', () => {
  it('takes the best set of each week, in week order', () => {
    const s = liftSeries(exercise({ weeklyHistory: [week(2, [set(77.5, 5), set(75, 9)]), week(1, [set(72.5, 5)])] }));
    expect(s.points.map((p) => [p.week, p.e1rm])).toEqual([[1, 84.5], [2, 97.5]]);
    expect(s.unit).toBe('kg');
  });
});

describe('strengthLifts', () => {
  it('drops cardio and unlogged lifts and puts main lifts first', () => {
    const history = {
      exerciseHistories: [
        exercise({ exerciseId: 'row', name: 'Seal Row', category: 'Accessory', weeklyHistory: [week(1, [set(40, 10)]), week(2, [set(40, 10)])] }),
        exercise({ exerciseId: 'bench', weeklyHistory: [week(1, [set(75, 5)])] }),
        exercise({ exerciseId: 'stairs', name: 'Stairs', category: 'Cardio', weeklyHistory: [week(1, [set(1, 10)])] }),
        exercise({ exerciseId: 'empty', weeklyHistory: [] }),
      ],
    } as unknown as WorkoutHistoryResponse;
    expect(strengthLifts(history.exerciseHistories).map((l) => l.exerciseId)).toEqual(['bench', 'row']);
    expect(strengthLifts([])).toEqual([]);
  });
});

describe('lastWeeks and headline', () => {
  const points = [1, 2, 3, 4, 5, 6].map((w) => ({ week: w, e1rm: 90 + w, isDeloadWeek: false }));
  it('keeps the last N program weeks', () => {
    expect(lastWeeks(points, 4).map((p) => p.week)).toEqual([3, 4, 5, 6]);
    expect(lastWeeks(points, null)).toHaveLength(6);
  });
  it('reports the latest value and the change across the window', () => {
    expect(headline(lastWeeks(points, 4))).toEqual({ latest: 96, change: 3 });
    expect(headline([])).toBeNull();
  });
});
