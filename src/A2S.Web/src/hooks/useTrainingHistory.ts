/** Gym history that carries on from plan to plan, and the muscles it worked. */

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { workoutsApi } from '@/api/workouts';
import { joinHistory } from '@/features/progress/joinHistory';
import { addDays, weekStartLocal } from '@/lib/localDate';
import { HISTORY_WEEKS } from './useHomeSessions';
import { useLocalToday } from './useLocalToday';
import { useCurrentWorkout, useWorkoutHistory, workoutKeys } from './useWorkouts';

const FIVE_MINUTES = 5 * 60 * 1000;

/** The active plan's history with every earlier plan's lifts behind it. Earlier plans that fail to load are left out. */
export function useTrainingHistory() {
  const workout = useCurrentWorkout();
  const current = useWorkoutHistory(workout.data?.id, Boolean(workout.data));
  const earlier = useQuery({ queryKey: workoutKeys.earlierHistory(), queryFn: () => workoutsApi.getEarlierHistory(), staleTime: FIVE_MINUTES });
  const lifts = useMemo(() => joinHistory(current.data, earlier.data ?? []), [current.data, earlier.data]);
  return {
    workout: workout.data ?? null,
    current: current.data ?? null,
    earlier: earlier.data ?? [],
    /** Every lift ever logged, one entry each. */
    lifts,
    isLoading: workout.isLoading || current.isLoading || earlier.isLoading,
    isError: workout.isError || current.isError,
    retry: () => void (workout.isError ? workout.refetch() : current.refetch()),
  };
}

/** Muscles per lift of the active plan, and per session over the last eight weeks. */
export function useMusclesWorked() {
  const from = addDays(weekStartLocal(useLocalToday()), -7 * (HISTORY_WEEKS - 1));
  return useQuery({ queryKey: workoutKeys.muscles(from), queryFn: () => workoutsApi.getMusclesWorked(from), staleTime: FIVE_MINUTES });
}
