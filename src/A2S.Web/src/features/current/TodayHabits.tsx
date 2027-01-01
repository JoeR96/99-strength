/** Today's habits: one line each with one control, and how many are done. */

import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup } from '@/components/ui/list-group';
import type { LocalDate } from '@/lib/localDate';
import { useHabitsToday, useIncrementHabit, useSetHabitValue } from '@/hooks/useHabits';
import { CounterRow, TickRow } from '@/features/today/HabitRow';

export function TodayHabits({ date }: { date: LocalDate }) {
  const habitsQuery = useHabitsToday(date);
  const increment = useIncrementHabit();
  const setValue = useSetHabitValue();
  const habits = habitsQuery.data;

  if (habitsQuery.isLoading) return <div className="h-48 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (!habits) {
    return (
      <div className="rounded-xl border border-destructive/50 bg-card p-4" role="alert">
        <p className="text-sm text-foreground">Couldn't load habits.</p>
        <Button variant="outline" className="mt-3 h-11" onClick={() => void habitsQuery.refetch()}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }
  if (habits.habits.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        No habits yet. Add water, walks and the rest in{' '}
        <Link to="/habits" className="font-medium text-primary underline underline-offset-4">
          You → Habits
        </Link>
        .
      </p>
    );
  }

  return (
    <ListGroup
      label="Habits"
      action={
        <span className="text-sm text-muted-foreground" data-testid="habits-done">
          {habits.habits.filter((h) => h.metTarget).length} of {habits.habits.length} done
        </span>
      }
    >
      {habits.habits.map((habit) =>
        habit.type === 'Checkbox' ? (
          <TickRow key={habit.id} habit={habit} onToggle={(id, done) => setValue.set(id, done ? 1 : 0, date)} />
        ) : (
          <CounterRow key={habit.id} habit={habit} onTap={increment.tap} onSet={(id, value) => setValue.set(id, value, date)} />
        )
      )}
    </ListGroup>
  );
}
