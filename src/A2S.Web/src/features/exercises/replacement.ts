/**
 * Picking a replacement exercise: which library exercises to offer first, and what the plan should do with one
 * that is kept for good.
 */

import { EquipmentType, WeightUnit, type ExerciseDto, type ExerciseTemplate } from '@/types/workout';
import type { LinearProgressionDto, RepsPerSetProgressionDto, SubstituteExerciseRequest } from '@/types/workoutDtos';

export const EQUIPMENT_LABEL: Record<number, string> = {
  [EquipmentType.Barbell]: 'Barbell',
  [EquipmentType.Dumbbell]: 'Dumbbell',
  [EquipmentType.Cable]: 'Cable',
  [EquipmentType.Machine]: 'Machine',
  [EquipmentType.Bodyweight]: 'Bodyweight',
  [EquipmentType.SmithMachine]: 'Smith machine',
  [EquipmentType.PlateLoadedMachine]: 'Plate-loaded machine',
};

const words = (name: string) => new Set(name.toLowerCase().match(/[a-z]+/g) ?? []);

/** Exercises that train the same muscles, the most similar names first. */
export function similarExercises(templates: ExerciseTemplate[], name: string, limit = 12): ExerciseTemplate[] {
  const current = templates.find((t) => t.name.toLowerCase() === name.toLowerCase());
  const mine = words(name);
  const shared = (t: ExerciseTemplate) => [...words(t.name)].filter((w) => mine.has(w)).length;
  return templates
    .filter((t) => t !== current && (current?.muscleGroup ? t.muscleGroup === current.muscleGroup : shared(t) > 0))
    .sort((a, b) => shared(b) - shared(a) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Every word typed must be in the name or the muscle group. */
export function searchExercises(templates: ExerciseTemplate[], query: string, limit = 40): ExerciseTemplate[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return templates.filter((t) => terms.every((w) => `${t.name} ${t.muscleGroup ?? ''}`.toLowerCase().includes(w))).slice(0, limit);
}

const TRAINING_MAX_EQUIPMENT: readonly number[] = [EquipmentType.Barbell, EquipmentType.SmithMachine];

/** A lift on a training max can only stay on one with a barbell or the Smith machine; anything else counts reps. */
export function changesProgression(exercise: Pick<ExerciseDto, 'progression'>, template: Pick<ExerciseTemplate, 'equipment'>): boolean {
  return exercise.progression.type === 'Linear' && !TRAINING_MAX_EQUIPMENT.includes(template.equipment);
}

/**
 * The request that swaps an exercise in the plan. The old weight means nothing for the new exercise, so it
 * starts from `weight`, or from whatever is lifted in its first session.
 */
export function permanentSwap(exercise: ExerciseDto, template: ExerciseTemplate, weight?: { value: number; unit: 'kg' | 'lbs' }): SubstituteExerciseRequest {
  const starting = weight && weight.value > 0 ? { startingWeight: weight.value, weightUnit: weight.unit === 'lbs' ? WeightUnit.Pounds : WeightUnit.Kilograms } : {};
  const request: SubstituteExerciseRequest = { exerciseId: exercise.id, newExerciseName: template.name };
  if (changesProgression(exercise, template)) {
    const sets = (exercise.progression as LinearProgressionDto).baseSetsPerExercise || 3;
    return {
      ...request,
      newProgressionConfig: {
        type: 'RepsPerSet',
        repRangeMinimum: template.defaultRepRange?.minimum ?? 8,
        repRangeMaximum: template.defaultRepRange?.maximum ?? 12,
        startingSets: sets,
        targetSets: sets,
        ...starting,
      },
    };
  }
  if (exercise.progression.type === 'RepsPerSet') {
    const p = exercise.progression as RepsPerSetProgressionDto;
    return {
      ...request,
      newProgressionConfig: {
        type: 'RepsPerSet',
        repRangeMinimum: p.repRange.minimum,
        repRangeMaximum: p.repRange.maximum,
        startingSets: p.currentSetCount,
        targetSets: p.targetSets,
        isUnilateral: p.isUnilateral,
        ...starting,
      },
    };
  }
  return request;
}
