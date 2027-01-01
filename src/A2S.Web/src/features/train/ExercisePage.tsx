/**
 * One exercise of the plan (`/train/exercise/:id`): its trend, what it runs on now, the next session, how it
 * moves, the last sessions and Replace. Everything the old exercise cards and modals did, on one page.
 */

import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Ellipsis, Info, RefreshCw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { useCurrentCycle, useCurrentWorkout, useRemoveExercise, useSubstituteExercise, useWorkoutHistory } from '@/hooks/useWorkouts';
import { ReplaceExerciseSheet } from '@/features/exercises/ReplaceExerciseSheet';
import { permanentSwap } from '@/features/exercises/replacement';
import { CardioSettingsDialog } from '@/features/gym/CardioSettingsDialog';
import { SetTrainingMaxDialog } from '@/features/gym/SetTrainingMaxDialog';
import { LiftChart } from '@/features/progress/LiftChart';
import { liftSeries, liftSessions } from '@/features/progress/strength';
import { CardioSessionList, CardioSettingsChanges } from '@/features/workout/CardioSessionList';
import { shortExerciseName } from '@/lib/exerciseNames';
import type { CardioStageProgressionDto, ExerciseTemplate } from '@/types/workout';
import { EditExerciseSheet } from './EditExerciseSheet';
import { HowItProgressesSheet } from './HowItProgressesSheet';
import { currentLoad, lastRule } from './progression';
import { setsAndWeight } from './week';

type Open = 'menu' | 'edit' | 'how' | 'replace' | 'trainingMax' | 'cardio' | null;

export function ExercisePage() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const workoutQuery = useCurrentWorkout();
  const workout = workoutQuery.data;
  const cycle = useCurrentCycle();
  const history = useWorkoutHistory(workout?.id, Boolean(workout));
  const [open, setOpen] = useState<Open>(null);
  const substitute = useSubstituteExercise();
  const remove = useRemoveExercise();
  const { confirm, ConfirmDialog } = useConfirmDialog();

  if (workoutQuery.isLoading) {
    return (
      <SubPage title="Exercise" backTo="/train">
        <p className="px-1 text-muted-foreground">Loading…</p>
      </SubPage>
    );
  }
  const exercise = workout?.exercises.find((e) => e.id === id);
  if (!workout || !exercise) return <Navigate to="/train" replace />;

  const close = () => setOpen(null);
  const past = history.data?.exerciseHistories.find((h) => h.exerciseId === id);
  const isCardio = exercise.progression.type === 'CardioStage';
  const cardio = isCardio ? (exercise.progression as CardioStageProgressionDto) : null;
  const series = past && !isCardio ? liftSeries(past) : null;
  const sessions = isCardio ? [] : liftSessions(past);
  const load = currentLoad(exercise);
  const next = cycle.data?.sessions.flatMap((s) => s.plan.exercises.map((e) => ({ session: s, planned: e }))).find((x) => x.planned.exerciseId === id);
  const planned = next ? setsAndWeight(next.planned) : null;

  const lastWeek = past?.weeklyHistory.filter((w) => w.sets.length > 0 && !w.isDeloadWeek).sort((a, b) => b.weekNumber - a.weekNumber)[0];
  const rule = exercise.progression.type === 'Linear' ? lastRule(lastWeek?.trainingMaxAtWeek, past?.trainingMax) : null;
  const last = rule && sessions[0] ? { rule, result: `${liftSessions(past && { ...past, weeklyHistory: [lastWeek!] })[0].sets}, ${rule.percent === 0 ? 'so it stayed the same' : `so it moved ${rule.then}`}` } : null;

  const replaceWith = (template: ExerciseTemplate) => {
    close();
    substitute.mutate(
      { workoutId: workout.id, request: permanentSwap(exercise, template) },
      {
        onSuccess: () => toast.success(`${shortExerciseName(template.name)} is in your plan now`),
        onError: () => toast.error('Could not replace it. Check your connection and try again.'),
      }
    );
  };

  const removeIt = async () => {
    close();
    const yes = await confirm({
      title: `Remove ${shortExerciseName(exercise.name)}?`,
      description: 'It leaves your plan from now on.',
      confirmLabel: 'Remove',
      variant: 'destructive',
    });
    if (!yes) return;
    remove.mutate(
      { workoutId: workout.id, exerciseId: exercise.id },
      {
        onSuccess: () => {
          toast.success('Removed from your plan');
          navigate(`/train/session/${exercise.assignedDay}`, { replace: true });
        },
        onError: () => toast.error('Could not remove it. Try again.'),
      }
    );
  };

  return (
    <SubPage
      title={shortExerciseName(exercise.name)}
      backTo={`/train/session/${exercise.assignedDay}`}
      action={
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={() => setOpen('menu')} aria-label="More">
          <Ellipsis className="size-5" aria-hidden="true" />
        </Button>
      }
    >
      {history.isLoading && <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {series && series.points.length > 0 && <LiftChart lift={series} points={series.points} />}

      <ListGroup>
        {load && (
          <ListRow
            label={load.label}
            description={load.hint}
            value={<span className="text-base">{load.value}</span>}
            onClick={() => setOpen(exercise.isTrainingMaxPending ? 'trainingMax' : 'edit')}
          />
        )}
        {cardio && (
          <ListRow
            label={cardio.intensityUnit === 'Level' ? 'Level' : 'Speed and incline'}
            description={cardio.stageName}
            value={cardio.isSettingsPending ? 'Set it' : cardio.intensityUnit === 'Level' ? `Level ${cardio.intensity}` : `${cardio.speed ?? '–'} km/h, ${cardio.intensity ?? '–'}%`}
            onClick={() => setOpen('cardio')}
          />
        )}
        {planned && (
          <ListRow
            label="Next session"
            description={planned.sets}
            value={planned.weight && <span className="text-base text-foreground">{planned.weight}</span>}
            to={`/train/session/${next!.session.day}?week=${next!.session.week}`}
          />
        )}
        <ListRow icon={<Info />} label="How this progresses" onClick={() => setOpen('how')} />
      </ListGroup>

      {isCardio ? (
        <section className="space-y-3 rounded-xl border border-border bg-card p-4">
          <h2 className="text-section">Last sessions</h2>
          <CardioSessionList sessions={past?.weeklyHistory ?? []} />
          <CardioSettingsChanges changes={past?.settingsChanges ?? []} />
        </section>
      ) : (
        <ListGroup label="Last sessions">
          {sessions.slice(0, 5).map((s) => (
            <ListRow key={s.key} label={s.date} description={s.sets} />
          ))}
          {sessions.length === 0 && !history.isLoading && <ListRow label={<span className="text-muted-foreground">Nothing logged yet</span>} />}
        </ListGroup>
      )}

      {!isCardio && (
        <Button type="button" variant="outline" className="w-full" onClick={() => setOpen('replace')} disabled={substitute.isPending}>
          <RefreshCw aria-hidden="true" />
          Replace exercise
        </Button>
      )}

      {open === 'menu' && (
        <Sheet title={shortExerciseName(exercise.name)} onClose={close}>
          <ListGroup>
            {!isCardio && <ListRow icon={<SlidersHorizontal />} label="Weight and sets" description="Weight, reps, and how it moves" onClick={() => setOpen('edit')} />}
            <ListRow icon={<Trash2 />} label="Remove from plan" destructive onClick={() => void removeIt()} />
          </ListGroup>
        </Sheet>
      )}
      {open === 'edit' && <EditExerciseSheet exercise={exercise} workoutId={workout.id} onClose={close} />}
      {open === 'how' && <HowItProgressesSheet exercise={exercise} last={last} onClose={close} />}
      {open === 'replace' && (
        <ReplaceExerciseSheet name={exercise.name} description="This changes your plan from the next session on." onPick={replaceWith} onClose={close} />
      )}
      {open === 'trainingMax' && (
        <SetTrainingMaxDialog open workoutId={workout.id} exerciseId={exercise.id} exerciseName={exercise.name} onClose={close} onSaved={(r) => toast.success(`Training max set: ${r.trainingMax} kg`)} />
      )}
      {open === 'cardio' && cardio && (
        <CardioSettingsDialog
          open
          workoutId={workout.id}
          exerciseId={exercise.id}
          name={exercise.name}
          block={{ ...cardio, kind: cardio.kind ?? (cardio.lane === 'Hard' && cardio.stageNumber > 1 ? 'Intervals' : 'Continuous') }}
          onClose={close}
        />
      )}
      {ConfirmDialog}
    </SubPage>
  );
}
