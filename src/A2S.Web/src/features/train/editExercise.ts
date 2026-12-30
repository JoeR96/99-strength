/** The "Weight and sets" form: its starting values, what is wrong with it, and the request that saves it. */

import { WeightUnit, type ExerciseDto } from '@/types/workout';
import type {
  ExerciseUpdateRequest,
  LinearProgressionDto,
  MinimalSetsProgressionDto,
  RepsPerSetProgressionDto,
  SubstituteExerciseRequest,
} from '@/types/workoutDtos';

export type EditType = 'Linear' | 'RepsPerSet' | 'MinimalSets';

export interface EditForm {
  type: EditType;
  unit: 'kg' | 'lbs';
  trainingMax: string;
  weight: string;
  repMin: string;
  repMax: string;
  sets: string;
  targetSets: string;
  unilateral: boolean;
}

const unitOf = (unit: string | WeightUnit): 'kg' | 'lbs' => (unit === WeightUnit.Pounds || /pound|lb/i.test(String(unit)) ? 'lbs' : 'kg');
const roundTo = (n: number) => Math.round(n / 2.5) * 2.5;
export const num = (text: string) => (text.trim() === '' ? NaN : Number(text.trim().replace(',', '.')));

/** Fields of the other progression are filled with a sensible start, for when the person switches. */
export function formValues(exercise: ExerciseDto): EditForm {
  const base: EditForm = { type: 'RepsPerSet', unit: 'kg', trainingMax: '', weight: '', repMin: '8', repMax: '12', sets: '3', targetSets: '5', unilateral: false };
  const p = exercise.progression;
  if (p.type === 'Linear') {
    const { trainingMax } = p as LinearProgressionDto;
    const known = !exercise.isTrainingMaxPending && trainingMax.value > 0;
    return { ...base, type: 'Linear', unit: unitOf(trainingMax.unit), trainingMax: known ? String(trainingMax.value) : '', weight: known ? String(roundTo(trainingMax.value * 0.6)) : '' };
  }
  if (p.type === 'MinimalSets') {
    const m = p as MinimalSetsProgressionDto;
    return { ...base, type: 'MinimalSets', unit: unitOf(m.weightUnit), weight: String(m.currentWeight) };
  }
  const r = p as RepsPerSetProgressionDto;
  const known = !r.isWeightPending && r.currentWeight > 0;
  return {
    type: 'RepsPerSet',
    unit: unitOf(r.weightUnit),
    trainingMax: known ? String(roundTo(r.currentWeight * 1.5)) : '',
    weight: known ? String(r.currentWeight) : '',
    repMin: String(r.repRange.minimum),
    repMax: String(r.repRange.maximum),
    sets: String(r.currentSetCount),
    targetSets: String(r.targetSets),
    unilateral: r.isUnilateral,
  };
}

const whole = (text: string, max: number) => Number.isInteger(num(text)) && num(text) >= 1 && num(text) <= max;

/** `pendingMax`: a new plan may leave the training max empty until the lift's first session. */
export function validate(form: EditForm, pendingMax = false): string | null {
  if (form.type === 'Linear' && pendingMax && form.trainingMax.trim() === '') return null;
  if (form.type === 'Linear') return num(form.trainingMax) > 0 ? null : 'Enter a training max above 0.';
  if (form.weight.trim() !== '' && !(num(form.weight) >= 0)) return 'Enter the weight as a number.';
  if (form.type === 'MinimalSets') return form.weight.trim() === '' ? 'Enter the weight as a number.' : null;
  if (!whole(form.repMin, 50) || !whole(form.repMax, 50) || num(form.repMin) >= num(form.repMax)) return 'The first rep number must be lower than the second.';
  if (!whole(form.sets, 10) || !whole(form.targetSets, 10) || num(form.sets) > num(form.targetSets)) return 'Sets now can’t be more than the sets you build to.';
  return null;
}

export type EditPlan = { kind: 'update'; update: ExerciseUpdateRequest } | { kind: 'rebuild'; request: SubstituteExerciseRequest } | null;

/** Null when nothing changed. `form` has passed `validate`. */
export function editPlan(exercise: ExerciseDto, form: EditForm): EditPlan {
  const before = formValues(exercise);
  const unit = form.unit === 'lbs' ? WeightUnit.Pounds : WeightUnit.Kilograms;
  const same = (...keys: (keyof EditForm)[]) => keys.every((k) => form[k] === before[k]);
  const rebuild = (newProgressionConfig: SubstituteExerciseRequest['newProgressionConfig']): EditPlan => ({
    kind: 'rebuild',
    request: {
      exerciseId: exercise.id,
      newExerciseName: exercise.name,
      newHevyExerciseTemplateId: exercise.hevyExerciseTemplateId,
      reason: 'Edited weight and sets',
      newProgressionConfig,
    },
  });

  if (form.type === 'Linear') {
    if (before.type !== 'Linear') return rebuild({ type: 'Linear', trainingMaxValue: num(form.trainingMax), trainingMaxUnit: unit, useAmrap: true, baseSetsPerExercise: 4 });
    if (same('trainingMax')) return null;
    return { kind: 'update', update: { exerciseId: exercise.id, trainingMaxValue: num(form.trainingMax), trainingMaxUnit: unit } };
  }
  const weight = form.weight.trim() === '' ? null : num(form.weight);
  if (form.type === before.type && (form.type === 'MinimalSets' || same('repMin', 'repMax', 'sets', 'targetSets', 'unilateral'))) {
    if (same('weight') || weight === null) return null;
    return { kind: 'update', update: { exerciseId: exercise.id, weightValue: weight, weightUnit: unit } };
  }
  return rebuild({
    type: 'RepsPerSet',
    repRangeMinimum: num(form.repMin),
    repRangeMaximum: num(form.repMax),
    startingSets: num(form.sets),
    targetSets: num(form.targetSets),
    isUnilateral: form.unilateral,
    ...(weight ? { startingWeight: weight, weightUnit: unit } : {}),
  });
}
