/** How an exercise moves and its numbers: the fields behind "Weight and sets" and "Build my own". */

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { EditForm, EditType } from './editExercise';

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

export function ExerciseFields({ form, onChange }: { form: EditForm; onChange: (patch: Partial<EditForm>) => void }) {
  return (
    <>
      {form.type !== 'MinimalSets' && <SegmentedControl label="How it moves" value={form.type} onChange={(type) => onChange({ type })} options={TYPES} />}
      <p className="px-1 text-sm text-muted-foreground">{HINT[form.type]}</p>
      {form.type === 'Linear' && <Field id="edit-tm" label={`Training max (${form.unit})`} value={form.trainingMax} onChange={(trainingMax) => onChange({ trainingMax })} />}
      {form.type !== 'Linear' && <Field id="edit-weight" label={`Weight (${form.unit})`} value={form.weight} onChange={(weight) => onChange({ weight })} />}
      {form.type === 'RepsPerSet' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field id="edit-min" label="Reps from" value={form.repMin} onChange={(repMin) => onChange({ repMin })} />
            <Field id="edit-max" label="Reps to" value={form.repMax} onChange={(repMax) => onChange({ repMax })} />
            <Field id="edit-sets" label="Sets now" value={form.sets} onChange={(sets) => onChange({ sets })} />
            <Field id="edit-target" label="Sets to build to" value={form.targetSets} onChange={(targetSets) => onChange({ targetSets })} />
          </div>
          <label className="flex min-h-11 items-center gap-3 px-1">
            <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={form.unilateral} onChange={(e) => onChange({ unilateral: e.target.checked })} />
            One side at a time
          </label>
        </>
      )}
    </>
  );
}
