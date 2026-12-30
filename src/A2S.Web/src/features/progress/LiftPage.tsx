/** One lift (`/progress/lift/:id`): its trend over a range, best sets and last sessions. */

import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { SubPage } from '@/components/layout/SubPage';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useCurrentWorkout, useWorkoutHistory } from '@/hooks/useWorkouts';
import { shortExerciseName } from '@/lib/exerciseNames';
import { LiftChart } from './LiftChart';
import { bestSets, lastWeeks, liftSeries, liftSessions } from './strength';

type Range = '4' | '12' | 'all';
const RANGES: { value: Range; label: string }[] = [
  { value: '4', label: '4 weeks' },
  { value: '12', label: '12 weeks' },
  { value: 'all', label: 'All' },
];

export function LiftPage() {
  const { id } = useParams<{ id: string }>();
  const workout = useCurrentWorkout();
  const history = useWorkoutHistory(workout.data?.id, Boolean(workout.data));
  const [range, setRange] = useState<Range>('12');
  if (workout.isLoading || history.isLoading) {
    return (
      <SubPage title="Lift" backTo="/progress">
        <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
      </SubPage>
    );
  }
  const lift = history.data?.exerciseHistories.find((e) => e.exerciseId === id);
  if (!lift) return <Navigate to="/progress" replace />;
  const series = liftSeries(lift);

  return (
    <SubPage title={shortExerciseName(lift.name)} backTo="/progress">
      <LiftChart lift={series} points={lastWeeks(series.points, range === 'all' ? null : Number(range))} />
      <SegmentedControl label="Range" value={range} onChange={setRange} options={RANGES} />
      <ListGroup label="Best sets">
        {bestSets(lift).map((b) => (
          <ListRow key={b.reps} label={`${b.reps} ${b.reps === 1 ? 'rep' : 'reps'}`} description={b.date} value={<span className="text-base text-foreground">{b.weight}</span>} />
        ))}
      </ListGroup>
      <ListGroup label="Last sessions">
        {liftSessions(lift)
          .slice(0, 8)
          .map((s) => (
            <ListRow key={s.key} label={s.date} description={s.sets} />
          ))}
      </ListGroup>
    </SubPage>
  );
}
