/**
 * The finish screen. It leads with what today changed ("Bench Press goes up."), then lists next time's weights,
 * then offers the mobility routine that goes with the session. Hevy is only mentioned when it has not worked.
 */

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { formatWeight } from '@/lib/exerciseNames';
import { outcomeToStatus } from '@/lib/outcomeStatus';
import type { FinisherOutcomeDto } from '@/types/gym';
import type { MobilityRoutineDto } from '@/types/mobility';
import type { BestResult } from '@/features/gym/gymResult';
import type { CompleteDayResult, WorkoutDto } from './workoutSessionTypes';

export interface CompletionStats {
  minutes?: number;
  setsDone?: number;
  best?: BestResult | null;
}

interface CompletionSummaryProps {
  result: CompleteDayResult;
  workout: Pick<WorkoutDto, 'totalWeeks'>;
  /** "Upper A". */
  sessionName: string;
  /** Today's planned weight per exercise, so next time can show the step from it. */
  lifted?: { exerciseId: string; weight: number | null }[];
  onContinue: () => void;
  /** Where the session stands in Hevy, when it is not there yet. */
  hevyNotice?: ReactNode;
  /** The cardio finisher's progression, shown like the lifts' changes. */
  finisherOutcome?: FinisherOutcomeDto | null;
  /** From the session on this device, when known. */
  stats?: CompletionStats;
  pairedRoutine?: Pick<MobilityRoutineDto, 'id' | 'name' | 'targetMinutes' | 'drills'> | null;
}

function finisherNext(outcome: FinisherOutcomeDto): string {
  if (outcome.progressed && outcome.next) return outcome.next;
  const left = outcome.sessionsToStepUp ?? 0;
  return left > 0 ? `${left} more to step up` : 'Logged';
}

export function CompletionSummary({ result, workout, sessionName, lifted, onContinue, hevyNotice, finisherOutcome, stats, pairedRoutine }: CompletionSummaryProps) {
  const next = result.programComplete ? [] : (result.nextSessionExercises ?? []);
  const liftedWeight = (id: string) => lifted?.find((l) => l.exerciseId === id)?.weight ?? null;
  const askWeight = new Set((result.exercisesPendingWeightConfirmation ?? []).map((e) => e.exerciseId));
  const facts = [stats?.minutes !== undefined ? `${stats.minutes} min` : null, stats?.setsDone ? `${stats.setsDone} sets` : null].filter(Boolean).join(' · ');

  const headline = result.programComplete ? 'Program complete.' : (stats?.best?.headline ?? 'Good work.');
  const detail = result.programComplete ? `All ${workout.totalWeeks} weeks done.` : (stats?.best?.detail ?? facts);

  return (
    <div className="min-h-dvh bg-background" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <main className="mx-auto max-w-xl animate-rise space-y-6 px-4 pb-10 pt-12">
        <header>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-success">
            <CircleCheck className="size-[1.125rem]" aria-hidden="true" />
            {sessionName} saved
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight [text-wrap:balance]" data-testid="completion-title">
            {headline}
          </h1>
          {detail && <p className="mt-1 text-muted-foreground">{detail}</p>}
          {stats?.best && !result.programComplete && facts && <p className="mt-1 text-sm text-muted-foreground">{facts}</p>}
        </header>

        {result.weekProgressed && !result.programComplete && (
          <p className="rounded-xl bg-foreground/[0.06] px-4 py-3" data-testid="week-progressed-notice">
            Week {result.weekNumber} is done. Week {result.newCurrentWeek} is next{result.isDeloadWeek ? ', a deload week' : ''}.
          </p>
        )}

        {hevyNotice}

        {(next.length > 0 || finisherOutcome) && (
          <div data-testid="next-session">
            <ListGroup label={`Next ${sessionName}`}>
              {next.map((n, index) => {
                const before = liftedWeight(n.exerciseId);
                const change = result.progressionChanges.find((c) => c.exerciseId === n.exerciseId);
                const up = before !== null && n.weight > before;
                const same = before !== null && n.weight === before;
                const moreSets = same && change && outcomeToStatus(change.change) === 'success';
                return (
                  <ListRow
                    key={n.exerciseId}
                    label={n.exerciseName}
                    description={`${n.setCount} × ${n.targetReps}${n.hasAmrap ? '+' : ''}${askWeight.has(n.exerciseId) ? ' · or the closest your gym has' : ''}`}
                    value={
                      <span data-testid={`next-weight-${index}`}>
                        {n.weight <= 0 ? (
                          'Weight to set'
                        ) : (
                          <>
                            {before !== null && before > 0 && !same && <span className="mr-2">{formatWeight(before, n.weightUnit)} →</span>}
                            <span className={up || moreSets ? 'font-semibold text-success' : undefined}>{formatWeight(n.weight, n.weightUnit)}</span>
                            {same && (moreSets ? ', set added' : ', same')}
                          </>
                        )}
                      </span>
                    }
                  />
                );
              })}
              {finisherOutcome && (
                <ListRow
                  label={finisherOutcome.name}
                  value={
                    <span data-testid="finisher-outcome" className={finisherOutcome.progressed ? 'font-semibold text-success' : undefined}>
                      {finisherNext(finisherOutcome)}
                    </span>
                  }
                />
              )}
            </ListGroup>
          </div>
        )}

        {pairedRoutine && (
          <ListGroup label="Finish with">
            <ListRow
              label={pairedRoutine.name}
              description={[`${pairedRoutine.targetMinutes} min`, pairedRoutine.drills.length > 0 ? `${pairedRoutine.drills.length} drills` : null].filter(Boolean).join(' · ')}
              value={
                <Button asChild size="sm" className="rounded-full">
                  <Link to={`/routines/${pairedRoutine.id}/play`}>
                    <Play aria-hidden="true" />
                    Play
                  </Link>
                </Button>
              }
            />
          </ListGroup>
        )}

        <Button size="lg" variant={pairedRoutine ? 'outline' : 'default'} className="w-full" onClick={onContinue} data-testid="continue-button">
          Done
        </Button>
      </main>
    </div>
  );
}
