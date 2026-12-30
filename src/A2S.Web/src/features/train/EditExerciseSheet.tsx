/**
 * "Weight and sets" of one exercise in the plan: how it moves (training max or reps per set) and the numbers
 * that go with it. A new weight or training max is a plain edit; anything else rebuilds the progression.
 */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { useSubstituteExercise, useUpdateExercises } from '@/hooks/useWorkouts';
import { shortExerciseName } from '@/lib/exerciseNames';
import type { ExerciseDto } from '@/types/workout';
import { editPlan, formValues, validate, type EditForm } from './editExercise';
import { ExerciseFields } from './ExerciseFields';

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
      <ExerciseFields form={form} onChange={set} />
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
