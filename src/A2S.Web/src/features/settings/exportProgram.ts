import toast from 'react-hot-toast';
import { apiClient } from '@/api';
import type { ExerciseDto, WorkoutDto } from '@/types/workout';

/** Downloads the current programme (or the most recent one) as a JSON backup. */
export async function exportProgram(): Promise<void> {
  try {
    // Try to get current active workout first
    let workout: WorkoutDto | null = null;
    try {
      const response = await apiClient.get<WorkoutDto>('/workouts/current');
      workout = response.data;
    } catch {
      // No active workout, try to get the most recent one
      const allResponse = await apiClient.get<WorkoutDto[]>('/workouts');
      if (allResponse.data && allResponse.data.length > 0) {
        // The /workouts endpoint returns summaries, use the first (most recent)
        workout = allResponse.data[0];
      }
    }

    if (!workout) {
      toast.error('Nothing to export yet');
      return;
    }

    // Build comprehensive export data
    const exportData = buildExportData(workout);

    // Create and download JSON file
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `99-strength-export-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('Data exported');
  } catch (error) {
    console.error('Export error:', error);
    toast.error("Couldn't export your data. Try again.");
  }
}

function buildExportData(workout: WorkoutDto) {
  return {
    exportVersion: '1.0',
    exportedAt: new Date().toISOString(),
    program: {
      id: workout.id,
      name: workout.name,
      variant: workout.variant,
      totalWeeks: workout.totalWeeks,
      currentWeek: workout.currentWeek,
      currentBlock: workout.currentBlock,
      currentDay: workout.currentDay,
      daysPerWeek: workout.daysPerWeek,
      status: workout.status,
      createdAt: workout.createdAt,
      startedAt: workout.startedAt,
      completedAt: workout.completedAt,
      completedDaysInCurrentWeek: workout.completedDaysInCurrentWeek,
      isWeekComplete: workout.isWeekComplete,
    },
    exercises: workout.exercises.map(exercise => ({
      id: exercise.id,
      name: exercise.name,
      category: exercise.category,
      equipment: exercise.equipment,
      assignedDay: exercise.assignedDay,
      orderInDay: exercise.orderInDay,
      hevyExerciseTemplateId: exercise.hevyExerciseTemplateId,
      progression: exercise.progression,
    })),
    exercisesByDay: groupExercisesByDay(workout.exercises),
  };
}

function groupExercisesByDay(exercises: ExerciseDto[]) {
  const grouped: Record<number, ExerciseDto[]> = {};
  for (const exercise of exercises) {
    const day = exercise.assignedDay;
    if (!grouped[day]) grouped[day] = [];
    grouped[day].push(exercise);
  }
  // Sort exercises within each day by order
  for (const day of Object.keys(grouped)) {
    grouped[Number(day)].sort((a, b) => a.orderInDay - b.orderInDay);
  }
  return grouped;
}
