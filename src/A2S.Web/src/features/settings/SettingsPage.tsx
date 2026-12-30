import { useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, FlaskConical, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Navbar } from '@/components/layout/Navbar';
import { apiClient } from '@/api';
import { HevySettings } from '@/components/hevy/HevySettings';
import { PushSettings } from './PushSettings';
import { HevySyncSettings } from './HevySyncSettings';
import { ApiTokensSettings } from './ApiTokensSettings';
import { GymSessionSettings } from './GymSessionSettings';
import { HeartRateSettings } from './HeartRateSettings';
import { RoutinePushSetting } from './RoutinePushSetting';
import toast from 'react-hot-toast';
import type { WorkoutDto, ExerciseDto } from '@/types/workout';

export function SettingsPage() {
  const [isExporting, setIsExporting] = useState(false);

  const handleExportProgram = async () => {
    if (isExporting) return;

    setIsExporting(true);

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
        toast.error('No workout to export');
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

      toast.success('Program exported successfully!');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export program');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container-page max-w-3xl space-y-8 py-6">
        <header>
          <h1 className="text-hero">You</h1>
          <p className="text-caption mt-1">Habits, connections and settings</p>
        </header>

        <ListGroup>
          <ListRow icon={<CheckCircle2 />} label="Habits" description="Add, edit or reorder the habits you tick on Today" to="/habits" />
          <ListRow icon={<BookOpen />} label="How progression works" description="Weights, cardio and mobility" to="/progression" />
          <ListRow icon={<Inbox />} label="Match Hevy workouts" description="Workouts waiting to be matched" to="/today?match=1" />
          {/* The API drops the simulate routes in Production ([NonProductionOnly]), so the link would open a page that can only fail there. */}
          {import.meta.env.DEV && <ListRow icon={<FlaskConical />} label="Simulator" description="Developer: project progression" to="/simulate" />}
        </ListGroup>

        <section className="space-y-4" aria-labelledby="you-training">
          <h2 id="you-training" className="text-section px-1">Training</h2>
          <GymSessionSettings />
          <HeartRateSettings />
          <PushSettings />
        </section>

        <section className="space-y-4" aria-labelledby="you-connections">
          <h2 id="you-connections" className="text-section px-1">Connections</h2>
          <HevySettings />
          <HevySyncSettings />
          <RoutinePushSetting />
        </section>

        <details className="group space-y-4 rounded-xl border border-border bg-card" data-testid="you-advanced">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            Advanced
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-4 px-4 pb-4">
            <ApiTokensSettings />

            <div className="rounded-xl border border-border bg-background p-4">
              <h3 className="font-semibold text-foreground">Export Program Data</h3>
              <p className="mt-1 text-sm text-muted-foreground">A JSON backup of your current programme: exercises, progression settings and history.</p>
              <Button variant="outline" className="mt-3 h-11" onClick={handleExportProgram} disabled={isExporting}>
                {isExporting ? 'Exporting...' : 'Export Current Program'}
              </Button>
            </div>
          </div>
        </details>
      </main>
    </div>
  );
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
