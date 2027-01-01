import apiClient from './apiClient';
import type { LocalDate } from '@/lib/localDate';
import type { MobilityCheckDto, MobilityMeasurements } from '@/types/mobilityCheck';

/** `/api/v1/mobility-checks`: five home measurements every four weeks. */
export const mobilityChecksApi = {
  /** Every check, oldest first. */
  list: async (): Promise<MobilityCheckDto[]> => (await apiClient.get<MobilityCheckDto[]>('/mobility-checks')).data,

  /** Saves a day's check; the same day again replaces it. */
  save: async (date: LocalDate, results: MobilityMeasurements): Promise<MobilityCheckDto> =>
    (await apiClient.put<MobilityCheckDto>(`/mobility-checks/${date}`, results)).data,
};
