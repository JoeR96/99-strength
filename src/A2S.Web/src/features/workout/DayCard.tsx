import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { WeightUnit, type ExerciseDto, type LinearProgressionDto, type RepsPerSetProgressionDto, type MinimalSetsProgressionDto, type CardioStageProgressionDto } from "@/types/workout";
import { CardioStageSummary } from "./CardioStageSummary";
import { getWeekParameters, getTemplateWeek, roundToGymIncrement } from "@/utils/weekParameters";

export interface DayCardProps {
  weekNumber: number;
  dayNumber: number;
  exercises: ExerciseDto[];
  isCompleted: boolean;
  isCurrent: boolean;
  onEdit: () => void;
  onSubstituteExercise: (exercise: ExerciseDto) => void;
  blockSequence: number[];
}

export function ExerciseDetailCard({ exercise, weekNumber, blockSequence, onSubstitute }: { exercise: ExerciseDto; weekNumber: number; blockSequence: number[]; onSubstitute: () => void }) {
  const isLinear = exercise.progression.type === "Linear";
  const isRepsPerSet = exercise.progression.type === "RepsPerSet";
  const isMinimalSets = exercise.progression.type === "MinimalSets";
  const linearProg = isLinear ? (exercise.progression as LinearProgressionDto) : null;
  const repsPerSetProg = isRepsPerSet ? (exercise.progression as RepsPerSetProgressionDto) : null;
  const minimalSetsProg = isMinimalSets ? (exercise.progression as MinimalSetsProgressionDto) : null;
  const cardioProg = exercise.progression.type === "CardioStage" ? (exercise.progression as CardioStageProgressionDto) : null;

  const templateWeek = getTemplateWeek(weekNumber, blockSequence);
  const weekParams = getWeekParameters(templateWeek);

  return (
    <div className="border-l-2 border-primary/30 pl-3 py-1 group">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-sm">{exercise.name}</div>
        <button
          onClick={onSubstitute}
          className="p-1 opacity-0 group-hover:opacity-100 hover:bg-muted rounded transition-all"
          title="Substitute exercise"
          aria-label={`Substitute ${exercise.name}`}
        >
          <svg className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        </button>
      </div>

      {cardioProg && <CardioStageSummary progression={cardioProg} />}

      {linearProg && (() => {
        const unitLabel = linearProg.trainingMax.unit === WeightUnit.Kilograms ? "kg" : "lbs";
        const unitKey = linearProg.trainingMax.unit === WeightUnit.Kilograms ? "kg" as const : "lbs" as const;
        const workingWeight = roundToGymIncrement(linearProg.trainingMax.value * weekParams.intensity, unitKey);
        return (
          <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
            <div className="flex justify-between">
              <span>Weight:</span>
              <span className="font-medium text-foreground">{workingWeight} {unitLabel}</span>
            </div>
            <div className="flex justify-between">
              <span>Sets × Reps:</span>
              <span className="font-medium text-foreground">{weekParams.sets} × {weekParams.targetReps}</span>
            </div>
            {linearProg.useAmrap && !weekParams.isDeload && (
              <div className="flex justify-between">
                <span>AMRAP Target:</span>
                <span className="font-medium text-primary">{weekParams.repOutTarget}+</span>
              </div>
            )}
            <div className="flex justify-between text-[10px]">
              <span>TM:</span>
              <span>{linearProg.trainingMax.value} {unitLabel} @ {Math.round(weekParams.intensity * 100)}%</span>
            </div>
          </div>
        );
      })()}

      {repsPerSetProg && (
        <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
          <div className="flex justify-between">
            <span>Weight:</span>
            <span className="font-medium text-foreground">
              {repsPerSetProg.currentWeight} {repsPerSetProg.weightUnit?.toLowerCase() === "pounds" ? "lbs" : "kg"}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Sets:</span>
            <span className="font-medium text-foreground">{repsPerSetProg.currentSetCount}</span>
          </div>
          <div className="flex justify-between">
            <span>Reps:</span>
            <span className="font-medium text-foreground">
              {repsPerSetProg.repRange?.minimum ?? 0}-{repsPerSetProg.repRange?.maximum ?? 0}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Target Sets:</span>
            <span className="font-medium text-foreground">{repsPerSetProg.targetSets}</span>
          </div>
          {repsPerSetProg.isUnilateral && (
            <div className="flex justify-between items-center pt-1 mt-1 border-t border-border/50">
              <span>Unilateral:</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-primary text-primary-foreground">
                Per Side
              </span>
            </div>
          )}
          {repsPerSetProg.isUnilateral && (
            <div className="text-primary text-[10px] font-medium">
              {repsPerSetProg.currentSetCount} sets × 2 sides = {repsPerSetProg.currentSetCount * 2} total
            </div>
          )}
        </div>
      )}

      {minimalSetsProg && (
        <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
          <div className="flex justify-between">
            <span>Weight:</span>
            <span className="font-medium text-foreground">
              {minimalSetsProg.currentWeight} {minimalSetsProg.weightUnit?.toLowerCase() === "pounds" ? "lbs" : "kg"}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Sets:</span>
            <span className="font-medium text-foreground">
              {minimalSetsProg.currentSetCount} ({minimalSetsProg.minimumSets}-{minimalSetsProg.maximumSets})
            </span>
          </div>
          <div className="flex justify-between">
            <span>Target Reps:</span>
            <span className="font-medium text-foreground">{minimalSetsProg.targetTotalReps}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function DayCard({ weekNumber, dayNumber, exercises, isCompleted, isCurrent, onEdit, onSubstituteExercise, blockSequence }: DayCardProps) {
  const dayLabel = `W${weekNumber} D${dayNumber}`;
  const isUpcoming = !isCompleted && !isCurrent;


  return (
    <div
      className={`p-4 border rounded-lg transition-all ${
        isCompleted
          ? "border-success bg-success/10"
          : isCurrent
          ? "border-primary bg-primary/5 ring-2 ring-primary/20"
          : isUpcoming
          ? "border-border bg-muted/30"
          : "border-border"
      }`}
      data-testid={`day-card-${dayNumber}`}
    >
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-semibold">{dayLabel}</h3>
          {isCurrent && !isCompleted && (
            <span className="text-xs text-primary font-medium">Current</span>
          )}
          {isUpcoming && (
            <span className="text-xs text-muted-foreground">Upcoming</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="flex min-h-11 min-w-11 items-center justify-center p-1 hover:bg-muted rounded transition-colors"
            title="Edit exercises"
            aria-label={`Edit exercises for ${dayLabel}`}
          >
            <svg className="w-4 h-4 text-muted-foreground hover:text-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          {isCompleted && (
            <svg className="w-5 h-5 text-success" fill="currentColor" viewBox="0 0 20 20" data-testid={`day-${dayNumber}-completed-icon`}>
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          )}
          {isUpcoming && (
            <svg className="w-5 h-5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          )}
        </div>
      </div>

      <div className="divide-y divide-border/40 mb-4">
        {exercises.length > 0 ? (
          exercises
            .sort((a, b) => a.orderInDay - b.orderInDay)
            .map((exercise) => (
              <div key={exercise.id} className="py-2 first:pt-0 last:pb-0">
                <ExerciseDetailCard
                  exercise={exercise}
                  weekNumber={weekNumber}
                  blockSequence={blockSequence}
                  onSubstitute={() => onSubstituteExercise(exercise)}
                />
              </div>
            ))
        ) : (
          <p className="text-sm text-muted-foreground">No exercises assigned</p>
        )}
      </div>

      <div className="space-y-2">
        {isCompleted ? (
          <Button variant="outline" size="sm" className="w-full" disabled data-testid={`start-workout-day-${dayNumber}`}>
            Completed
          </Button>
        ) : isUpcoming ? (
          <Button variant="outline" size="sm" className="w-full" disabled data-testid={`start-workout-day-${dayNumber}`}>
            Upcoming
          </Button>
        ) : (
          <Button asChild size="sm" className="w-full" data-testid={`start-workout-day-${dayNumber}`}>
            <Link to={`/gym/${dayNumber}`}>Start workout</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
