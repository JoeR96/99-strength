/**
 * Full-screen follow-along player for a routine at home. It starts by itself after a three-second countdown:
 * big type, one step at a time, holds count down (reps wait for Done) and per-side drills switch sides, left
 * first. Drills with levels offer the easier and harder version. Finishing records the routine as done today
 * and asks how each levelled drill felt; "Mark as complete" records it without playing. Both queue offline.
 * Leaving goes back to where the person came from. Follow-along routines get their own screen.
 */

import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { CheckCircle2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMobilityRoutine } from '@/hooks/useMobilityRoutines';
import { useGoBack } from '@/hooks/useGoBack';
import { cn } from '@/lib/utils';
import { DoseUnit, MobilityRoutineKind, type MobilityRoutineDto } from '@/types/mobility';
import { buildSteps, drillTicks, formatDose, initialState, playerReducer, type PlayerStep } from './routinePlayer';
import { beep, primeAudio, useWakeLock } from './playerEffects';
import { levelLabel, levelNeighbours, shortDose } from './drillLevels';
import { DrillFeedbackPanel } from './DrillFeedbackPanel';
import { FollowAlongPlayer } from './FollowAlongPlayer';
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

function Player({ routine }: { routine: MobilityRoutineDto }) {
  const leave = useGoBack('/train');
  const completion = useMarkRoutineDone(routine);
  const steps = useMemo(() => buildSteps(routine), [routine]);
  const [state, dispatch] = useReducer(playerReducer, steps, initialState);
  const [showAlt, setShowAlt] = useState(false);
  // Which alternative is open, tied to the drill it was opened on so a new drill starts closed.
  const [levelChoice, setLevelChoice] = useState<{ drill: number; which: 'easier' | 'harder' } | null>(null);
  const [sessionKey] = useState(newSessionKey);

  const finished = state.phase === 'finished';
  const running = !finished && !state.paused;
  useWakeLock(!finished);
  // The tap on Play unlocked sound; iOS wants the audio context resumed after it.
  useEffect(primeAudio, []);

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
  const stepDrill = step ? routine.drills[step.drillIndex] : undefined;
  const neighbours = stepDrill ? levelNeighbours(stepDrill) : { easier: null, harder: null };
  const showLevel = step && levelChoice?.drill === step.drillIndex ? levelChoice.which : null;
  const setShowLevel = (which: 'easier' | 'harder') =>
    setLevelChoice(showLevel === which || !step ? null : { drill: step.drillIndex, which });
  const shownLevel = showLevel ? neighbours[showLevel] : null;
  const ticks = drillTicks(state, routine.drills.length);
  const next = state.steps[state.index + 1];
  const progress = state.steps.length ? Math.round((state.index / state.steps.length) * 100) : 100;

  // Finishing counts by itself, once, as soon as today's sessions are known. Skipping every step doesn't.
  const recorded = useRef(false);
  const { ready, hasPlan, done, mark } = completion;
  useEffect(() => {
    if (!finished || recorded.current || !ready || !hasPlan || done || !ticks.some(Boolean)) return;
    recorded.current = true;
    mark({ drillTicks: ticks });
  });

  const markComplete = () => mark({ drillTicks: finished && ticks.some(Boolean) ? ticks : routine.drills.map(() => true) }, leave);
  const canMark = ready && hasPlan && !done;

  return (
    <div className="flex min-h-dvh flex-col bg-background pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <header className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3">
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={leave} aria-label="Close">
          <X className="size-6" aria-hidden="true" />
        </Button>
        <p className="max-w-40 truncate text-center font-semibold">{routine.name}</p>
        {canMark && !(finished && completion.saving) ? (
          <Button type="button" variant="outline" size="sm" className="justify-self-end rounded-full px-3" onClick={markComplete} disabled={completion.saving}>
            Mark as complete
          </Button>
        ) : (
          <span />
        )}
      </header>
      <div className="mx-4 mt-3 flex gap-1.5" role="progressbar" aria-label="Routine progress" aria-valuenow={finished ? 100 : progress} aria-valuemin={0} aria-valuemax={100}>
        {routine.drills.map((d, i) => (
          <span key={d.name} className={cn('h-1 flex-1 rounded-full', finished || (step && i <= step.drillIndex) ? 'bg-primary' : 'bg-foreground/15')} />
        ))}
      </div>

      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        {step && !finished && (
          <div className="w-full max-w-md space-y-4" aria-live="polite">
            <p className="text-muted-foreground">{[sideLabel(step), `${step.side ? 'set' : 'Set'} ${step.setNumber} of ${step.setsOnSide}`, step.seconds === null ? formatDose(step.unit, step.amount) : null].filter(Boolean).join(' · ')}</p>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{showAlt && step.standingAlternative ? step.standingAlternative : step.drillName}</h1>
            <div
              className={cn('py-3 font-display text-[7rem] font-bold leading-none tabular-nums', state.phase === 'prep' && 'text-muted-foreground')}
              data-testid="player-clock"
              role="timer"
              aria-live="off"
              aria-label={state.remaining === null ? 'Tap Done when finished' : `${state.remaining} seconds`}
            >
              {state.remaining === null ? step.amount : formatClock(state.remaining)}
            </div>
            <p className="font-medium text-primary">{state.phase === 'prep' ? 'Get ready' : state.remaining === null ? 'Tap Done when finished' : step.unit === DoseUnit.Breaths ? 'Breathe' : 'Hold'}</p>
            {step.levelName && (
              <p className="text-base font-medium text-primary" data-testid="player-level">
                {stepDrill?.levels?.[stepDrill.currentLevel ?? 0] ? levelLabel(stepDrill.levels[stepDrill.currentLevel ?? 0]) : step.levelName}
              </p>
            )}
            {step.cues && <p className="text-base text-muted-foreground">{step.cues}</p>}
            {(neighbours.easier || neighbours.harder) && (
              <div className="flex flex-wrap justify-center gap-2">
                {neighbours.easier && (
                  <Button variant="ghost" className="h-11" aria-expanded={showLevel === 'easier'} onClick={() => setShowLevel('easier')}>
                    Too much? Easier version
                  </Button>
                )}
                {neighbours.harder && (
                  <Button variant="ghost" className="h-11" aria-expanded={showLevel === 'harder'} onClick={() => setShowLevel('harder')}>
                    Harder version
                  </Button>
                )}
              </div>
            )}
            {shownLevel && (
              <p className="rounded-lg border border-border bg-card p-3 text-base text-foreground" data-testid="level-alternative">
                {levelLabel(shownLevel)} · {shortDose(shownLevel.sets, shownLevel.dose)}
                {shownLevel.cues ? ` · ${shownLevel.cues}` : ''}
              </p>
            )}
            {step.standingAlternative && (
              <Button variant="ghost" className="h-11" onClick={() => setShowAlt((v) => !v)}>
                {showAlt ? 'Show the floor version' : 'Floor out? Show the standing version'}
              </Button>
            )}
            {next && (
              <p className="text-sm text-muted-foreground">
                Next: {next.drillName}
                {sideLabel(next) ? ` (${sideLabel(next)!.toLowerCase()})` : ''}
              </p>
            )}
          </div>
        )}

        {finished && (
          <div className="w-full max-w-md space-y-5">
            <CheckCircle2 className="mx-auto size-16 text-success" aria-hidden="true" />
            <div>
              <h1 className="text-hero">Routine finished</h1>
              <p className="mt-1 text-muted-foreground" role="status">
                {done ? 'Marked done for today.' : completion.saving || !ready ? 'Saving…' : !hasPlan ? 'Start a plan to keep a record of your sessions.' : completion.failed ? "It couldn't be saved. Tap Mark as complete to try again." : 'Tap Mark as complete if you did it another way.'}
              </p>
            </div>
            <DrillFeedbackPanel routine={routine} ticks={ticks} sessionKey={sessionKey} />
            <Button type="button" variant="outline" size="lg" className="w-full" onClick={leave}>
              Close
            </Button>
          </div>
        )}
      </main>

      {!finished && (
        <footer className="flex items-center justify-center gap-8 px-4 pb-4">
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
        </footer>
      )}
    </div>
  );
}
