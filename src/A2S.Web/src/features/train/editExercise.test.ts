import { describe, it, expect } from 'vitest';
import { planExercises } from '@/mocks/fixtures/trainPlan';
import { editPlan, formValues, validate } from './editExercise';
import { lastRule } from './progression';

const [bench, row] = planExercises;

describe('editPlan', () => {
  it('does nothing when nothing changed', () => {
    expect(editPlan(bench, formValues(bench))).toBeNull();
    expect(editPlan(row, formValues(row))).toBeNull();
  });

  it('rebuilds the progression for new sets, and keeps the Hevy exercise', () => {
    expect(editPlan(row, { ...formValues(row), sets: '4' })).toMatchObject({
      kind: 'rebuild',
      request: { newExerciseName: row.name, newHevyExerciseTemplateId: 'T', newProgressionConfig: { type: 'RepsPerSet', startingSets: 4, startingWeight: 50 } },
    });
  });

  it('switches a training-max lift to reps per set', () => {
    expect(editPlan(bench, { ...formValues(bench), type: 'RepsPerSet' })).toMatchObject({ kind: 'rebuild', request: { newProgressionConfig: { type: 'RepsPerSet', startingWeight: 60 } } });
  });
});

describe('validate', () => {
  it('catches a missing training max, a reversed rep range and too many sets', () => {
    expect(validate({ ...formValues(bench), trainingMax: '' })).toMatch(/training max/);
    expect(validate({ ...formValues(row), repMin: '12', repMax: '8' })).toMatch(/lower/);
    expect(validate({ ...formValues(row), sets: '6' })).toMatch(/Sets now/);
    expect(validate(formValues(row))).toBeNull();
  });
});

describe('lastRule', () => {
  it('names the rule behind a change, and none for an edit by hand', () => {
    expect(lastRule(98, 100)?.when).toBe('4 over');
    expect(lastRule(100, 100)?.when).toBe('On target');
    expect(lastRule(100, 120)).toBeNull();
  });
});
