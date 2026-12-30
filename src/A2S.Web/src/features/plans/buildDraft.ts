/** The plan being built in "Build my own": its exercises in order, and the request that creates it. */

import { formValues, num, type EditForm } from '@/features/train/editExercise';
import { EquipmentType, ExerciseCategory, WeightUnit, type DayNumber, type ExerciseDto, type ExerciseTemplate, type ProgramVariant } from '@/types/workout';
import type { CreateExerciseRequest } from '@/types/workoutDtos';
import type { WorkoutTemplate } from '@/data/workoutTemplates';

export interface DraftExercise {
  id: string;
  name: string;
  day: DayNumber;
  form: EditForm;
  /** Set when it came from a program in the app; the server finds it otherwise. */
  externalTemplateId?: string;
}

const EMPTY = formValues({ progression: { type: 'RepsPerSet', repRange: { minimum: 8, maximum: 12 }, currentSetCount: 3, targetSets: 5, currentWeight: 0, isUnilateral: false, weightUnit: 'kg' } } as unknown as ExerciseDto);
const MAIN_LIFT = /^(squat|bench press|deadlift|overhead press)\b/i;
let nextId = 0;
const newId = () => `draft-${nextId++}`;

/** A barbell squat, bench, deadlift or overhead press moves on a training max; anything else on reps per set. */
export function draftFrom(template: ExerciseTemplate, day: DayNumber): DraftExercise {
  const main = template.equipment === EquipmentType.Barbell && MAIN_LIFT.test(template.name);
  const range = template.defaultRepRange;
  const sets = template.defaultSets ?? 3;
  const reps = range && range.minimum < range.maximum ? { repMin: String(range.minimum), repMax: String(range.maximum) } : {};
  return { id: newId(), name: template.name, day, form: { ...EMPTY, ...reps, type: main ? 'Linear' : 'RepsPerSet', sets: String(sets), targetSets: String(sets + 2) } };
}

const text = (n: number | undefined, fallback: string) => (n === undefined ? fallback : String(n));

/** A program that ships with the app, as a starting point. */
export function draftFromProgram(program: WorkoutTemplate): DraftExercise[] {
  return [...program.exercises]
    .sort((a, b) => a.assignedDay - b.assignedDay || a.orderInDay - b.orderInDay)
    .map((e) => ({
      id: newId(),
      name: e.templateName,
      day: e.assignedDay,
      externalTemplateId: e.externalTemplateId,
      form: {
        ...EMPTY,
        type: e.progressionType === 'Linear' ? ('Linear' as const) : ('RepsPerSet' as const),
        unit: (e.trainingMaxUnit ?? e.weightUnit) === WeightUnit.Pounds ? ('lbs' as const) : ('kg' as const),
        trainingMax: text(e.trainingMaxValue, ''),
        weight: text(e.startingWeight, ''),
        repMin: text(e.repRangeMinimum, EMPTY.repMin),
        repMax: text(e.repRangeMaximum, EMPTY.repMax),
        sets: text(e.startingSets, EMPTY.sets),
        targetSets: text(e.targetSets, EMPTY.targetSets),
        unilateral: e.isUnilateral ?? false,
      },
    }));
}

export function describeDraft({ form }: DraftExercise): string {
  if (form.type === 'Linear') return form.trainingMax.trim() ? `Training max ${form.trainingMax.trim()} ${form.unit}` : 'Training max, set later';
  return `${form.sets} × ${form.repMin}–${form.repMax}${form.unilateral ? ' each side' : ''}`;
}

/** Swaps an exercise with its neighbour in the same day. */
export function moveDraft(list: DraftExercise[], id: string, by: -1 | 1): DraftExercise[] {
  const from = list.findIndex((e) => e.id === id);
  if (from < 0) return list;
  let to = from + by;
  while (list[to] && list[to].day !== list[from].day) to += by;
  if (!list[to]) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Days past `days` are left out; the order inside a day is the order of the list. */
export function toCreateExercises(list: DraftExercise[], days: ProgramVariant): CreateExerciseRequest[] {
  const placed = new Map<number, number>();
  return list
    .filter((e) => e.day <= days)
    .map(({ name, day, form, externalTemplateId }) => {
      const orderInDay = (placed.get(day) ?? 0) + 1;
      placed.set(day, orderInDay);
      const unit = form.unit === 'lbs' ? WeightUnit.Pounds : WeightUnit.Kilograms;
      const base = { templateName: name, externalTemplateId: externalTemplateId ?? '', assignedDay: day, orderInDay };
      if (form.type === 'Linear') {
        const max = form.trainingMax.trim() === '' ? { trainingMaxPending: true } : { trainingMaxValue: num(form.trainingMax) };
        return { ...base, category: ExerciseCategory.MainLift, progressionType: 'Linear' as const, trainingMaxUnit: unit, ...max };
      }
      return {
        ...base,
        category: ExerciseCategory.Accessory,
        progressionType: 'RepsPerSet' as const,
        repRangeMinimum: num(form.repMin),
        repRangeMaximum: num(form.repMax),
        startingSets: num(form.sets),
        targetSets: num(form.targetSets),
        isUnilateral: form.unilateral,
        ...(form.weight.trim() ? { startingWeight: num(form.weight), weightUnit: unit } : {}),
      };
    });
}

/** 7-week blocks in the usual order: 1, 2, 3, 1, … */
export const blocksFor = (count: number) => Array.from({ length: count }, (_, i) => (i % 3) + 1);
