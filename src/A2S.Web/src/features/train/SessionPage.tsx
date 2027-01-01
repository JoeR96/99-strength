/**
 * One session of the plan (`/train/session/:day?week=N`): what it works, the warm-up, one line per exercise and the
 * cardio. Tap an exercise for its page. Start shows only on the session that is next.
 */

import { useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Ellipsis, Link2, Play, Plus } from 'lucide-react';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useMobilityRoutines } from '@/hooks/useMobilityRoutines';
import { useAddExercise, useCurrentCycle, useCurrentWorkout, useWeekPlan } from '@/hooks/useWorkouts';
import { routineMinutes } from '@/features/routines/routinePlayer';
import { estimateMinutes } from '@/features/current/cycle';
import { ReplaceExerciseSheet } from '@/features/exercises/ReplaceExerciseSheet';
import { ExerciseGroupingEditor } from '@/features/workout/ExerciseGroupingEditor';
import { shortExerciseName } from '@/lib/exerciseNames';
import { ExerciseCategory, type DayNumber, type ExerciseTemplate } from '@/types/workout';
import { progressionLine } from './progression';
import { SessionLifts, SessionMap } from './SessionLifts';
import { sessionLabel } from './week';

export function SessionPage() {
  const day = Number(useParams<{ day: string }>().day);
  const [params] = useSearchParams();
  const workoutQuery = useCurrentWorkout();
  const workout = workoutQuery.data;
  const cycle = useCurrentCycle();
  const asked = Number(params.get('week'));
  const week = Number.isInteger(asked) && asked >= 1 ? asked : workout?.currentWeek;
  const planQuery = useWeekPlan(workout?.id, week, day);
  const routines = useMobilityRoutines();
  const [open, setOpen] = useState<'add' | 'menu' | 'supersets' | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const add = useAddExercise();

  if (!workoutQuery.isLoading && (!workout || !(day >= 1 && day <= workout.daysPerWeek))) return <Navigate to="/train" replace />;

  const plan = planQuery.data;
  const label = plan?.sessionLabel ?? sessionLabel(cycle.data, day);
  const warmUp = routines.data?.find((r) => r.id === plan?.warmUpRoutineId) ?? null;
  const inDay = workout?.exercises.filter((e) => e.assignedDay === day).sort((a, b) => a.orderInDay - b.orderInDay) ?? [];
  const done = workout && week !== undefined && (week < workout.currentWeek || (week === workout.currentWeek && workout.completedDaysInCurrentWeek.includes(day)));
  const canStart = Boolean(plan?.isCurrent) && !done;
  const close = () => setOpen(null);

  const addExercise = (template: ExerciseTemplate) => {
    if (!workout) return;
    close();
    add.mutate(
      {
        workoutId: workout.id,
        request: {
          templateName: template.name,
          category: ExerciseCategory.Accessory,
          progressionType: 'RepsPerSet',
          assignedDay: day as DayNumber,
          orderInDay: Math.max(0, ...inDay.map((e) => e.orderInDay)) + 1,
        },
      },
      {
        onSuccess: () => toast.success(`${shortExerciseName(template.name)} added. Set its weight in your first session.`),
        onError: () => toast.error('Could not add it. Check your connection and try again.'),
      }
    );
  };

  return (
    <SubPage
      title={label}
      backTo="/train"
      action={
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={() => setOpen('menu')} aria-label="More">
          <Ellipsis className="size-5" aria-hidden="true" />
        </Button>
      }
      footer={
        canStart ? (
          <Button asChild size="lg" className="w-full">
            <Link to={`/gym/${day}`}>
              <Play aria-hidden="true" />
              Start workout
            </Link>
          </Button>
        ) : undefined
      }
    >
      <p className="px-1 text-sm text-muted-foreground">
        {week ? `Week ${week} · ` : ''}Session {day} of {workout?.daysPerWeek ?? '…'}
        {plan ? ` · about ${estimateMinutes(plan, warmUp ? routineMinutes(warmUp) : 0)} min` : ''}
        {plan?.isDeloadWeek ? ' · Deload' : ''}
        {done ? ' · Done' : ''}
      </p>

      {planQuery.isLoading && <div className="h-72 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {planQuery.isError && (
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p>Couldn't load this session.</p>
          <Button variant="outline" className="h-11" onClick={() => void planQuery.refetch()}>
            Try again
          </Button>
        </div>
      )}

      {plan && <SessionMap exercises={plan.exercises} picked={picked} />}
      {plan && (
        <ListGroup>
          {warmUp && (
            <ListRow
              label="Warm-up"
              description={warmUp.drills.map((d) => d.name).slice(0, 3).join(', ') || warmUp.name}
              value={`${warmUp.drills.length} ${warmUp.drills.length === 1 ? 'drill' : 'drills'}`}
              to={`/routines/${warmUp.id}`}
            />
          )}
          <SessionLifts exercises={plan.exercises} moves={new Map(inDay.map((e) => [e.id, progressionLine(e, plan.isDeloadWeek)]))} picked={picked} onPick={setPicked} />
          {plan.cardio && <ListRow label={plan.cardio.name} description={plan.cardio.prescription} to={plan.cardio.kind === 'Track' ? '/cardio' : undefined} />}
        </ListGroup>
      )}

      {plan && (
        <Button type="button" variant="ghost" className="w-full text-primary hover:text-primary" onClick={() => setOpen('add')} disabled={add.isPending}>
          <Plus aria-hidden="true" />
          {add.isPending ? 'Adding…' : 'Add exercise'}
        </Button>
      )}

      {open === 'add' && (
        <ReplaceExerciseSheet name="" title="Add exercise" description={`Goes at the end of ${label}, every week.`} onPick={addExercise} onClose={close} />
      )}
      {open === 'menu' && (
        <Sheet title={label} onClose={close}>
          <ListGroup>
            <ListRow icon={<Plus />} label="Add exercise" onClick={() => setOpen('add')} />
            <ListRow icon={<Link2 />} label="Supersets and extra sets" onClick={() => setOpen('supersets')} />
          </ListGroup>
        </Sheet>
      )}
      {open === 'supersets' && workout && (
        <Sheet title="Supersets and extra sets" description="Exercises with the same number are done back to back, with one rest after both." onClose={close}>
          <ExerciseGroupingEditor workoutId={workout.id} exercises={inDay} onSaved={close} />
        </Sheet>
      )}
    </SubPage>
  );
}
