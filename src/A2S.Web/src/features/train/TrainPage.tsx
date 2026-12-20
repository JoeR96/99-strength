/**
 * Train (`/train`, its own tab): the plan. The current program with how far through it you are,
 * then your routines one tap from playing, and a way to start a new plan.
 */

import { Link } from 'react-router-dom';
import { ChevronRight, Plus } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { ProgressBar } from '@/components/ui/progress-bar';
import { useCurrentWorkout } from '@/hooks/useWorkouts';
import { useMobilityRoutines } from '@/hooks/useMobilityRoutines';
import { MobilityRoutineKind } from '@/types/mobility';
import type { WorkoutDto } from '@/types/workoutDtos';
import { estimateMinutes } from '@/features/routines/routinePlayer';

function ProgramCard({ workout }: { workout: WorkoutDto }) {
  return (
    <Link
      to="/workout"
      aria-label={`${workout.name}: open the plan`}
      className="block space-y-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-foreground/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-primary">Current program</p>
          <h2 className="truncate text-2xl font-bold">{workout.name}</h2>
          <p className="text-sm text-muted-foreground">
            Week {workout.currentWeek} of {workout.totalWeeks} · Block {workout.currentBlock} · {workout.daysPerWeek} days a week
          </p>
        </div>
        <ChevronRight aria-hidden className="mt-1 size-5 shrink-0 text-muted-foreground" />
      </div>
      <ProgressBar label="Weeks done" value={workout.currentWeek - 1} max={workout.totalWeeks} />
    </Link>
  );
}

function NoProgram() {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="text-xl font-semibold">No program yet</h2>
      <p className="text-sm text-muted-foreground">Pick a ready-made plan and your weights adjust every week from how your sets went.</p>
      <Button asChild className="w-full">
        <Link to="/plans/templates">Choose a plan</Link>
      </Button>
    </div>
  );
}

export function TrainPage() {
  const { data: workout, isLoading: loadingWorkout } = useCurrentWorkout();
  const { data: routines, isLoading: loadingRoutines, isError: routinesError } = useMobilityRoutines();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container-page space-y-6 py-4">
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-hero">Train</h1>
          <Button asChild variant="tinted" size="sm" className="rounded-full">
            <Link to="/plans/templates">
              <Plus aria-hidden="true" />
              New plan
            </Link>
          </Button>
        </header>

        {loadingWorkout ? (
          <p className="text-muted-foreground">Loading your program…</p>
        ) : workout ? (
          <ProgramCard workout={workout} />
        ) : (
          <NoProgram />
        )}

        <ListGroup label="Routines">
          {loadingRoutines && <ListRow label="Loading routines…" />}
          {routinesError && <ListRow label="Couldn't load your routines" to="/routines" />}
          {routines?.map((r) => (
            <ListRow
              key={r.id}
              label={r.name}
              description={r.kind === MobilityRoutineKind.FollowAlong ? `Video · ${r.targetMinutes} min` : `${estimateMinutes(r)} min`}
              value="Play"
              to={`/routines/${r.id}/play`}
            />
          ))}
          <ListRow label="Manage routines" description="Preview, edit or build a new one" to="/routines" />
        </ListGroup>

        <ListGroup label="Plans">
          <ListRow label="All programs" description="Switch or delete a program" to="/programs" />
          <ListRow label="Plan templates" description="Start a ready-made plan" to="/plans/templates" />
        </ListGroup>
      </main>
    </div>
  );
}
