/** What gym work trains, by muscle (`GET /workouts/muscles`). Muscles use the exercise library's names ("upper_back"). */

export interface LiftMusclesDto {
  exerciseId: string;
  name: string;
  day: number;
  /** Working sets planned in the program's current week. */
  sets: number;
  main: string;
  helps: string[];
}

export interface SessionMusclesDto {
  completedAt: string;
  /** Sets done per muscle; a helping muscle counts half. */
  sets: Record<string, number>;
}

export interface MusclesWorkedDto {
  lifts: LiftMusclesDto[];
  /** Oldest first, every plan included. */
  sessions: SessionMusclesDto[];
}
