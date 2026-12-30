/** Today's weigh-in from any page: the weight itself, and the weigh-in habit when there is one. */

import toast from 'react-hot-toast';
import { useRecordWeight, useWeightTrend } from '@/hooks/useBodyWeight';
import { useHabitsToday, useSetHabitValue } from '@/hooks/useHabits';
import type { LocalDate } from '@/lib/localDate';
import type { HabitTodayDto } from '@/types/habits';

function isWeighInHabit(habit: HabitTodayDto): boolean {
  return habit.type === 'Numeric' && (habit.unit ?? '').toLowerCase() === 'kg';
}

export function useWeighIn(date: LocalDate) {
  const habit = useHabitsToday(date).data?.habits.find(isWeighInHabit) ?? null;
  const point = useWeightTrend(date, date).data?.points.find((p) => p.date === date);
  const setValue = useSetHabitValue();
  const record = useRecordWeight();

  const save = (kg: number, onSaved: () => void) =>
    record.mutate(
      { date, kg },
      {
        onSuccess: () => {
          if (habit) setValue.set(habit.id, kg, date);
          onSaved();
          toast.success(`Logged ${kg.toFixed(1)} kg`);
        },
        onError: () => toast.error("Couldn't save your weigh-in. Try again."),
      }
    );

  return { habit, kg: point?.kg ?? (habit && habit.value > 0 ? habit.value : null), save, saving: record.isPending };
}
