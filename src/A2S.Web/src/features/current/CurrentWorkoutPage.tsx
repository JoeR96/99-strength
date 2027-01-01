/**
 * Today (`/today`, also `/current`): the training cycle, not the calendar. The next session to do with Start,
 * then "Also today" (cardio outside the lifts, mobility), the habits, and the session after this one. Only
 * "no active workout" shows the plan picker.
 *
 * With a Hevy key stored it pulls in the background on mount, on resume and on Refresh / pull-to-refresh.
 */

import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useCurrentCycle } from '@/hooks/useWorkouts';
import { useActivePlan, useToday } from '@/hooks/usePlan';
import { trackIsForDay } from '@/features/train/weekSchedule';
import { hevyErrorMessage, useAutoPullHevy, useHevyInbox } from '@/hooks/useHevySync';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useHevyStatus } from '@/contexts/hevyStatusContext';
import { useOnlineStatus } from '@/offline/useOnlineStatus';
import { usePendingSyncCount } from '@/offline/context';
import { useMobilityRoutines } from '@/hooks/useMobilityRoutines';
import { useRetryHevyPost } from '@/hooks/useGymSession';
import { useHabitsToday } from '@/hooks/useHabits';
import { PendingSyncBadge } from '@/features/today/PendingSyncBadge';
import { StreakChip } from '@/features/today/StreakChip';
import { HevySyncNotice } from '@/features/today/HevySyncNotice';
import { TodayPhaseHeadsUp } from '@/features/today/PhaseHeadsUpCard';
import { CurrentSessionCard } from './CurrentSessionCard';
import { LastSessionStrip } from './LastSessionStrip';
import { TodayHabits } from './TodayHabits';
import { splitCycle } from './cycle';
import { AlsoToday } from './AlsoToday';
import { CheckDueRow, HomeTodayCard } from '@/features/home/HomeTodayCard';
import { sessionFor } from '@/features/home/homeSessions';
import { SessionPreviewSheet } from './SessionPreviewSheet';
import { useTodayCardio } from '@/hooks/useCardioTracks';
import { LoggedBanner } from '@/features/cardio/LoggedBanner';
import { TrackLogSheet } from '@/features/cardio/TrackLogSheet';
import { useTrackLog } from '@/features/cardio/useTrackLog';
import { MatchHevySheet } from '@/features/hevy/MatchHevySheet';
import { CardioTrackStatus } from '@/types/cardioTracks';
import { SessionKind, SessionStatus } from '@/types/plan';
import { isoWeekday } from '@/lib/localDate';
import { shortExerciseName } from '@/lib/exerciseNames';

/** "Sunday 20 December" for a local YYYY-MM-DD date. */
function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

export interface CurrentWorkoutPageProps {
  /** Overrides the offline queue length shown in the header (stories). */
  pendingSyncCount?: number;
}

export function CurrentWorkoutPage({ pendingSyncCount }: CurrentWorkoutPageProps) {
  const date = useLocalToday();
  const cycleQuery = useCurrentCycle();
  const todayQuery = useToday(date);
  const cardioQuery = useTodayCardio();
  const schedule = useActivePlan().data?.schedule;
  const habitsQuery = useHabitsToday(date);
  const routines = useMobilityRoutines();
  const queuedCount = usePendingSyncCount();
  const pendingCount = pendingSyncCount ?? queuedCount;

  const { isConfigured: hevyConfigured } = useHevyStatus();
  const online = useOnlineStatus();
  const pull = useAutoPullHevy(hevyConfigured && online);
  const inboxQuery = useHevyInbox(hevyConfigured);
  const retryHevy = useRetryHevyPost();

  const refresh = () => {
    if (pull.isPending) return;
    if (!online) {
      toast("You're offline. Showing what's saved on this device.");
      return;
    }
    if (hevyConfigured) pull.mutate({ manual: true, announce: 'always' });
    void cycleQuery.refetch();
    void todayQuery.refetch();
    void cardioQuery.refetch();
  };
  const pullGesture = usePullToRefresh(refresh);
  const refreshing = pull.isPending || (cycleQuery.isRefetching && !cycleQuery.isLoading);

  const cycle = cycleQuery.data;
  const split = cycle ? splitCycle(cycle) : null;
  const current = split?.current ?? null;
  const routineList = routines.data ?? [];
  const warmUp = current?.plan.warmUpRoutineId ? routineList.find((r) => r.id === current.plan.warmUpRoutineId) ?? null : null;
  const next = split?.thisWeek[0] ?? split?.nextWeek[0] ?? null;

  const trackLog = useTrackLog();
  const [previewing, setPreviewing] = useState(false);
  // The old inbox page links here with `?match=1`.
  const [params, setParams] = useSearchParams();
  const [matching, setMatching] = useState(params.get('match') !== null);
  const closeMatching = () => {
    setMatching(false);
    if (params.has('match')) setParams({}, { replace: true });
  };

  // A track that finishes a lift is part of that session, so it is not listed on its own.
  const finishers = new Set(cycle?.sessions.map((s) => s.plan.cardio?.cardioTrackId).filter(Boolean));
  const tracks = (cardioQuery.data?.tracks ?? [])
    .filter((t) => t.status === CardioTrackStatus.Active && !finishers.has(t.id))
    .map((track) => ({ track, done: track.lastSessionOn === date || (track.pendingSessions ?? 0) > 0 }))
    .filter(({ track, done }) => done || trackIsForDay(schedule, track.id, (isoWeekday(date) + 1) % 7));
  const mobility = (todayQuery.data?.sessions ?? []).filter((s) => s.kind === SessionKind.Mobility && s.mobilityRoutineId);
  const routineIds = [...new Set([...mobility.map((s) => s.mobilityRoutineId!), ...(current?.plan.pairedRoutineId ? [current.plan.pairedRoutineId] : [])])];
  const toPlay = routineIds.flatMap((id) => {
    const routine = routineList.find((r) => r.id === id);
    return routine ? [{ routine, done: mobility.some((s) => s.mobilityRoutineId === id && s.status === SessionStatus.Done) }] : [];
  });

  // The built-in home sessions (and the plan routines they replaced) are the home card, not rows.
  const atHome = toPlay.filter((r) => sessionFor(r.routine)).map((r) => r.routine);
  const alsoRoutines = toPlay.filter((r) => !sessionFor(r.routine));

  return (
    <div className="min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] lg:min-h-dvh bg-background">
      <Navbar />
      <main className="container-page space-y-4 py-4">
        {pullGesture.distance > 0 && (
          <p
            className="flex items-end justify-center overflow-hidden text-sm text-muted-foreground"
            style={{ height: pullGesture.distance / 2 }}
            aria-hidden="true"
            data-testid="pull-to-refresh-hint"
          >
            {pullGesture.ready ? 'Release to refresh' : 'Pull to refresh'}
          </p>
        )}

        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm text-muted-foreground" data-testid="today-date">{longDate(date)}</p>
            <h1 className="text-hero">Today</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <PendingSyncBadge count={pendingCount} />
            {habitsQuery.data && <StreakChip streak={habitsQuery.data.streak} />}
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0 rounded-full"
              onClick={refresh}
              disabled={refreshing}
              aria-label={hevyConfigured ? 'Refresh and pull from Hevy' : 'Refresh'}
              data-testid="today-refresh"
            >
              <RefreshCw className={refreshing ? 'animate-spin' : undefined} aria-hidden="true" />
            </Button>
          </div>
        </header>

        {hevyConfigured && (
          <HevySyncNotice
            inboxCount={inboxQuery.data?.length ?? 0}
            pullError={pull.isError ? hevyErrorMessage(pull.error, "Couldn't pull from Hevy.") : null}
            onOpenInbox={() => setMatching(true)}
            onRetry={refresh}
            retrying={pull.isPending}
            offline={!online}
          />
        )}

        {trackLog.logged && <LoggedBanner logged={trackLog.logged} onUndo={trackLog.undoLogged} undoing={trackLog.undoing} />}

        {cycleQuery.isLoading && <div className="h-64 animate-pulse rounded-lg bg-muted" aria-hidden="true" />}

        {cycleQuery.isError && (
          <section className="rounded-lg border border-destructive/50 bg-card p-4" role="alert">
            <p className="text-sm text-foreground">Couldn't load your workout.</p>
            <Button variant="outline" className="mt-3 h-11" onClick={() => void cycleQuery.refetch()}>
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
          </section>
        )}

        {cycle === null && (
          <section className="rounded-xl border border-border bg-card p-5" data-testid="no-plan">
            <h2 className="text-xl font-semibold">Pick a plan to start training</h2>
            <p className="mt-1.5 text-muted-foreground">Choose a ready-made plan or build your own. It takes about two minutes.</p>
            <Button asChild size="lg" className="mt-5 w-full">
              <Link to="/plans/templates">Choose a plan</Link>
            </Button>
          </section>
        )}

        {cycle?.isCompleted && (
          <section className="rounded-lg border border-border bg-card p-4" data-testid="program-complete">
            <h2 className="text-xl font-semibold text-foreground">Program complete</h2>
            <p className="mt-1 text-sm text-muted-foreground">All {cycle.totalWeeks} weeks done. Restart or pick a new plan.</p>
            <Button asChild variant="outline" className="mt-3 h-11">
              <Link to="/train">Open the plan</Link>
            </Button>
          </section>
        )}

        <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
          <div className="space-y-4">
        {current && cycle && <CurrentSessionCard session={current} daysPerWeek={cycle.daysPerWeek} warmUp={warmUp} />}

        {todayQuery.data && (
          <LastSessionStrip
            sessions={todayQuery.data.sessions}
            hevyConfigured={hevyConfigured}
            onRetry={(id) => retryHevy.mutate(id)}
            retrying={retryHevy.isPending}
          />
        )}

        <TodayPhaseHeadsUp date={date} />

        {cycle && !cycle.isCompleted && <HomeTodayCard scheduled={atHome} />}

        <AlsoToday tracks={tracks} routines={alsoRoutines} onLog={trackLog.setOpen} />

        {cycle && !cycle.isCompleted && <CheckDueRow />}
          </div>

          <div className="space-y-4">
        <TodayHabits date={date} />
        {next && (
          <button
            type="button"
            onClick={() => setPreviewing(true)}
            className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-2 text-left transition-colors hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            data-testid="next-session"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate">Next: {next.label}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {[...next.plan.exercises.slice(0, 2).map((e) => shortExerciseName(e.name)), next.plan.cardio?.name].filter(Boolean).join(' · ')}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        )}
          </div>
        </div>
      </main>
      {trackLog.open && (
        <TrackLogSheet key={trackLog.open.id} track={trackLog.open} onClose={() => trackLog.setOpen(null)} onSubmit={trackLog.submit} saving={trackLog.saving} />
      )}
      {previewing && next && (
        <SessionPreviewSheet
          session={next}
          warmUp={routineList.find((r) => r.id === next.plan.warmUpRoutineId) ?? null}
          before={current?.label ?? null}
          onClose={() => setPreviewing(false)}
        />
      )}
      {matching && hevyConfigured && inboxQuery.isSuccess && <MatchHevySheet items={inboxQuery.data} onClose={closeMatching} />}
    </div>
  );
}
