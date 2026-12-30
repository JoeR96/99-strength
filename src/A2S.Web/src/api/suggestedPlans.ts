/** Shapes shared by every ready-made plan; `planTemplates.ts` is the client. */

export type SessionKind = 'Rest' | 'Lift' | 'Cardio' | 'Mobility';

export interface SuggestedPlanInput {
  /** e.g. 'benchTm', 'squatTm', 'frontSquatTm', 'startWeightKg'. */
  key: string;
  label: string;
  unit: string;
  default: number | null;
  minimum: number;
  maximum: number;
  /** May be left empty: a training max left empty stays pending until its first session. */
  optional?: boolean;
}

export interface SuggestedSessionPreview {
  /** 0 = Sunday … 6 = Saturday, as .NET's DayOfWeek serialises. */
  day: number;
  kind: SessionKind;
  label: string;
}

export interface SuggestedDayPreview {
  label: string;
  exercises: string[];
  estimatedMinutes: number;
  overBudget: boolean;
}

export interface SuggestedPlanPreview {
  key: string;
  name: string;
  description: string;
  /** yyyy-MM-dd, always a Monday. */
  startDate: string;
  inputs: SuggestedPlanInput[];
  schedule: SuggestedSessionPreview[];
  liftingDays: SuggestedDayPreview[];
  habits: string[];
  checkpoints: { date: string; targetKg: number; note: string | null }[];
  alreadyStarted: boolean;
}

export interface ScheduleWarning {
  code: string;
  message: string;
}

export interface StartSuggestedPlanResult {
  planId: string;
  workoutId: string | null;
  /** yyyy-MM-dd */
  startDate: string;
  /** True when an earlier start was returned instead of creating a second plan. */
  alreadyStarted: boolean;
  warnings: ScheduleWarning[];
}
