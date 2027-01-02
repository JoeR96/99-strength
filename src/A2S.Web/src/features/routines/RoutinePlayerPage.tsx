/**
 * Full-screen follow-along player for a routine at home: one step at a time with its picture, a big clock and a
 * spoken cue. Holds count down (reps wait for Done) and per-side drills switch sides, left first, with the picture
 * flipped for the right. Watch opens the move's video and holds the clock until it is closed. `?len=short|long` plays the built-in sessions shorter or longer. Finishing records the
 * routine as done today with what each drill added; "Mark as complete" records it without playing. Both queue
 * offline. Leaving goes back to where the person came from. Follow-along routines get their own screen.
 */

import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DemoSheet, WatchButton } from '@/features/home/DemoVideo';
import { drillInfo } from '@/features/home/drills';
import { ExercisePicture } from '@/features/home/ExercisePicture';
import { minutesDone, plannedWork, toLength, withLength, workDone } from '@/features/home/homeSessions';
import { useMobilityRoutine } from '@/hooks/useMobilityRoutines';
import { useHomeHistory } from '@/hooks/useHomeSessions';
import { useGoBack } from '@/hooks/useGoBack';
import { cn } from '@/lib/utils';
import { MobilityRoutineKind, type MobilityRoutineDto } from '@/types/mobility';
import { PREP_SECONDS, buildSteps, drillTicks, estimateMinutes, formatDose, initialState, playerReducer, type PlayerStep } from './routinePlayer';
import { beep, primeAudio, useWakeLock } from './playerEffects';
import { hush, say, useVoice } from './playerVoice';
import { levelLabel, levelNeighbours } from './drillLevels';
import { FollowAlongPlayer } from './FollowAlongPlayer';
import { RoutineFinish } from './RoutineFinish';
import { useMarkRoutineDone } from './useMarkRoutineDone';

function newSessionKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function sideLabel(step: PlayerStep): string | null {
  if (step.side === 'left') return 'Left side';
  if (step.side === 'right') return 'Right side';
  return null;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : String(s);
}

export function RoutinePlayerPage() {
  const { id } = useParams<{ id: string }>();
  const { routine, isLoading } = useMobilityRoutine(id);
  if (isLoading) return <p className="p-4 text-muted-foreground">Loading…</p>;
  if (!routine) return <Navigate to="/train" replace />;
  if (routine.kind === MobilityRoutineKind.FollowAlong) return <FollowAlongPlayer key={routine.id} routine={routine} />;
  return <Player key={routine.id} routine={routine} />;
}

/** "Left side, set 1 of 3", "30 seconds" for a single set. */
function stepLine(step: PlayerStep): string {
  const set = step.setsOnSide > 1 ? `set ${step.setNumber} of ${step.setsOnSide}` : null;
  const reps = step.seconds === null ? formatDose(step.unit, step.amount) : null;
  const line = [sideLabel(step), set, reps].filter(Boolean).join(', ') || formatDose(step.unit, step.amount);
  return line.charAt(0).toUpperCase() + line.slice(1);
}

function Player({ routine: full }: { routine: MobilityRoutineDto }) {
  const leave = useGoBack('/train');
  const [params] = useSearchParams();
  const length = toLength(params.get('len'));
  const completion = useMarkRoutineDone(full);
  // Read now, so the finish screen knows the week as it was before this session.
  useHomeHistory();
  // The steps stay as they were when it opened, whatever the feedback then changes.
  const [routine] = useState(() => withLength(full, length));
  const steps = useMemo(() => buildSteps(routine), [routine]);
  const [state, dispatch] = useReducer(playerReducer, steps, initialState);
  const [standing, setStanding] = useState(false);
  const [easierOn, setEasierOn] = useState<number | null>(null);
  const [watching, setWatching] = useState(false);
  const [voice, toggleVoice] = useVoice();
  const [sessionKey] = useState(newSessionKey);

  const finished = state.phase === 'finished';
  const running = !finished && !state.paused && !watching;
  useWakeLock(!finished);
  // The tap on Play unlocked sound; iOS wants the audio context resumed after it.
  useEffect(primeAudio, []);
  useEffect(() => hush, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  // Sounds on transitions: start of a hold, end of the routine.
  const last = useRef({ phase: state.phase, index: state.index });
  useEffect(() => {
    const prev = last.current;
    if (state.phase === 'work' && (prev.phase !== 'work' || prev.index !== state.index)) beep('go');
    else if (state.phase === 'prep' && prev.phase === 'work') beep('switch');
    else if (state.phase === 'finished' && prev.phase !== 'finished') beep('finish');
    last.current = { phase: state.phase, index: state.index };
  }, [state.phase, state.index]);

  const step = state.steps[state.index];
  // Spoken once as each step comes up: the whole cue the first time, then only the side or "again".
  const { index, steps: all } = state;
  useEffect(() => {
    const now = all[index];
    if (!voice || !now) return;
    const same = index > 0 && all[index - 1].drillIndex === now.drillIndex;
    say(same ? (sideLabel(now) ?? 'Same again') : [now.drillName, sideLabel(now), now.cues].filter(Boolean).join('. '));
  }, [voice, index, all]);

  const stepDrill = step ? routine.drills[step.drillIndex] : undefined;
  const info = step ? drillInfo(step.drillName) : null;
  const { easier } = stepDrill ? levelNeighbours(stepDrill) : { easier: null };
  const easierShown = step && easierOn === step.drillIndex && easier;
  const next = state.steps[state.index + 1];
  const ticks = drillTicks(state, full.drills.length);
  const played = ticks.some(Boolean);
  const work = workDone(state.steps, state.done);
  const minutes = minutesDone(state);
  const progress = state.steps.length ? Math.round((state.index / state.steps.length) * 100) : 100;
  const secondsLeft = state.steps.slice(state.index + 1).reduce((n, s) => n + PREP_SECONDS + (s.seconds ?? s.amount * 3), state.remaining ?? 0) + (state.phase === 'prep' ? (step?.seconds ?? 0) : 0);
  // Two ends of one movement swap every three seconds.
  const pictures = info?.pictures ?? [];
  const picture = pictures[pictures.length > 1 && state.phase === 'work' ? Math.floor((state.remaining ?? 0) / 3) % pictures.length : 0];

  // Finishing counts by itself, once, as soon as today's sessions are known. Skipping every step doesn't.
  const recorded = useRef(false);
  const { ready, hasPlan, done, mark } = completion;
  useEffect(() => {
    if (!finished || recorded.current || !ready || !hasPlan || done || !played) return;
    recorded.current = true;
    mark({ drillTicks: ticks, durationMinutes: minutes, work });
  });

  const markComplete = () =>
    mark(finished && played ? { drillTicks: ticks, durationMinutes: minutes, work } : { drillTicks: full.drills.map((_, i) => i < routine.drills.length), durationMinutes: estimateMinutes(routine), work: plannedWork(routine) }, leave);
  const canMark = ready && hasPlan && !done && !completion.saving;
  const status = done
    ? 'Marked done for today.'
    : completion.saving || !ready
      ? 'Saving…'
      : !hasPlan
        ? 'Start a plan to keep a record of your sessions.'
        : completion.failed
          ? "It couldn't be saved. Tap Mark as complete to try again."
          : 'Tap Mark as complete if you did it another way.';

  return (
    <div className="flex h-dvh flex-col bg-background pt-[max(env(safe-area-inset-top),0.5rem)] pb-[max(env(safe-area-inset-bottom),0.5rem)]">
      <header className="flex min-h-11 items-center gap-1 px-2">
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={leave} aria-label="Close">
          <X className="size-6" aria-hidden="true" />
        </Button>
        <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{finished ? routine.name : `${Math.max(1, Math.ceil(secondsLeft / 60))} min left`}</p>
        {canMark && (
          <Button type="button" variant="ghost" size="sm" className="rounded-full px-3" onClick={markComplete}>
            Mark as complete
          </Button>
        )}
        {!finished && (
          <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={toggleVoice} aria-pressed={voice} aria-label="Spoken instructions">
            {voice ? <Volume2 className="!size-5" aria-hidden="true" /> : <VolumeX className="!size-5" aria-hidden="true" />}
          </Button>
        )}
      </header>
      <div className="mx-4 mt-1 flex gap-1.5" role="progressbar" aria-label="Routine progress" aria-valuenow={finished ? 100 : progress} aria-valuemin={0} aria-valuemax={100}>
        {routine.drills.map((d, i) => (
          <span key={d.name} className={cn('h-1 flex-1 rounded-full', finished || (step && i <= step.drillIndex) ? 'bg-primary' : 'bg-foreground/15')} />
        ))}
      </div>

      {finished && <RoutineFinish routine={full} ticks={ticks} minutes={minutes} work={work} status={status} sessionKey={sessionKey} onClose={leave} />}

      {step && !finished && (
        <>
          <main className="flex min-h-0 flex-1 flex-col items-center justify-evenly overflow-y-auto px-5 py-2 text-center">
            {info && (
              <div className="relative">
                <ExercisePicture src={picture} figure={info.figure} mirrored={step.side === 'right'} className="aspect-square h-[min(15.5rem,32dvh)] rounded-2xl" />
                <WatchButton
                  name={step.drillName}
                  className="absolute bottom-2 right-2 bg-background text-foreground hover:bg-background"
                  onClick={() => {
                    hush();
                    setWatching(true);
                  }}
                />
              </div>
            )}
            <div className="max-w-md" aria-live="polite">
              <p className="font-semibold text-primary">{stepLine(step)}</p>
              <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{standing && step.standingAlternative ? step.standingAlternative : step.drillName}</h1>
            </div>
            <div
              className={cn('font-display text-[5.75rem] font-bold leading-none tabular-nums tracking-tighter', state.phase === 'prep' && 'text-muted-foreground')}
              data-testid="player-clock"
              role="timer"
              aria-live="off"
              aria-label={state.remaining === null ? 'Tap Done when finished' : `${state.remaining} seconds`}
            >
              {state.remaining === null ? step.amount : formatClock(state.remaining)}
            </div>
            <div className="min-h-12 max-w-sm">
              <p className={cn(easierShown && 'font-medium text-primary')} data-testid="player-cue">
                {easierShown ? levelLabel(easierShown) : [state.phase === 'prep' && 'Get into position.', step.cues].filter(Boolean).join(' ') || (state.remaining === null ? 'Tap Done when finished' : 'Hold')}
              </p>
              {!easierShown && stepDrill?.levels?.[stepDrill.currentLevel ?? 0]?.description && (
                <p className="mt-1 text-sm text-muted-foreground" data-testid="player-level">
                  {levelLabel(stepDrill.levels[stepDrill.currentLevel ?? 0])}
                </p>
              )}
            </div>
          </main>
          <div className="flex items-center justify-center gap-7 pb-3">
            <Button type="button" variant="outline" className="size-14 rounded-full p-0" onClick={() => dispatch({ type: 'back' })} aria-label="Previous step">
              <SkipBack className="!size-5" aria-hidden="true" />
            </Button>
            {state.phase === 'work' && state.remaining === null ? (
              <Button type="button" className="size-20 rounded-full p-0 text-lg" onClick={() => dispatch({ type: 'done' })} data-testid="step-done">
                Done
              </Button>
            ) : (
              <Button type="button" className="size-20 rounded-full p-0" onClick={() => dispatch({ type: state.paused ? 'resume' : 'pause' })} aria-label={state.paused ? 'Resume' : 'Pause'} data-testid="pause-resume">
                {state.paused ? <Play className="!size-7" aria-hidden="true" /> : <Pause className="!size-7" aria-hidden="true" />}
              </Button>
            )}
            <Button type="button" variant="outline" className="size-14 rounded-full p-0" onClick={() => dispatch({ type: state.phase === 'work' && state.remaining !== null ? 'done' : 'skip' })} aria-label="Next step">
              <SkipForward className="!size-5" aria-hidden="true" />
            </Button>
          </div>
          {watching && <DemoSheet name={step.drillName} onClose={() => setWatching(false)} />}
          <footer className="flex min-h-14 items-center gap-2 border-t border-border px-4 pt-2">
            <p className="min-w-0 flex-1 text-sm">
              <span className="text-muted-foreground">Next: </span>
              {!next ? 'finished' : next.drillIndex === step.drillIndex ? (sideLabel(next)?.toLowerCase() ?? 'same again') : next.drillName}
            </p>
            {step.standingAlternative && (
              <Button type="button" variant="outline" size="sm" className="rounded-full" aria-pressed={standing} onClick={() => setStanding((v) => !v)}>
                {standing ? 'On the floor' : 'Standing'}
              </Button>
            )}
            {easier && (
              <Button type="button" variant="outline" size="sm" className="rounded-full" aria-pressed={Boolean(easierShown)} onClick={() => setEasierOn(easierShown ? null : step.drillIndex)}>
                Easier
              </Button>
            )}
          </footer>
        </>
      )}
    </div>
  );
}
