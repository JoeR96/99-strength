/** Progress, Strength: every lift with its trend, this week's hard sets, and the last sessions. */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useDayBudget } from '@/hooks/useDayBudget';
import { useTrainingHistory } from '@/hooks/useTrainingHistory';
import { useCurrentCycle } from '@/hooks/useWorkouts';
import { SessionRow } from '@/features/history/SessionRow';
import { pastSessions } from '@/features/history/sessions';
import { sessionLabel } from '@/features/train/week';
import { formatWeight, shortExerciseName } from '@/lib/exerciseNames';
import { cn } from '@/lib/utils';
import { Sparkline } from './Sparkline';
import { VolumeThisWeek } from './VolumeThisWeek';
import { headline, lastWeeks, strengthLifts, type LiftSeries } from './strength';
import { volumeSummary } from './volume';

const WEEKS = 12;

function LiftRow({ lift }: { lift: LiftSeries }) {
  const points = lastWeeks(lift.points, WEEKS).filter((p) => !p.isDeloadWeek);
  const head = headline(points.length > 0 ? points : lift.points)!;
  const weeks = points.length > 1 ? points[points.length - 1].week - points[0].week : 0;
  return (
    <li>
      <Link
        to={`/progress/lift/${lift.exerciseId}`}
        className="flex min-h-16 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate">{shortExerciseName(lift.name)}</span>
          <span className="block text-sm text-muted-foreground">
            {weeks === 0 ? (
              'First week logged'
            ) : head.change === 0 ? (
              `Level over ${weeks} weeks`
            ) : (
              <>
                <span className={cn(head.change > 0 ? 'text-success' : 'text-warning')}>
                  {head.change > 0 ? '+' : '−'}
                  {formatWeight(Math.abs(head.change), lift.unit)}
                </span>{' '}
                in {weeks} {weeks === 1 ? 'week' : 'weeks'}
              </>
            )}
          </span>
        </span>
        <Sparkline values={points.map((p) => p.e1rm)} className="shrink-0" />
        <span className="w-[4.5rem] shrink-0 text-right font-semibold tabular-nums">{formatWeight(head.latest, lift.unit)}</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}

export function StrengthView() {
  const history = useTrainingHistory();
  const { workout, current } = history;
  const cycle = useCurrentCycle();
  const budget = useDayBudget(workout?.id, workout?.currentDay ?? 1, workout?.currentWeek);
  const [open, setOpen] = useState<'volume' | 'earlier' | null>(null);
  const all = useMemo(() => strengthLifts(history.lifts), [history.lifts]);
  const inPlan = new Set(current?.exerciseHistories.map((e) => e.exerciseId));
  const lifts = all.filter((l) => inPlan.has(l.exerciseId));
  const earlierLifts = all.filter((l) => !inPlan.has(l.exerciseId));
  const recent = useMemo(() => pastSessions(current).slice(0, 3), [current]);
  const summary = volumeSummary(budget.data);

  if (history.isLoading) return <div className="h-72 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (history.isError) {
    return (
      <div role="alert" className="space-y-3 rounded-xl border border-destructive/50 bg-card p-4">
        <p>Couldn't load your lifts.</p>
        <Button variant="outline" onClick={history.retry}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  return (
    <>
      {lifts.length === 0 && earlierLifts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground" data-testid="strength-empty">
          Finish a workout and your lifts show up here.
        </p>
      ) : lifts.length > 0 && (
        <ListGroup label="Estimated 1RM">
          {lifts.map((lift) => (
            <LiftRow key={lift.exerciseId} lift={lift} />
          ))}
        </ListGroup>
      )}
      {earlierLifts.length > 0 && (
        <ListGroup>
          <ListRow label="Lifts from earlier plans" value={String(earlierLifts.length)} onClick={() => setOpen('earlier')} />
        </ListGroup>
      )}
      {summary && (
        <ListGroup>
          <ListRow
            label="Hard sets this week"
            description={<span className={cn(summary.over && 'text-warning')}>{summary.text}</span>}
            onClick={() => setOpen('volume')}
          />
        </ListGroup>
      )}
      {recent.length > 0 && (
        <ListGroup
          label="Recent sessions"
          action={
            <Link to="/history" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">
              See all
            </Link>
          }
        >
          {recent.map((s) => (
            <SessionRow key={s.key} session={s} label={sessionLabel(cycle.data, s.day)} />
          ))}
        </ListGroup>
      )}
      {open === 'volume' && budget.data && (
        <Sheet title="Hard sets this week" description="Against your weekly cap for each muscle" onClose={() => setOpen(null)}>
          <VolumeThisWeek budget={budget.data} />
        </Sheet>
      )}
      {open === 'earlier' && (
        <Sheet title="Lifts from earlier plans" onClose={() => setOpen(null)}>
          <ListGroup>
            {earlierLifts.map((lift) => (
              <LiftRow key={lift.exerciseId} lift={lift} />
            ))}
          </ListGroup>
        </Sheet>
      )}
    </>
  );
}
