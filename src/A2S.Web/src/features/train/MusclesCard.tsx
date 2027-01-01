/** Train, sets by muscle: this week as the plan has it, and the arrows step back through the weeks as trained. */

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { AreaBars } from '@/features/home/AreaBars';
import { BodyMap, MAP_COLOURS } from '@/features/home/BodyMap';
import { capitalise, listing, muscleName } from '@/features/home/muscles';
import { HISTORY_WEEKS } from '@/hooks/useHomeSessions';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMusclesWorked } from '@/hooks/useTrainingHistory';
import { formatShortDate } from '@/lib/localDate';
import { MUSCLES, muscleWeeks, plannedSets, ranked, shades } from './muscleSets';

const SHADES = ['Under 5', '5 to 9', '10 or more'];
const LAST = HISTORY_WEEKS - 1;

export function MusclesCard() {
  const today = useLocalToday();
  const { data, isLoading, isError, refetch } = useMusclesWorked();
  const [picked, setPicked] = useState(LAST);
  const [all, setAll] = useState(false);

  if (isLoading) return <div className="h-80 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (isError || !data) {
    return (
      <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
        <p>Couldn't load your muscle map.</p>
        <Button variant="outline" className="h-11" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (data.lifts.length === 0) return null;

  const weeks = muscleWeeks(data, today, HISTORY_WEEKS);
  const week = weeks[picked];
  const planned = picked === LAST;
  const sets = planned ? plannedSets(data.lifts) : week.sets;
  const order = ranked(sets);
  const say = (rows: typeof order) => listing(rows.map(([m, n]) => `${muscleName(m)} ${Math.round(n)}`));
  const done = `${week.sessions} ${week.sessions === 1 ? 'session' : 'sessions'} done`;

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4" aria-labelledby="muscles-heading">
      <h2 id="muscles-heading" className="text-lg font-semibold">
        Sets by muscle
      </h2>
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full" disabled={picked === 0} onClick={() => setPicked(picked - 1)} aria-label="Week before">
          <ChevronLeft aria-hidden="true" />
        </Button>
        <p className="text-center" aria-live="polite">
          <span className="block font-semibold">{planned ? 'This week, as planned' : picked === LAST - 1 ? 'Last week' : `Week of ${formatShortDate(week.start)}`}</span>
          <span className="block text-sm text-muted-foreground">{done}</span>
        </p>
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full" disabled={planned} onClick={() => setPicked(picked + 1)} aria-label="Week after">
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <BodyMap levels={shades(sets)} className="mx-auto w-full max-w-72" />
      <ul className="flex justify-center gap-4 text-sm text-muted-foreground" aria-label="Sets a week">
        {SHADES.map((name, i) => (
          <li key={name} className="flex items-center gap-1.5">
            <span className="size-3 rounded-full" style={{ background: MAP_COLOURS[i] }} aria-hidden="true" />
            {name}
          </li>
        ))}
      </ul>
      {order.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">No sets logged that week.</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          <span className="text-foreground">Most:</span> {say(order.slice(0, 3))}.{' '}
          {order.length > 5 && (
            <>
              <span className="text-foreground">Least:</span> {say(order.slice(-2).reverse())}.
            </>
          )}
        </p>
      )}
      <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setAll(true)}>
        See every muscle
      </Button>
      {all && (
        <Sheet title="Sets by muscle" description="A set counts once for the main muscle and half for each one that helps." onClose={() => setAll(false)}>
          <AreaBars
            areas={[...order.map(([m]) => m), ...MUSCLES.filter((m) => !sets[m])].map((m) => capitalise(muscleName(m)))}
            before={Object.fromEntries(order.map(([m, n]) => [capitalise(muscleName(m)), n]))}
            unit="sets"
            showEmpty
          />
        </Sheet>
      )}
    </section>
  );
}
