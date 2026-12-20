/**
 * The finish screen: three headline numbers, a plain list of what changes next time, the finisher's
 * progression and the Hevy status. One Done button back to Today.
 */

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/layout/Navbar";
import { StatTile } from "@/components/ui/stat-tile";
import { cn } from "@/lib/utils";
import type { CompleteDayResult, WorkoutDto, DayNumber, ExerciseEntry } from "./workoutSessionTypes";
import type { FinisherOutcomeDto } from "@/types/gym";
import { outcomeToStatus, statusBadgeClass, type OutcomeStatus } from "@/lib/outcomeStatus";

export interface CompletionStats {
  minutes?: number;
  setsDone?: number;
}

interface CompletionSummaryProps {
  result: CompleteDayResult;
  workout: WorkoutDto;
  dayNumber: DayNumber;
  dayName: string;
  exerciseEntries: ExerciseEntry[];
  onContinue: () => void;
  /** Where the session stands in Hevy (gym mode). The server posts finished sessions to Hevy. */
  hevyNotice?: ReactNode;
  /** The cardio finisher's progression, shown like the lifts' changes (gym mode). */
  finisherOutcome?: FinisherOutcomeDto | null;
  /** Duration and sets from the session on this device, when known. */
  stats?: CompletionStats;
}

const STATUS_WORD: Record<OutcomeStatus, string> = {
  success: "Up",
  failed: "Down",
  deload: "Deload",
  maintained: "Same",
};

const unitOf = (u: string) => (u === "Pounds" || u === "lbs" ? "lbs" : "kg");

export function CompletionSummary({
  result,
  workout,
  dayName,
  exerciseEntries,
  onContinue,
  hevyNotice,
  finisherOutcome,
  stats,
}: CompletionSummaryProps) {
  const changeFor = (exerciseId: string) => result.progressionChanges.find((c) => c.exerciseId === exerciseId);
  const listed = new Set(result.nextSessionExercises?.map((n) => n.exerciseId) ?? []);
  const otherChanges = result.progressionChanges.filter((c) => !listed.has(c.exerciseId));
  const hasNext = result.programComplete ? exerciseEntries.length > 0 : result.nextSessionExercises?.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container-page max-w-xl animate-rise space-y-6 py-6">
        <header className="space-y-2 text-center">
          <div className="mx-auto flex size-14 animate-tick items-center justify-center rounded-full bg-success text-success-foreground">
            <Check className="size-8" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-success">{result.programComplete ? "Program complete" : "Workout complete"}</p>
          <h1 className="text-hero" data-testid="completion-title">
            {result.programComplete ? "Program Complete!" : "Workout Complete!"}
          </h1>
          <p className="text-muted-foreground">
            {dayName} · Week {result.weekNumber}
            {result.isDeloadWeek && " · Deload week"}
          </p>
        </header>

        <div className="grid grid-cols-3 gap-2">
          <StatTile value={stats?.minutes !== undefined ? `${stats.minutes}m` : "–"} label="Duration" />
          <StatTile value={result.exercisesCompleted} label="Exercises" />
          <StatTile value={stats?.setsDone ?? "–"} label="Sets" />
        </div>

        {result.weekProgressed && !result.programComplete && (
          <p className="rounded-xl bg-primary/10 p-4 text-center font-semibold text-primary" data-testid="week-progressed-notice">
            Week Complete! Moving to Week {result.newCurrentWeek}
            {result.isDeloadWeek && " (Deload Week)"}
          </p>
        )}

        {result.programComplete && (
          <p className="rounded-xl bg-success p-4 text-center font-bold text-success-foreground" data-testid="program-complete-notice">
            You've completed the {workout.totalWeeks}-week program!
          </p>
        )}

        {hasNext && (
          <section className="space-y-2" aria-labelledby="next-session-title">
            <h2 id="next-session-title" className="text-section px-1" data-testid="next-session-title">
              {result.programComplete ? "Final Session Summary" : `Next ${dayName} Session (Week ${result.weekNumber + 1})`}
            </h2>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {result.programComplete
                ? exerciseEntries.map((entry, index) => (
                    <li key={entry.exercise.id} className="px-4 py-3" data-testid={`next-session-exercise-${index}`}>
                      <p className="font-semibold">{entry.exercise.name}</p>
                      <p className="text-sm text-muted-foreground">
                        <span data-testid={`next-sets-${index}`}>{entry.targetSets} sets</span>
                        {" × "}
                        <span data-testid={`next-reps-${index}`}>{entry.targetReps} reps</span>
                        {" at "}
                        <span data-testid={`next-weight-${index}`}>{entry.targetWeight.toFixed(1)} {entry.weightUnit}</span>
                      </p>
                    </li>
                  ))
                : result.nextSessionExercises.map((next, index) => {
                    const change = changeFor(next.exerciseId);
                    const status = change ? outcomeToStatus(change.change) : null;
                    return (
                      <li key={next.exerciseId} className="px-4 py-3" data-testid={`next-session-exercise-${index}`}>
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 font-semibold">{next.exerciseName}</p>
                          {status && (
                            <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-xs font-bold", statusBadgeClass(status))} data-testid={`outcome-label-${index}`}>
                              {STATUS_WORD[status]}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          <span data-testid={`next-sets-${index}`}>{next.setCount} sets</span>
                          {" × "}
                          <span data-testid={`next-reps-${index}`}>{next.targetReps} reps</span>
                          {" at "}
                          <span data-testid={`next-weight-${index}`}>{next.weight.toFixed(1)} {unitOf(next.weightUnit)}</span>
                          {next.hasAmrap && " · last set AMRAP"}
                        </p>
                        {change && <p className="text-xs text-muted-foreground" data-testid={`change-description-${index}`}>{change.change}</p>}
                      </li>
                    );
                  })}
            </ul>
          </section>
        )}

        {otherChanges.length > 0 && (
          <section className="space-y-2" aria-labelledby="progression-changes-title">
            <h2 id="progression-changes-title" className="text-section px-1" data-testid="progression-changes-title">
              What changed
            </h2>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {otherChanges.map((change, index) => {
                const status = outcomeToStatus(change.change);
                return (
                  <li key={change.exerciseId ?? index} className="flex items-start justify-between gap-3 px-4 py-3" data-testid={`progression-change-${index}`}>
                    <div className="min-w-0">
                      <p className="font-semibold">{change.exerciseName}</p>
                      <p className="text-sm text-muted-foreground">{change.change}</p>
                    </div>
                    <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-xs font-bold", statusBadgeClass(status))}>{STATUS_WORD[status]}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {result.exercisesPendingWeightConfirmation?.length > 0 && (
          <section className="space-y-2 rounded-xl bg-warning/10 p-4" data-testid="new-weights-card">
            <h2 className="font-semibold text-warning">New weights next session</h2>
            <p className="text-sm text-muted-foreground">Use the closest weight your gym has and log what you lift. The app adopts it automatically.</p>
            <ul className="space-y-1">
              {result.exercisesPendingWeightConfirmation.map((ex) => (
                <li key={ex.exerciseId} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{ex.exerciseName}</span>
                  <span className="shrink-0 font-semibold text-warning">
                    try {ex.suggestedWeight} {unitOf(ex.weightUnit)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {finisherOutcome && (
          <section className="rounded-xl border border-border bg-card p-4" data-testid="finisher-outcome">
            <h2 className="text-section">Cardio finisher</h2>
            <p className="mt-1 font-medium text-foreground">{finisherOutcome.summary}</p>
            {finisherOutcome.nextTime && <p className="mt-1 text-sm text-muted-foreground">{finisherOutcome.nextTime}</p>}
          </section>
        )}

        {hevyNotice}

        <Button className="h-14 w-full text-lg" onClick={onContinue} data-testid="continue-button">
          Done
        </Button>
      </main>
    </div>
  );
}
