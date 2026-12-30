import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { shortExerciseName } from '@/lib/exerciseNames';
import type { ExerciseDto } from '@/types/workout';
import { progressionGuide, type ProgressionRule } from './progression';

const TONE = { up: 'text-success', same: 'text-muted-foreground', down: 'text-destructive' } as const;

/** "How Bench Press moves": the rules for this exercise, with the one that applied last time marked. */
export function HowItProgressesSheet({ exercise, last, onClose }: { exercise: ExerciseDto; last: { rule: ProgressionRule; result: string } | null; onClose: () => void }) {
  const guide = progressionGuide(exercise);
  return (
    <Sheet title={`How ${shortExerciseName(exercise.name)} moves`} description={guide.lead} onClose={onClose} testId="how-it-progresses">
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {guide.rules.map((r) => {
          const applied = r === last?.rule;
          return (
            <li key={r.when} className={cn('flex min-h-12 items-center justify-between gap-3 px-4 py-2', applied && 'bg-primary/15')}>
              <span>
                {r.when}
                {applied && <span className="sr-only"> (last time)</span>}
              </span>
              <span className={cn('shrink-0 text-sm font-medium tabular-nums', TONE[r.tone])}>{r.then}</span>
            </li>
          );
        })}
      </ul>
      {(last || guide.note) && <p className="px-1 text-sm text-muted-foreground">{last ? `Last time: ${last.result}.` : guide.note}</p>}
      <Button type="button" variant="outline" className="w-full" onClick={onClose}>
        Close
      </Button>
    </Sheet>
  );
}
