/**
 * Train (`/train`, its own tab): the plan. The current program with its ⋯, this week's sessions with Start on
 * the next one, then your routines one tap from playing.
 */

import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ellipsis, Play, Plus } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { ProgressBar } from '@/components/ui/progress-bar';
import { useCurrentCycle, useCurrentWorkout } from '@/hooks/useWorkouts';
import { useMobilityRoutines } from '@/hooks/useMobilityRoutines';
import { MobilityRoutineKind, routineKindLabel, type MobilityRoutineDto } from '@/types/mobility';
import type { WorkoutDto } from '@/types/workoutDtos';
import { routineMinutes } from '@/features/routines/routinePlayer';
import { MusclesCard } from './MusclesCard';
import { ProgramMenu, SwitchProgramSheet } from './ProgramSheets';
import { WeekSessions } from './WeekSessions';
import { YourWeekRow } from './YourWeek';

function ProgramCard({ workout, onMenu }: { workout: WorkoutDto; onMenu: () => void }) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4" aria-labelledby="program-heading">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="program-heading" className="truncate text-lg font-semibold">
            {workout.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            Week {workout.currentWeek} of {workout.totalWeeks} · Block {workout.currentBlock}
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="-mr-2 -mt-1 size-11 shrink-0 rounded-full text-foreground" onClick={onMenu} aria-label="Program options">
          <Ellipsis className="size-5" aria-hidden="true" />
        </Button>
      </div>
      <ProgressBar label="Weeks done" value={workout.currentWeek - 1} max={workout.totalWeeks} />
    </section>
  );
}

function NoProgram({ onSwitch }: { onSwitch: () => void }) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="text-xl font-semibold">No program yet</h2>
      <p className="text-sm text-muted-foreground">Pick a ready-made plan and your weights adjust every week from how your sets went.</p>
      <Button asChild className="w-full">
        <Link to="/plans/templates">Choose a plan</Link>
      </Button>
      <Button type="button" variant="ghost" className="w-full" onClick={onSwitch}>
        Go back to an earlier program
      </Button>
    </div>
  );
}

function routineLine(r: MobilityRoutineDto): string {
  const video = r.kind === MobilityRoutineKind.FollowAlong;
  return `${r.kind == null ? 'Routine' : video ? 'Follow-along' : routineKindLabel[r.kind]} · ${routineMinutes(r)} min`;
}

export function TrainPage() {
  const { data: workout, isLoading: loadingWorkout } = useCurrentWorkout();
  const { data: cycle } = useCurrentCycle();
  const { data: routines, isLoading: loadingRoutines, isError: routinesError, refetch: refetchRoutines } = useMobilityRoutines();
  // The old Programs page links here with `?switch=1`.
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState<'menu' | 'switch' | null>(params.get('switch') ? 'switch' : null);
  const close = () => {
    setSheet(null);
    if (params.has('switch')) setParams({}, { replace: true });
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] lg:min-h-dvh bg-background">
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
          <>
            <ProgramCard workout={workout} onMenu={() => setSheet('menu')} />
            <WeekSessions workout={workout} cycle={cycle} />
            <MusclesCard />
            <YourWeekRow />
          </>
        ) : (
          <NoProgram onSwitch={() => setSheet('switch')} />
        )}

        <ListGroup
          label="Routines"
          action={
            <Link to="/routines/new" className="-my-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary">
              <Plus className="size-4" aria-hidden="true" />
              New <span className="sr-only">routine</span>
            </Link>
          }
        >
          {loadingRoutines && <ListRow label="Loading routines…" />}
          {routinesError && <ListRow label="Couldn't load your routines" description="Tap to try again" onClick={() => void refetchRoutines()} />}
          {routines?.length === 0 && <ListRow label={<span className="text-muted-foreground">No routines yet</span>} />}
          {routines?.map((r) => (
            <li key={r.id} className="flex items-center">
              <Link
                to={`/routines/${r.id}`}
                className="min-w-0 flex-1 px-4 py-3 transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="block truncate">{r.name}</span>
                <span className="block text-sm text-muted-foreground">{routineLine(r)}</span>
              </Link>
              <Button asChild variant="tinted" size="sm" className="mr-4 shrink-0 rounded-full">
                <Link to={`/routines/${r.id}/play`}>
                  <Play aria-hidden="true" />
                  Play <span className="sr-only">{r.name}</span>
                </Link>
              </Button>
            </li>
          ))}
        </ListGroup>
      </main>
      {sheet === 'menu' && workout && <ProgramMenu workout={workout} onSwitch={() => setSheet('switch')} onClose={close} />}
      {sheet === 'switch' && <SwitchProgramSheet onClose={close} />}
    </div>
  );
}
