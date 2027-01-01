import { describe, expect, it } from 'vitest';
import { planExercises } from '@/mocks/fixtures/trainPlan';
import type { ExerciseDto } from '@/types/workout';
import { progressionLine } from './progression';

const [bench, row] = planExercises;
const withProgression = (e: ExerciseDto, over: object): ExerciseDto => ({ ...e, progression: { ...e.progression, ...over } });

describe('progressionLine', () => {
  it('points training-max lifts at the last set, except in a light week', () => {
    expect(progressionLine(bench, false)).toBe('Last set decides your next weight');
    expect(progressionLine(bench, true)).toBe('Light week, your weight stays');
  });

  it('says whether full reps add a set or weight', () => {
    expect(progressionLine(row, false)).toBe('Hit 12 on every set to add a set');
    expect(progressionLine(withProgression(row, { currentSetCount: 5 }), false)).toBe('Hit 12 on every set to add weight');
    expect(progressionLine(withProgression(row, { isUnilateral: true }), false)).toBe('Hit 12 on every set to add weight');
  });

  it('stays quiet while the weight is not set', () => {
    expect(progressionLine({ ...bench, isTrainingMaxPending: true }, false)).toBeNull();
    expect(progressionLine(withProgression(row, { isWeightPending: true }), false)).toBeNull();
  });
});
