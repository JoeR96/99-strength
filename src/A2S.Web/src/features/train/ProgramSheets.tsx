/** The current program's ⋯ (blocks, undo, switch) and the "Switch program" list. */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeftRight, Check, Ellipsis, LayoutGrid, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useAllWorkouts, useDeleteWorkout, useSetActiveWorkout, useUndoCompletion } from '@/hooks/useWorkouts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { cn } from '@/lib/utils';
import type { WorkoutDto, WorkoutSummaryDto } from '@/types/workoutDtos';
import { useActivePlan } from '@/hooks/usePlan';
import { RenamePlanDialog } from '@/features/plans/RenamePlanDialog';
import { BlockSequenceEditor } from '@/features/workout/BlockSequenceEditor';

const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function progress(w: WorkoutSummaryDto): string {
  if (w.completedAt || w.status === 'Completed') return w.completedAt ? `Finished ${date(w.completedAt)}` : 'Finished';
  if (!w.startedAt || w.status === 'NotStarted') return 'Not started';
  return `Week ${w.currentWeek} of ${w.totalWeeks}`;
}

export function ProgramMenu({ workout, onSwitch, onClose }: { workout: WorkoutDto; onSwitch: () => void; onClose: () => void }) {
  const [blocks, setBlocks] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const plan = useActivePlan().data;
  const undo = useUndoCompletion();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const canUndo = workout.completedDaysInCurrentWeek.length > 0 || workout.currentWeek > 1;

  const undoLast = async () => {
    const yes = await confirm({
      title: 'Undo your last workout?',
      description: 'Its session goes back to not done, and every weight goes back to what it was before.',
      confirmLabel: 'Undo workout',
      variant: 'destructive',
    });
    if (!yes) return;
    undo.mutate(workout.id, {
      onSuccess: () => {
        toast.success('Last workout undone');
        onClose();
      },
      onError: () => toast.error('Could not undo it. Try again.'),
    });
  };

  if (renaming && plan) return <RenamePlanDialog open planId={plan.id} currentName={plan.name} onClose={onClose} />;
  if (blocks) return <BlockSequenceEditor workout={workout} onClose={onClose} />;
  return (
    <>
      <Sheet title={workout.name} description={`${workout.daysPerWeek} days a week, ${workout.totalWeeks} weeks`} onClose={onClose} testId="program-menu">
        <ListGroup>
          <ListRow icon={<LayoutGrid />} label="Training blocks" description={`${workout.blockSequence.length} blocks of 7 weeks`} onClick={() => setBlocks(true)} />
          {canUndo && <ListRow icon={<Undo2 />} label={undo.isPending ? 'Undoing…' : 'Undo last workout'} onClick={() => void undoLast()} />}
          {plan && <ListRow icon={<Pencil />} label="Rename plan" description={plan.name} onClick={() => setRenaming(true)} />}
          <ListRow icon={<ArrowLeftRight />} label="Switch program" onClick={onSwitch} />
        </ListGroup>
      </Sheet>
      {ConfirmDialog}
    </>
  );
}

export function SwitchProgramSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const programs = useAllWorkouts();
  const activate = useSetActiveWorkout();
  const remove = useDeleteWorkout();
  const [menuFor, setMenuFor] = useState<WorkoutSummaryDto | null>(null);
  const { confirm, ConfirmDialog } = useConfirmDialog();

  const switchTo = (w: WorkoutSummaryDto) =>
    activate.mutate(w.id, {
      onSuccess: () => {
        toast.success(`${w.name} is your program now`);
        onClose();
      },
      onError: () => toast.error('Could not switch. Try again.'),
    });

  const deleteIt = async (w: WorkoutSummaryDto) => {
    const yes = await confirm({
      title: `Delete ${w.name}?`,
      description: 'The program and everything logged in it are deleted for good.',
      confirmLabel: 'Delete',
      variant: 'destructive',
    });
    if (!yes) return;
    remove.mutate(w.id, {
      onSuccess: () => {
        toast.success('Program deleted');
        setMenuFor(null);
      },
      onError: () => toast.error('Could not delete it. Try again.'),
    });
  };

  if (menuFor) {
    return (
      <>
        <Sheet title={menuFor.name} description={progress(menuFor)} onClose={() => setMenuFor(null)}>
          <ListGroup>
            <ListRow icon={<Trash2 />} label="Delete program" destructive onClick={() => void deleteIt(menuFor)} />
          </ListGroup>
        </Sheet>
        {ConfirmDialog}
      </>
    );
  }

  const list = [...(programs.data ?? [])].sort((a, b) => Number(b.isActive) - Number(a.isActive));
  return (
    <Sheet title="Switch program" description="Your progress in each one is kept." onClose={onClose} testId="switch-program">
      {programs.isLoading && <p className="px-1 text-muted-foreground">Loading programs…</p>}
      {programs.isError && <p className="px-1 text-muted-foreground">Your programs could not be loaded. Check your connection and try again.</p>}
      {list.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {list.map((w) => {
            const finished = w.status === 'Completed';
            const text = (
              <>
                <span className="block truncate">{w.name}</span>
                <span className="block text-sm text-muted-foreground">{progress(w)}</span>
              </>
            );
            return (
              <li key={w.id} className={cn('flex items-center pr-2', w.isActive && 'bg-primary/10')}>
                {w.isActive || finished ? (
                  <div className="min-w-0 flex-1 px-4 py-3">{text}</div>
                ) : (
                  <button
                    type="button"
                    disabled={activate.isPending}
                    onClick={() => switchTo(w)}
                    className="min-w-0 flex-1 px-4 py-3 text-left transition-colors hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    {text}
                  </button>
                )}
                {w.isActive && (
                  <span className="grid size-7 place-items-center rounded-full bg-success text-success-foreground">
                    <Check className="size-4" aria-hidden="true" />
                    <span className="sr-only">Current program</span>
                  </span>
                )}
                <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full" onClick={() => setMenuFor(w)} aria-label={`More for ${w.name}`}>
                  <Ellipsis className="size-5" aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <Button type="button" variant="ghost" className="w-full text-primary hover:text-primary" onClick={() => navigate('/plans/templates')}>
        <Plus aria-hidden="true" />
        New plan
      </Button>
    </Sheet>
  );
}
