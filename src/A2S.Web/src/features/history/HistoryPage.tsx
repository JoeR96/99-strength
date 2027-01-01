/** Every finished session (`/history`), newest first, under its program week, then the earlier plans. ⋯ exports the sets. */

import { Fragment, useMemo, useState } from 'react';
import { Download, Ellipsis, RefreshCw } from 'lucide-react';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useTrainingHistory } from '@/hooks/useTrainingHistory';
import { useCurrentCycle } from '@/hooks/useWorkouts';
import { sessionLabel } from '@/features/train/week';
import type { WorkoutHistoryResponse } from '@/types/workoutDtos';
import { SessionRow } from './SessionRow';
import { byWeek, historyCsv, pastSessions } from './sessions';

function download(plans: WorkoutHistoryResponse[]) {
  const url = URL.createObjectURL(new Blob([historyCsv(plans)], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `workout-history-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function HistoryPage() {
  const { current, earlier, isLoading, isError, retry } = useTrainingHistory();
  const cycle = useCurrentCycle();
  const [menu, setMenu] = useState(false);
  const plans = useMemo(
    () => [current, ...earlier].flatMap((plan) => (plan && plan.completedActivities.length > 0 ? [{ plan, weeks: byWeek(pastSessions(plan)) }] : [])),
    [current, earlier]
  );

  return (
    <SubPage
      title="History"
      backTo="/progress"
      action={
        plans.length > 0 && (
          <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={() => setMenu(true)} aria-label="More">
            <Ellipsis className="size-5" aria-hidden="true" />
          </Button>
        )
      }
    >
      {isLoading && <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {isError && (
        <div role="alert" className="space-y-3 rounded-xl border border-destructive/50 bg-card p-4">
          <p>Couldn't load your history.</p>
          <Button variant="outline" onClick={retry}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}
      {!isError && !isLoading && plans.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">Finish a workout and it shows up here.</p>
      )}
      {!isLoading &&
        plans.map(({ plan, weeks }) => (
          <Fragment key={plan.workoutId}>
            {plan !== current && (
              <h2 className="px-1 pt-4 text-lg font-semibold">
                {plan.workoutName}
                <span className="block text-sm font-normal text-muted-foreground">Earlier plan</span>
              </h2>
            )}
            {weeks.map((w) => (
              <ListGroup key={`${w.week}-${w.sessions[0].key}`} label={`Week ${w.week}${w.isDeload ? ' · Deload' : ''}`}>
                {w.sessions.map((s) => (
                  <SessionRow key={s.key} session={s} label={sessionLabel(plan === current ? cycle.data : null, s.day)} />
                ))}
              </ListGroup>
            ))}
          </Fragment>
        ))}
      {menu && (
        <Sheet title="History" onClose={() => setMenu(false)}>
          <ListGroup>
            <ListRow
              icon={<Download />}
              label="Export as CSV"
              description="Every set you have logged, in every plan"
              onClick={() => {
                download(plans.map((p) => p.plan));
                setMenu(false);
              }}
            />
          </ListGroup>
        </Sheet>
      )}
    </SubPage>
  );
}
