import { HeartPulse } from 'lucide-react';
import type { PlannedCardioDto } from '@/api/workouts';
import { finisherText } from '@/features/cardio/FinisherParts';

/** A session's cardio finisher as one more line after the exercises. */
export function PlannedCardioItem({ cardio }: { cardio: PlannedCardioDto }) {
  return (
    <li className="py-2.5 text-[0.9375rem]" data-testid="planned-cardio">
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <HeartPulse className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {cardio.name}
      </span>
      <span className="block text-sm text-muted-foreground">
        {finisherText(cardio.prescription, cardio.warmUp, cardio.coolDown)}
        {cardio.minutes ? ` · ${cardio.minutes} min` : ''}
      </span>
    </li>
  );
}
