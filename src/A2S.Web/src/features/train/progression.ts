/** What moves an exercise's weight, in the words the "How it progresses" sheet and the exercise page use. */

import { repRangeText } from '@/features/current/cycle';
import { WeightUnit, type ExerciseDto } from '@/types/workout';
import type { LinearProgressionDto, MinimalSetsProgressionDto, RepsPerSetProgressionDto } from '@/types/workoutDtos';
import { formatWeight } from '@/lib/exerciseNames';

export interface ProgressionRule {
  when: string;
  then: string;
  tone: 'up' | 'same' | 'down';
  /** Training-max lifts only: the change in percent. */
  percent?: number;
}

/** Mirrors the server's AmrapDeltaTable. */
const TRAINING_MAX_RULES: ProgressionRule[] = [
  { when: '5 or more over', then: '+3%', tone: 'up', percent: 3 },
  { when: '4 over', then: '+2%', tone: 'up', percent: 2 },
  { when: '3 over', then: '+1.5%', tone: 'up', percent: 1.5 },
  { when: '2 over', then: '+1%', tone: 'up', percent: 1 },
  { when: '1 over', then: '+0.5%', tone: 'up', percent: 0.5 },
  { when: 'On target', then: 'No change', tone: 'same', percent: 0 },
  { when: '1 short', then: '−2%', tone: 'down', percent: -2 },
  { when: '2 or more short', then: '−5%', tone: 'down', percent: -5 },
];

export interface ProgressionGuide {
  lead: string;
  rules: ProgressionRule[];
  note?: string;
}

export function progressionGuide(exercise: ExerciseDto): ProgressionGuide {
  const p = exercise.progression;
  if (p.type === 'Linear') {
    return {
      lead: 'Your last set decides your training max.',
      rules: TRAINING_MAX_RULES,
      note: 'Do as many good reps as you can on the last set. Deload weeks change nothing.',
    };
  }
  if (p.type === 'RepsPerSet') {
    const { repRange, targetSets, isUnilateral } = p as RepsPerSetProgressionDto;
    const top = Math.min(targetSets, isUnilateral ? 3 : 5);
    return {
      lead: 'You earn extra sets first, then more weight.',
      rules: [
        { when: `Every set reaches ${repRange.maximum} reps`, then: 'One more set', tone: 'up' },
        { when: `The same, with ${top} sets`, then: 'More weight', tone: 'up' },
        { when: `Every set reaches ${repRange.minimum}`, then: 'No change', tone: 'same' },
        { when: `Any set under ${repRange.minimum}`, then: 'One set fewer', tone: 'down' },
      ],
      note: 'When the weight goes up, you start again with fewer sets.',
    };
  }
  if (p.type === 'MinimalSets') {
    const { targetTotalReps } = p as MinimalSetsProgressionDto;
    return {
      lead: `Reach ${targetTotalReps} reps in as few sets as you can.`,
      rules: [
        { when: 'Done in fewer sets', then: 'One set fewer', tone: 'up' },
        { when: 'Done in the planned sets', then: 'No change', tone: 'same' },
        { when: 'Not reached', then: 'One more set', tone: 'down' },
      ],
    };
  }
  return {
    lead: 'Good sessions earn the next step.',
    rules: [
      { when: 'Finished, no pain, not brutal', then: 'Counts as good', tone: 'up' },
      { when: 'Enough good sessions', then: 'One step up', tone: 'up' },
      { when: 'Brutal or stopped early', then: 'No change', tone: 'same' },
      { when: 'Pain that made you stop', then: 'One step back', tone: 'down' },
    ],
  };
}

/** The guide in one line, for under the exercise's sets. Null while its weight is not set, and for cardio (it has its own). */
export function progressionLine(exercise: ExerciseDto, isDeloadWeek: boolean): string | null {
  const p = exercise.progression;
  if (p.type === 'Linear') {
    if (exercise.isTrainingMaxPending || !(p as LinearProgressionDto).useAmrap) return null;
    return isDeloadWeek ? 'Light week, your weight stays' : 'Last set decides your next weight';
  }
  if (p.type === 'RepsPerSet') {
    const { repRange, targetSets, currentSetCount, currentWeight, isUnilateral, isWeightPending } = p as RepsPerSetProgressionDto;
    if (isWeightPending) return null;
    const top = Math.min(targetSets, isUnilateral ? 3 : 5);
    if (currentWeight === 0 && currentSetCount >= top) return `Aim for ${repRange.maximum} on every set`;
    return `Hit ${repRange.maximum} on every set to ${currentSetCount < top ? 'add a set' : 'add weight'}`;
  }
  if (p.type === 'MinimalSets') return `Reach ${(p as MinimalSetsProgressionDto).targetTotalReps} reps in fewer sets to drop a set`;
  return null;
}

/** The rule that explains a training max's last move, when the change matches one closely enough. */
export function lastRule(before: number | undefined, now: number | undefined): ProgressionRule | null {
  if (!before || !now) return null;
  const change = (now / before - 1) * 100;
  const nearest = TRAINING_MAX_RULES.reduce((a, b) => (Math.abs(b.percent! - change) < Math.abs(a.percent! - change) ? b : a));
  return Math.abs(nearest.percent! - change) <= 0.2 ? nearest : null;
}

export interface CurrentLoad {
  label: string;
  hint: string;
  value: string;
}

/** The row that says what the exercise runs on now: its training max, or its weight. Null for cardio. */
export function currentLoad(exercise: ExerciseDto): CurrentLoad | null {
  const p = exercise.progression;
  if (p.type === 'Linear') {
    const { trainingMax } = p as LinearProgressionDto;
    return {
      label: 'Training max',
      hint: 'Moves with your last set',
      value: exercise.isTrainingMaxPending ? 'Set it' : formatWeight(Math.round(trainingMax.value * 10) / 10, trainingMax.unit === WeightUnit.Pounds ? 'lbs' : 'kg'),
    };
  }
  if (p.type === 'RepsPerSet') {
    const rps = p as RepsPerSetProgressionDto;
    return {
      label: 'Weight',
      hint: `${rps.currentSetCount} of ${rps.targetSets} sets, ${repRangeText(rps.repRange.minimum, rps.repRange.maximum)} reps${rps.isUnilateral ? ' a side' : ''}`,
      value: rps.isWeightPending ? 'Set it' : formatWeight(rps.currentWeight, rps.weightUnit),
    };
  }
  if (p.type === 'MinimalSets') {
    const m = p as MinimalSetsProgressionDto;
    return { label: 'Weight', hint: `${m.targetTotalReps} reps in ${m.currentSetCount} sets`, value: formatWeight(m.currentWeight, m.weightUnit) };
  }
  return null;
}
