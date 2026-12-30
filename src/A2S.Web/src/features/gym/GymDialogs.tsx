/** Gym mode's sheets: the AMRAP reps prompt, an exercise's menu and note, and the Finish early confirmation. */

import { useState } from 'react';
import { Dumbbell, NotebookPen, RefreshCw, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { NumberStepper } from '@/components/ui/number-stepper';
import { Sheet } from '@/components/ui/sheet';
import { shortExerciseName } from '@/lib/exerciseNames';
import { canReplace } from './gymSwap';
import type { GymLift } from './gymSession';

export interface AmrapPromptProps {
  exerciseName: string;
  weightLabel: string;
  targetReps: number;
  /** Reps on last time's AMRAP set. */
  lastReps?: number | null;
  onSubmit: (reps: number) => void;
  onCancel: () => void;
}

/** "How many reps?": the last set decides the training max, so the answer says which way it goes. */
export function AmrapPrompt({ exerciseName, weightLabel, targetReps, lastReps, onSubmit, onCancel }: AmrapPromptProps) {
  const [reps, setReps] = useState(targetReps);
  const name = shortExerciseName(exerciseName);
  const delta = reps - targetReps;

  return (
    <Sheet title="How many reps?" description={`${name}, last set at ${weightLabel}.${lastReps ? ` Last time: ${lastReps}.` : ''}`} onClose={onCancel}>
      <NumberStepper label="reps" value={reps} onChange={setReps} max={200} className="justify-between px-6 py-2" />
      <p className={`text-center font-semibold ${delta > 0 ? 'text-success' : delta === 0 ? 'text-foreground' : 'text-warning'}`} aria-live="polite" data-testid="amrap-verdict">
        {delta > 0 ? `${delta} over target. ${name} goes up.` : delta === 0 ? `On target. ${name} stays the same.` : `${-delta} under target. ${name} comes down a little.`}
      </p>
      <Button type="button" size="lg" className="w-full" onClick={() => onSubmit(reps)} data-testid="amrap-save">
        Save {reps} reps
      </Button>
    </Sheet>
  );
}

export interface LiftMenuProps {
  lift: GymLift;
  onReplace: () => void;
  onUndoReplace: () => void;
  onTrainingMax?: () => void;
  onNote: (note: string) => void;
  onClose: () => void;
}

/** The ⋯ of one exercise. */
export function LiftMenu({ lift, onReplace, onUndoReplace, onTrainingMax, onNote, onClose }: LiftMenuProps) {
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState(lift.note ?? '');
  const original = lift.substitution && !lift.substitution.kept ? lift.substitution.original : null;
  const replaceable = canReplace(lift);

  if (writing) {
    return (
      <Sheet title={`Note for ${shortExerciseName(lift.name)}`} description="Goes to Hevy with this workout." onClose={onClose}>
        <Label htmlFor="lift-note" className="sr-only">
          Note
        </Label>
        <textarea
          id="lift-note"
          className="min-h-28 w-full rounded-md border border-input bg-foreground/[0.04] p-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          maxLength={500}
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button
          type="button"
          size="lg"
          className="w-full"
          onClick={() => {
            onNote(note);
            onClose();
          }}
        >
          Save note
        </Button>
      </Sheet>
    );
  }

  return (
    <Sheet title={lift.name} onClose={onClose} testId="lift-menu">
      <ListGroup>
        <ListRow
          icon={<RefreshCw />}
          label="Replace exercise"
          description={replaceable ? undefined : 'Untick its sets first'}
          onClick={replaceable ? onReplace : undefined}
        />
        {original && replaceable && <ListRow icon={<Undo2 />} label={`Go back to ${shortExerciseName(original.name)}`} onClick={onUndoReplace} />}
        {onTrainingMax && <ListRow icon={<Dumbbell />} label="Training max" onClick={onTrainingMax} />}
        <ListRow icon={<NotebookPen />} label={lift.note ? 'Edit note' : 'Add a note'} onClick={() => setWriting(true)} />
      </ListGroup>
    </Sheet>
  );
}

export interface FinishEarlyDialogProps {
  /** Lifts with nothing confirmed: left out, progression untouched. */
  skipped: string[];
  setsLeft: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function FinishEarlyDialog({ skipped, setsLeft, onConfirm, onCancel }: FinishEarlyDialogProps) {
  return (
    <Sheet
      title="Finish early?"
      description={setsLeft > 0 ? `${setsLeft} ${setsLeft === 1 ? 'set is' : 'sets are'} not ticked. Only what you ticked is saved.` : 'Only what you logged is saved.'}
      onClose={onCancel}
    >
      {skipped.length > 0 && (
        <div className="px-1 text-sm">
          <p className="font-medium">Left out, nothing changes for next time:</p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {skipped.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-2">
        <Button type="button" size="lg" className="w-full" onClick={onConfirm} data-testid="confirm-finish-early">
          Finish workout
        </Button>
        <Button type="button" size="lg" variant="outline" className="w-full" onClick={onCancel}>
          Keep going
        </Button>
      </div>
    </Sheet>
  );
}
