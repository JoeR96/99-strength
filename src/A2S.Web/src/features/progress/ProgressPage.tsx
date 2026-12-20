/**
 * Progress: strength first (estimated 1RM per lift), then the weight trend against the plan's
 * checkpoints, this week's hard sets against their caps, and the checkpoints themselves.
 * Workout history and cardio tracks stay one tap away.
 */

import { Activity, History, RefreshCw } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { StrengthCard } from './StrengthCard';
import { addDays } from '@/lib/localDate';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useActivePlan } from '@/hooks/usePlan';
import { useWeightTrend } from '@/hooks/useBodyWeight';
import { useCurrentWorkout } from '@/hooks/useWorkouts';
import { useDayBudget } from '@/hooks/useDayBudget';
import { WeightTrendChart } from './WeightTrendChart';
import { VolumeThisWeek } from './VolumeThisWeek';
import { CheckpointsList } from './CheckpointsList';
import { PlanNameWithRename } from '@/features/plans/RenamePlanDialog';
import { CardioTrackProgress } from '@/features/cardio/CardioTrackProgress';

const TREND_DAYS = 90;

export function ProgressPage() {
  const date = useLocalToday();
  const trendQuery = useWeightTrend(addDays(date, -(TREND_DAYS - 1)), date);
  const planQuery = useActivePlan();
  const workoutQuery = useCurrentWorkout();
  const workout = workoutQuery.data ?? null;
  const budgetQuery = useDayBudget(workout?.id, workout?.currentDay ?? 1, workout?.currentWeek);

  const plan = planQuery.data ?? null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container-page space-y-4 py-4">
        <header>
          <h1 className="text-hero">Progress</h1>
          {plan && <PlanNameWithRename planId={plan.id} name={plan.name} />}
        </header>

        {workout && <StrengthCard workoutId={workout.id} />}

        {trendQuery.isLoading && <div className="h-72 animate-pulse rounded-lg bg-muted" aria-hidden="true" />}
        {trendQuery.isError && (
          <section className="rounded-lg border border-destructive/50 bg-card p-4" role="alert">
            <p className="text-sm text-foreground">Couldn't load your weight trend.</p>
            <Button variant="outline" className="mt-3 h-11" onClick={() => void trendQuery.refetch()}>
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
          </section>
        )}
        {trendQuery.data && (
          <WeightTrendChart
            trend={trendQuery.data}
            checkpoints={plan?.checkpoints ?? []}
            startDate={plan?.startDate}
            startKg={plan?.startWeightKg}
            today={date}
          />
        )}

        <VolumeThisWeek
          budget={budgetQuery.data}
          loading={workoutQuery.isLoading || budgetQuery.isLoading}
          error={budgetQuery.isError}
        />

        {plan && trendQuery.data && <CheckpointsList checkpoints={plan.checkpoints} points={trendQuery.data.points} today={date} />}

        <CardioTrackProgress />

        <ListGroup label="More">
          <ListRow icon={<History />} label="Workout history" description="Every completed day and what changed" to="/history" />
          <ListRow icon={<Activity />} label="Cardio tracks" description="Walks, runs and the stair finisher" to="/cardio" />
        </ListGroup>
      </main>
    </div>
  );
}
