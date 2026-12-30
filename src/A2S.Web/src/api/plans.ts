import apiClient from './apiClient';
import { idempotent } from './idempotency';
import type { LocalDate } from '@/lib/localDate';
import type {
  AllowanceKind,
  AllowanceUseDto,
  PhaseHeadsUpDto,
  CompleteSessionRequest,
  HighIntensityTargetDto,
  PlanDayDto,
  UpcomingDayDto,
  SetHighIntensityTargetRequest,
  SessionCompletionDto,
  TodayDto,
  ScheduledSessionDto,
  TrainingPlanDto,
  UseAllowanceRequest,
  WeeklyGoalsDto,
} from '@/types/plan';

export function isNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    (error as { response?: { status?: number } }).response?.status === 404
  );
}

/** `/api/v1/plans`: the Whole Plan beside the A2S2 workout. */
export const plansApi = {
  /** Replaces the weekly schedule (Your week, warm-ups and finishers); soft warnings come back with it. */
  updateSchedule: async (planId: string, schedule: ScheduledSessionDto[]): Promise<{ plan: TrainingPlanDto; warnings?: { code: string; message: string }[] }> => {
    const response = await apiClient.put<{ plan: TrainingPlanDto; warnings?: { code: string; message: string }[] }>(`/plans/${planId}/schedule`, { schedule });
    return response.data;
  },

  /** The active plan, or `null` when the user has not started one. */
  getActive: async (): Promise<TrainingPlanDto | null> => {
    try {
      const response = await apiClient.get<TrainingPlanDto>('/plans/active');
      return response.data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },

  /** The given date's sessions, phase and week; `null` when there is no active plan. */
  getToday: async (date?: LocalDate): Promise<TodayDto | null> => {
    try {
      const response = await apiClient.get<TodayDto>('/plans/today', { params: date ? { date } : undefined });
      return response.data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },

  /** The next `days` days from `from` (today by default); `null` when there is no active plan. */
  /** The heads-up for a phase starting within a week (or today); null outside every window. */
  getPhaseHeadsUp: async (date?: LocalDate): Promise<PhaseHeadsUpDto | null> =>
    (await apiClient.get<{ headsUp: PhaseHeadsUpDto | null }>('/plans/phase-heads-up', { params: date ? { date } : {} })).data.headsUp,

  getUpcoming: async (from?: LocalDate, days = 14): Promise<UpcomingDayDto[] | null> => {
    try {
      const response = await apiClient.get<UpcomingDayDto[]>('/plans/upcoming', { params: from ? { from, days } : { days } });
      return response.data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },

  getCalendar: async (year: number, month: number): Promise<PlanDayDto[]> => {
    const response = await apiClient.get<PlanDayDto[]>('/plans/calendar', { params: { year, month } });
    return response.data;
  },

  getWeeklyGoals: async (date?: LocalDate): Promise<WeeklyGoalsDto> => {
    const response = await apiClient.get<WeeklyGoalsDto>('/plans/weekly-goals', {
      params: date ? { date } : undefined,
    });
    return response.data;
  },

  completeSession: async (planId: string, request: CompleteSessionRequest, idempotencyKey?: string): Promise<SessionCompletionDto> => {
    const response = await apiClient.post<SessionCompletionDto>(`/plans/${planId}/completions`, request, idempotent(idempotencyKey));
    return response.data;
  },

  undoCompletion: async (planId: string, completionId: string): Promise<void> => {
    await apiClient.delete(`/plans/${planId}/completions/${completionId}`);
  },

  useAllowance: async (planId: string, request: UseAllowanceRequest): Promise<AllowanceUseDto> => {
    const response = await apiClient.post<AllowanceUseDto>(`/plans/${planId}/allowances`, request);
    return response.data;
  },

  removeAllowanceUse: async (planId: string, date: LocalDate, kind: AllowanceKind): Promise<void> => {
    await apiClient.delete(`/plans/${planId}/allowances`, { params: { date, kind } });
  },

  setHighIntensityTarget: async (planId: string, request: SetHighIntensityTargetRequest): Promise<HighIntensityTargetDto> => {
    const response = await apiClient.put<HighIntensityTargetDto>(`/plans/${planId}/high-intensity-target`, request);
    return response.data;
  },

  /** Renames the plan (trimmed, 1–200 characters); 404 when it is not the caller's. */
  rename: async (planId: string, name: string): Promise<TrainingPlanDto> => {
    const response = await apiClient.put<TrainingPlanDto>(`/plans/${planId}/name`, { name });
    return response.data;
  },
};
