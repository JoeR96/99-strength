/** Every finished session (`/history`), newest first, under its program week. ⋯ exports the sets. */

import { useMemo, useState } from 'react';
import { Download, Ellipsis, RefreshCw } from 'lucide-react';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useCurrentCycle, useCurrentWorkout, useWorkoutHistory } from '@/hooks/useWorkouts';
import { sessionLabel } from '@/features/train/week';
import type { WorkoutHistoryResponse } from '@/types/workoutDtos';
import { SessionRow } from './SessionRow';
import { byWeek, historyCsv, pastSessions } from './sessions';

function download(history: WorkoutHistoryResponse) {
  const url = URL.createObjectURL(new Blob([historyCsv(history)], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `workout-history-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function HistoryPage() {
  const workout = useCurrentWorkout();
  const history = useWorkoutHistory(workout.data?.id, Boolean(workout.data));
  const cycle = useCurrentCycle();
  const [menu, setMenu] = useState(false);
  const weeks = useMemo(() => byWeek(pastSessions(history.data)), [history.data]);
  const failed = workout.isError || history.isError;

  return (
    <SubPage
      title="History"
      backTo="/progress"
      action={
        weeks.length > 0 && (
          <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={() => setMenu(true)} aria-label="More">
            <Ellipsis className="size-5" aria-hidden="true" />
          </Button>
        )
      }
    >
      {(workout.isLoading || history.isLoading) && <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {failed && (
        <div role="alert" className="space-y-3 rounded-xl border border-destructive/50 bg-card p-4">
          <p>Couldn't load your history.</p>
          <Button variant="outline" onClick={() => void (workout.isError ? workout.refetch() : history.refetch())}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}
      {!failed && !workout.isLoading && !history.isLoading && weeks.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">Finish a workout and it shows up here.</p>
      )}
      {weeks.map((w) => (
        <ListGroup key={`${w.week}-${w.sessions[0].key}`} label={`Week ${w.week}${w.isDeload ? ' · Deload' : ''}`}>
          {w.sessions.map((s) => (
            <SessionRow key={s.key} session={s} label={sessionLabel(cycle.data, s.day)} />
          ))}
        </ListGroup>
      ))}
      {menu && history.data && (
        <Sheet title="History" onClose={() => setMenu(false)}>
          <ListGroup>
            <ListRow
              icon={<Download />}
              label="Export as CSV"
              description="Every set you have logged in this program"
              onClick={() => {
                download(history.data!);
                setMenu(false);
              }}
            />
          </ListGroup>
        </Sheet>
      )}
    </SubPage>
  );
}
