/**
 * "Weight and sets" of one exercise in the plan: how it moves (training max or reps per set) and the numbers
 * that go with it. A new weight or training max is a plain edit; anything else rebuilds the progression.
 */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import { useSubstituteExercise, useUpdateExercises } from '@/hooks/useWorkouts';
import { shortExerciseName } from '@/lib/exerciseNames';
import type { ExerciseDto } from '@/types/workout';
import { editPlan, formValues, validate, type EditForm, type EditType } from './editExercise';

const TYPES: { value: EditType; label: string }[] = [
  { value: 'Linear', label: 'Training max' },
  { value: 'RepsPerSet', label: 'Reps per set' },
];

const HINT: Record<EditType, string> = {
  Linear: 'About 90% of your best single. The last set of each session moves it.',
  RepsPerSet: 'You add sets first, then weight.',
  MinimalSets: 'You aim for a total number of reps in as few sets as you can.',
};

function Field({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="decimal" className="h-12" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function EditExerciseSheet({ exercise, workoutId, onClose }: { exercise: ExerciseDto; workoutId: string; onClose: () => void }) {
  const [form, setForm] = useState<EditForm>(() => formValues(exercise));
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateExercises();
  const rebuild = useSubstituteExercise();
  const saving = update.isPending || rebuild.isPending;
  const set = (patch: Partial<EditForm>) => {
    setError(null);
    setForm((f) => ({ ...f, ...patch }));
  };

  const save = () => {
    const problem = validate(form);
    if (problem) {
      setError(problem);
      return;
    }
    const plan = editPlan(exercise, form);
    const done = {
      onSuccess: () => {
        toast.success('Saved');
        onClose();
      },
      onError: () => setError('Could not save. Check your connection and try again.'),
    };
    if (!plan) onClose();
    else if (plan.kind === 'update') update.mutate({ workoutId, request: { updates: [plan.update] } }, done);
    else rebuild.mutate({ workoutId, request: plan.request }, done);
  };

  return (
    <Sheet title="Weight and sets" description={shortExerciseName(exercise.name)} onClose={onClose} testId="edit-exercise">
      {form.type !== 'MinimalSets' && <SegmentedControl label="How it moves" value={form.type} onChange={(type) => set({ type })} options={TYPES} />}
      <p className="px-1 text-sm text-muted-foreground">{HINT[form.type]}</p>
      {form.type === 'Linear' && <Field id="edit-tm" label={`Training max (${form.unit})`} value={form.trainingMax} onChange={(trainingMax) => set({ trainingMax })} />}
      {form.type !== 'Linear' && <Field id="edit-weight" label={`Weight (${form.unit})`} value={form.weight} onChange={(weight) => set({ weight })} />}
      {form.type === 'RepsPerSet' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field id="edit-min" label="Reps from" value={form.repMin} onChange={(repMin) => set({ repMin })} />
            <Field id="edit-max" label="Reps to" value={form.repMax} onChange={(repMax) => set({ repMax })} />
            <Field id="edit-sets" label="Sets now" value={form.sets} onChange={(sets) => set({ sets })} />
            <Field id="edit-target" label="Sets to build to" value={form.targetSets} onChange={(targetSets) => set({ targetSets })} />
          </div>
          <label className="flex min-h-11 items-center gap-3 px-1">
            <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={form.unilateral} onChange={(e) => set({ unilateral: e.target.checked })} />
            One side at a time
          </label>
        </>
      )}
      {error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="button" size="lg" className="w-full" onClick={save} disabled={saving}>
        {saving ? 'Saving…' : 'Save'}
      </Button>
    </Sheet>
  );
}
