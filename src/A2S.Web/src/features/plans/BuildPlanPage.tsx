/**
 * Build my own (`/setup`): pick a day, add its exercises, then name it and create it. The exercise list and
 * each exercise's settings open as sheets, so the day stays in view.
 */

import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { NumberStepper } from '@/components/ui/number-stepper';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import { workoutTemplates } from '@/data/workoutTemplates';
import { ReplaceExerciseSheet } from '@/features/exercises/ReplaceExerciseSheet';
import { validate } from '@/features/train/editExercise';
import { ExerciseFields } from '@/features/train/ExerciseFields';
import { useCreateWorkout, useCurrentWorkout } from '@/hooks/useWorkouts';
import { shortExerciseName } from '@/lib/exerciseNames';
import { cn } from '@/lib/utils';
import type { DayNumber, ProgramVariant } from '@/types/workout';
import { blocksFor, describeDraft, draftFrom, draftFromProgram, moveDraft, toCreateExercises, type DraftExercise } from './buildDraft';

const DAY_OPTIONS = (['2', '3', '4', '5', '6'] as const).map((value) => ({ value, label: value }));

function DraftSheet({
  exercise,
  onSave,
  onMove,
  onRemove,
  onClose,
}: {
  exercise: DraftExercise;
  onSave: (form: DraftExercise['form']) => void;
  /** Missing at the ends of the day. */
  onMove: { up?: () => void; down?: () => void };
  onRemove: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(exercise.form);
  const [error, setError] = useState<string | null>(null);
  return (
    <Sheet title={shortExerciseName(exercise.name)} description="Leave the weight empty to set it in your first session." onClose={onClose} testId="draft-exercise">
      <ExerciseFields
        form={form}
        onChange={(patch) => {
          setError(null);
          setForm((f) => ({ ...f, ...patch }));
        }}
      />
      {error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        type="button"
        size="lg"
        className="w-full"
        onClick={() => {
          const problem = validate(form, true);
          if (problem) setError(problem);
          else onSave(form);
        }}
      >
        Save
      </Button>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {onMove.up && (
          <Button type="button" variant="outline" onClick={onMove.up}>
            <ArrowUp aria-hidden="true" />
            Move up
          </Button>
        )}
        {onMove.down && (
          <Button type="button" variant="outline" onClick={onMove.down}>
            <ArrowDown aria-hidden="true" />
            Move down
          </Button>
        )}
      </div>
      <Button type="button" variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={onRemove}>
        <Trash2 aria-hidden="true" />
        Remove
      </Button>
    </Sheet>
  );
}

export function BuildPlanPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const reviewing = params.has('review');
  const current = useCurrentWorkout();
  const create = useCreateWorkout();

  const [name, setName] = useState('My plan');
  const [days, setDays] = useState<ProgramVariant>(4);
  const [day, setDay] = useState<DayNumber>(1);
  const [blocks, setBlocks] = useState([1, 2, 3]);
  const [exercises, setExercises] = useState<DraftExercise[]>([]);
  const [open, setOpen] = useState<'add' | 'programs' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const inDay = exercises.filter((e) => e.day === day);
  const editing = exercises.find((e) => e.id === editingId) ?? null;
  const editingAt = inDay.findIndex((e) => e.id === editingId);
  const move = (by: -1 | 1) => () => {
    setExercises((list) => moveDraft(list, editingId!, by));
    setEditingId(null);
  };
  const used = exercises.filter((e) => e.day <= days);
  const emptyDays = Array.from({ length: days }, (_, i) => i + 1).filter((d) => !used.some((e) => e.day === d));
  const changeDays = (value: string) => {
    const next = Number(value) as ProgramVariant;
    setDays(next);
    if (day > next) setDay(next);
  };

  const submit = () =>
    create.mutate(
      { name: name.trim(), variant: days, totalWeeks: blocks.length * 7, blockSequence: blocks, exercises: toCreateExercises(exercises, days), replaceActive: Boolean(current.data) },
      {
        onSuccess: () => {
          toast.success('Plan started');
          navigate('/today');
        },
        onError: () => toast.error('Could not create it. Check your connection and try again.'),
      }
    );

  if (reviewing && used.length > 0) {
    return (
      <SubPage
        title="Ready to start?"
        backTo="/setup"
        footer={
          <Button size="lg" className="w-full" onClick={submit} disabled={create.isPending || current.isLoading || name.trim() === ''}>
            {create.isPending ? 'Starting…' : 'Start plan'}
          </Button>
        }
      >
        <div className="space-y-1.5 px-1">
          <Label htmlFor="plan-name">Name</Label>
          <Input id="plan-name" className="h-12" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <section className="space-y-3 rounded-xl border border-border bg-card p-4">
          <h2 className="text-section">Length</h2>
          <NumberStepper label="7-week blocks" value={blocks.length} min={1} max={7} onChange={(n) => setBlocks((b) => (n < b.length ? b.slice(0, n) : [...b, ...blocksFor(n).slice(b.length)]))} />
          <p className="text-center text-sm text-muted-foreground">
            {blocks.length === 1 ? '1 block' : `${blocks.length} blocks`} of 7 weeks: {blocks.length * 7} weeks
          </p>
        </section>
        <ListGroup label="Your week">
          {Array.from({ length: days }, (_, i) => (i + 1) as DayNumber).map((d) => {
            const list = used.filter((e) => e.day === d);
            return (
              <ListRow
                key={d}
                label={`Day ${d}`}
                description={list.map((e) => shortExerciseName(e.name)).join(', ') || 'No exercises yet'}
                onClick={() => {
                  setDay(d);
                  navigate(-1);
                }}
              />
            );
          })}
        </ListGroup>
        {current.data && <p className="px-1 text-sm text-muted-foreground">{current.data.name} stops when this one starts. You can switch back from Train.</p>}
      </SubPage>
    );
  }

  return (
    <SubPage
      title="Build my own"
      backTo="/plans/templates"
      action={
        <Button size="sm" className="mr-2 rounded-full" disabled={used.length === 0} onClick={() => setParams({ review: '1' })}>
          Next
        </Button>
      }
    >
      <div className="space-y-1.5">
        <p className="px-1 text-sm text-muted-foreground" aria-hidden="true">
          Gym days a week
        </p>
        <SegmentedControl label="Gym days a week" options={DAY_OPTIONS} value={String(days) as '2' | '3' | '4' | '5' | '6'} onChange={changeDays} />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Day">
        {Array.from({ length: days }, (_, i) => (i + 1) as DayNumber).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === day}
            onClick={() => setDay(d)}
            className={cn(
              'min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              d === day ? 'bg-primary text-primary-foreground' : 'bg-foreground/[0.08] text-foreground hover:bg-foreground/[0.12]'
            )}
          >
            Day {d}
          </button>
        ))}
      </div>

      {inDay.length > 0 ? (
        <ListGroup>
          {inDay.map((e) => (
            <ListRow key={e.id} label={shortExerciseName(e.name)} description={describeDraft(e)} onClick={() => setEditingId(e.id)} />
          ))}
        </ListGroup>
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-muted-foreground">Nothing on day {day} yet.</p>
      )}
      <Button type="button" variant="outline" className="w-full" onClick={() => setOpen('add')}>
        <Plus aria-hidden="true" />
        Add exercise
      </Button>
      {exercises.length === 0 && (
        <Button type="button" variant="ghost" className="w-full text-primary hover:text-primary" onClick={() => setOpen('programs')}>
          Start from a program instead
        </Button>
      )}
      {used.length > 0 && emptyDays.length > 0 && <p className="px-1 text-sm text-muted-foreground">Still empty: {emptyDays.map((d) => `day ${d}`).join(', ')}.</p>}

      {open === 'add' && (
        <ReplaceExerciseSheet
          name=""
          title="Add exercise"
          description={`Goes at the end of day ${day}.`}
          onPick={(template) => {
            setExercises((list) => [...list, draftFrom(template, day)]);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'programs' && (
        <Sheet title="Start from a program" description="Fills in every day. Change anything you like after." onClose={() => setOpen(null)}>
          <ListGroup>
            {workoutTemplates.map((p) => (
              <ListRow
                key={p.id}
                label={p.name}
                description={`${p.variant} days a week · ${p.exercises.length} exercises`}
                onClick={() => {
                  setExercises(draftFromProgram(p));
                  setName(p.name);
                  setDays(p.variant);
                  setBlocks(p.blockSequence);
                  setDay(1);
                  setOpen(null);
                }}
              />
            ))}
          </ListGroup>
        </Sheet>
      )}
      {editing && (
        <DraftSheet
          key={editing.id}
          exercise={editing}
          onMove={{ up: editingAt > 0 ? move(-1) : undefined, down: editingAt < inDay.length - 1 ? move(1) : undefined }}
          onSave={(form) => {
            setExercises((list) => list.map((e) => (e.id === editing.id ? { ...e, form } : e)));
            setEditingId(null);
          }}
          onRemove={() => {
            setExercises((list) => list.filter((e) => e.id !== editing.id));
            setEditingId(null);
          }}
          onClose={() => setEditingId(null)}
        />
      )}
    </SubPage>
  );
}
