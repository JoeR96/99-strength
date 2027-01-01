import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mobilityRoutinesApi } from '@/api/mobilityRoutines';
import { addDays, weekStartLocal } from '@/lib/localDate';
import { useLocalToday } from './useLocalToday';
import { mobilityKeys, useMobilityRoutines } from './useMobilityRoutines';
import { planKeys } from './usePlan';

/** Weeks of history the app shows. */
export const HISTORY_WEEKS = 8;
const BUILT_IN = 3;

/** The person's routines with the built-in home sessions in them; adds any that are missing, once. */
export function useHomeSessions() {
  const queryClient = useQueryClient();
  const query = useMobilityRoutines();
  const add = useMutation({
    mutationFn: () => mobilityRoutinesApi.addHomeSessions(),
    onSuccess: (all) => queryClient.setQueryData(mobilityKeys.all, all),
  });
  const routines = query.data ?? [];
  const missing = query.isSuccess && routines.filter((r) => r.homeSession).length < BUILT_IN;
  const asked = useRef(false);
  const { mutate } = add;
  useEffect(() => {
    if (!missing || asked.current) return;
    asked.current = true;
    mutate();
  }, [missing, mutate]);

  const retry = () => (query.isError ? void query.refetch() : mutate());
  return { routines, isLoading: query.isLoading || (missing && !add.isError), isError: query.isError || (missing && add.isError), retry };
}

/** Home sessions of the last eight weeks, this one included, oldest first. */
export function useHomeHistory() {
  const from = addDays(weekStartLocal(useLocalToday()), -7 * (HISTORY_WEEKS - 1));
  return useQuery({ queryKey: planKeys.homeHistory(from), queryFn: () => mobilityRoutinesApi.history(from), staleTime: 60 * 1000 });
}
