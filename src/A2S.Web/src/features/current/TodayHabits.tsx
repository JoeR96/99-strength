/** Today's habits: one line each with one control, and how many are done. */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup } from '@/components/ui/list-group';
import type { LocalDate } from '@/lib/localDate';
import { useHabitsToday, useIncrementHabit, useSetHabitValue } from '@/hooks/useHabits';
import { useRecordWeight, useWeightTrend } from '@/hooks/useBodyWeight';
import type { HabitTodayDto } from '@/types/habits';
import { CounterRow, TickRow, WeighInRow } from '@/features/today/HabitRow';
import { WeighInSheet } from '@/features/today/WeighInSheet';

function isWeighInHabit(habit: HabitTodayDto): boolean {
  return habit.type === 'Numeric' && (habit.unit ?? '').toLowerCase() === 'kg';
}

export function TodayHabits({ date }: { date: LocalDate }) {
  const habitsQuery = useHabitsToday(date);
  const trendQuery = useWeightTrend(date, date);
  const increment = useIncrementHabit();
  const setValue = useSetHabitValue();
  const recordWeight = useRecordWeight();
  const [weighing, setWeighing] = useState(false);
  const habits = habitsQuery.data;

  const weighInHabit = habits?.habits.find(isWeighInHabit) ?? null;
  const todayPoint = trendQuery.data?.points.find((p) => p.date === date);
  const weighInKg = todayPoint?.kg ?? (weighInHabit && weighInHabit.value > 0 ? weighInHabit.value : null);

  const saveWeight = (kg: number) => {
    recordWeight.mutate(
      { date, kg },
      {
        onSuccess: () => {
          if (weighInHabit) setValue.set(weighInHabit.id, kg, date);
          setWeighing(false);
          toast.success(`Logged ${kg.toFixed(1)} kg`);
        },
        onError: () => toast.error("Couldn't save your weigh-in. Try again."),
      }
    );
  };

  const isDone = (h: HabitTodayDto) => (h === weighInHabit ? weighInKg !== null : h.metTarget);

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
    <>
      <ListGroup
        label="Habits"
        action={
          <span className="text-sm text-muted-foreground" data-testid="habits-done">
            {habits.habits.filter(isDone).length} of {habits.habits.length} done
          </span>
        }
      >
        {habits.habits.map((habit) =>
          habit === weighInHabit ? (
            <WeighInRow key={habit.id} habit={habit} valueKg={weighInKg} onOpen={() => setWeighing(true)} />
          ) : habit.type === 'Checkbox' ? (
            <TickRow key={habit.id} habit={habit} onToggle={(id, done) => setValue.set(id, done ? 1 : 0, date)} />
          ) : (
            <CounterRow key={habit.id} habit={habit} onTap={increment.tap} onSet={(id, value) => setValue.set(id, value, date)} />
          )
        )}
      </ListGroup>
      {weighing && <WeighInSheet valueKg={weighInKg} onSave={saveWeight} onClose={() => setWeighing(false)} saving={recordWeight.isPending} />}
    </>
  );
}
