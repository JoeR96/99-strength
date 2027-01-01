/** A program week as one row per session: done, next (with Start) or still to do. Arrows move between weeks. */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import type { CycleDto } from '@/api/workouts';
import { Button } from '@/components/ui/button';
import { WorkedMap } from '@/features/home/BodyMap';
import { useMusclesWorked } from '@/hooks/useTrainingHistory';
import { cn } from '@/lib/utils';
import type { WorkoutDto } from '@/types/workoutDtos';
import { dayWorks } from './muscleSets';
import { isDeloadWeek, weekSessions } from './week';

export function WeekSessions({ workout, cycle }: { workout: WorkoutDto; cycle: CycleDto | null | undefined }) {
  const [picked, setPicked] = useState<number | null>(null);
  const week = picked ?? workout.currentWeek;
  const rows = weekSessions(workout, cycle, week);
  const muscles = useMusclesWorked();
  const step = (by: number) => setPicked(week + by);

  return (
    <section aria-labelledby="week-heading" className="space-y-1">
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={() => step(-1)} disabled={week <= 1} aria-label="Previous week">
          <ChevronLeft aria-hidden="true" />
        </Button>
        <h2 id="week-heading" className="text-base font-semibold" aria-live="polite">
          Week {week}
          {week === workout.currentWeek && ' · this week'}
          {isDeloadWeek(week) && ' · deload'}
        </h2>
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={() => step(1)} disabled={week >= workout.totalWeeks} aria-label="Next week">
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card" data-testid="week-sessions">
        {rows.map((s) => {
          const worked = dayWorks(muscles.data, s.day);
          return (
            <li key={s.day} className={cn('flex items-center', s.status === 'next' && 'bg-primary/10')}>
              <Link
                to={`/train/session/${s.day}?week=${week}`}
                className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-full',
                    s.status === 'done' ? 'bg-success text-success-foreground' : s.status === 'next' ? 'border-2 border-primary' : 'border-2 border-foreground/25'
                  )}
                >
                  {s.status === 'done' && <Check className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{s.label}</span>
                  {s.summary && <span className="block text-sm text-muted-foreground">{s.summary}</span>}
                </span>
                {worked && <WorkedMap worked={worked} decorative className="w-12 shrink-0" />}
                {s.status === 'done' && <span className="shrink-0 text-sm text-success">Done</span>}
                {s.status === 'todo' && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
              </Link>
              {s.status === 'next' && (
                <Button asChild size="sm" className="mr-4 shrink-0 rounded-full">
                  <Link to={`/gym/${s.day}`}>
                    Start <span className="sr-only">{s.label}</span>
                  </Link>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
