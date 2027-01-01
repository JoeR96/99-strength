/** Progress, Mobility: the check's results with what changed, then home sessions week by week. */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HISTORY_WEEKS, useHomeHistory } from '@/hooks/useHomeSessions';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMobilityChecks } from '@/hooks/useMobilityChecks';
import { addDays, formatShortDate } from '@/lib/localDate';
import { cn } from '@/lib/utils';
import { AreaBars } from './AreaBars';
import { homeWeeks, postureAreas, stretchAreas, type HomeWeek } from './homeSessions';
import { CHECK_EVERY_DAYS, checkIsDue, latestResults } from './mobilityChecks';

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
      <p>Couldn't load {what}.</p>
      <Button variant="outline" className="h-11" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function CheckCard() {
  const today = useLocalToday();
  const checks = useMobilityChecks();
  if (checks.isLoading) return <div className="h-40 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (!checks.data) return <LoadError what="your mobility checks" onRetry={() => void checks.refetch()} />;

  const last = checks.data.at(-1);
  const due = checkIsDue(checks.data, today);
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card" aria-labelledby="check-heading">
      <div className="px-4 pb-3 pt-4">
        <h2 id="check-heading" className="text-lg font-semibold">
          Mobility check
        </h2>
        <p className="text-sm text-muted-foreground">
          {last ? `${formatShortDate(last.date)}. ${due ? 'The next one is due.' : `Next on ${formatShortDate(addDays(last.date, CHECK_EVERY_DAYS))}.`}` : 'Five measurements at home, about 6 minutes, every 4 weeks. The first one is your starting point.'}
        </p>
      </div>
      <ul className="divide-y divide-border border-t border-border empty:hidden">
        {latestResults(checks.data).map((r) => (
          <li key={r.test.key} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className="block">{r.test.name}</span>
              {r.change && <span className={cn('block text-sm', r.improved ? 'text-success' : 'text-muted-foreground')}>{r.change}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{r.now}</span>
          </li>
        ))}
      </ul>
      <div className="p-3">
        <Button asChild variant={due ? 'default' : 'outline'} className="w-full">
          <Link to="/mobility-check">{last ? 'Do the check again' : 'Do the first check'}</Link>
        </Button>
      </div>
    </section>
  );
}

function weekName(index: number, week: HomeWeek): string {
  if (index === HISTORY_WEEKS - 1) return 'This week';
  if (index === HISTORY_WEEKS - 2) return 'Last week';
  return `Week of ${formatShortDate(week.start)}`;
}

function WeeksCard() {
  const today = useLocalToday();
  const history = useHomeHistory();
  const [picked, setPicked] = useState(HISTORY_WEEKS - 1);
  if (history.isLoading) return <div className="h-80 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (!history.data) return <LoadError what="your home sessions" onRetry={() => void history.refetch()} />;

  if (history.data.length === 0) {
    return (
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="text-lg font-semibold">Home sessions, week by week</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your first session starts this chart.</p>
        <Button asChild variant="outline" className="mt-3 w-full">
          <Link to="/home-session">Pick a session</Link>
        </Button>
      </section>
    );
  }

  const weeks = homeWeeks(history.data, today, HISTORY_WEEKS);
  const week = weeks[picked];
  const top = Math.max(20, ...weeks.map((w) => w.minutes));
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4" aria-labelledby="weeks-heading">
      <h2 id="weeks-heading" className="text-lg font-semibold">
        Home sessions, week by week
      </h2>
      <div className="-mx-4 grid grid-cols-8">
        {weeks.map((w, i) => (
          <button
            key={w.start}
            type="button"
            aria-pressed={i === picked}
            onClick={() => setPicked(i)}
            className={cn('flex h-32 flex-col items-center justify-end gap-1 rounded-md text-xs tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', i === picked ? 'text-foreground' : 'text-muted-foreground')}
          >
            <span>
              {w.minutes}
              <span className="sr-only"> minutes, week of </span>
            </span>
            <span className={cn('w-7 rounded', i === picked ? 'bg-primary' : 'bg-foreground/25')} style={{ height: `${Math.max(2, (w.minutes / top) * 72)}px` }} />
            <span>
              {formatShortDate(w.start).split(' ')[0]}
              <span className="sr-only"> {formatShortDate(w.start).split(' ')[1]}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" className="size-11" disabled={picked === 0} onClick={() => setPicked(picked - 1)} aria-label="Week before">
          <ChevronLeft aria-hidden="true" />
        </Button>
        <p className="text-center" aria-live="polite">
          <span className="block font-semibold">{weekName(picked, week)}</span>
          <span className="block text-sm text-muted-foreground">
            {week.minutes} min, {week.sessions} {week.sessions === 1 ? 'session' : 'sessions'}
          </span>
        </p>
        <Button type="button" variant="ghost" size="icon" className="size-11" disabled={picked === HISTORY_WEEKS - 1} onClick={() => setPicked(picked + 1)} aria-label="Week after">
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <h3 className="text-base font-semibold">Stretching, a side</h3>
      <AreaBars areas={stretchAreas} before={week.stretch} unit="min" showEmpty />
      <h3 className="text-base font-semibold">Posture work</h3>
      <AreaBars areas={postureAreas} before={week.posture} unit="sets" showEmpty />
    </section>
  );
}

export function MobilityView() {
  return (
    <>
      <CheckCard />
      <WeeksCard />
    </>
  );
}
