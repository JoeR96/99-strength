import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mobilityChecksApi } from '@/api/mobilityChecks';
import type { LocalDate } from '@/lib/localDate';
import type { MobilityCheckDto, MobilityMeasurements } from '@/types/mobilityCheck';

const KEY = ['mobility-checks'] as const;

/** Every mobility check, oldest first. */
export function useMobilityChecks() {
  return useQuery({ queryKey: KEY, queryFn: () => mobilityChecksApi.list(), staleTime: 5 * 60 * 1000 });
}

export function useSaveMobilityCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, results }: { date: LocalDate; results: MobilityMeasurements }) => mobilityChecksApi.save(date, results),
    onSuccess: (saved) =>
      queryClient.setQueryData<MobilityCheckDto[]>(KEY, (old) => [...(old ?? []).filter((c) => c.date !== saved.date), saved].sort((a, b) => a.date.localeCompare(b.date))),
  });
}
