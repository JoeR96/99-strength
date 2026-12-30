/**
 * One habit on Today, one line and one control: + for a counter, a tick for a yes/no habit, the kilos for the
 * weigh-in. Tap the name of a counter to correct its number.
 */

import { useState, type ReactNode } from 'react';
import { Check, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NumberStepper } from '@/components/ui/number-stepper';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { HabitTodayDto } from '@/types/habits';
import { HabitIcon } from '@/features/habits/HabitIcon';

const amount = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Tick({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={cn('grid size-8 place-items-center rounded-full', on ? 'animate-tick bg-success text-success-foreground' : 'border-2 border-foreground/25')}>
      {on && <Check className="size-5" strokeWidth={2.5} />}
    </span>
  );
}

function Text({ habit, detail }: { habit: HabitTodayDto; detail?: ReactNode }) {
  return (
    <>
      <HabitIcon icon={habit.icon} type={habit.type} className="size-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{habit.name}</span>
        {detail && <span className="block text-sm text-muted-foreground">{detail}</span>}
      </span>
    </>
  );
}

const TAP = 'transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

export function CounterRow({ habit, onTap, onSet }: { habit: HabitTodayDto; onTap: (id: string, delta: 1 | -1) => void; onSet: (id: string, value: number) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <li className="flex items-center" data-testid={`habit-counter-${habit.id}`}>
      <button type="button" className={cn('flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left', TAP)} onClick={() => setEditing(habit.value)}>
        <Text
          habit={habit}
          detail={
            <span aria-live="polite">
              {amount(habit.value)} of {habit.target}
              {habit.unit ? ` ${habit.unit}` : ''}
            </span>
          }
        />
      </button>
      <button
        type="button"
        onClick={() => onTap(habit.id, 1)}
        aria-label={`Add one ${habit.name}`}
        className={cn(
          'mr-4 grid size-11 shrink-0 place-items-center rounded-full transition-[background-color,scale] active:scale-90 [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          habit.metTarget ? 'bg-success text-success-foreground' : 'bg-primary/15 text-primary hover:bg-primary/25'
        )}
      >
        {habit.metTarget ? <Check className="size-5" strokeWidth={2.5} aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
      </button>
      {editing !== null && (
        <Sheet title={habit.name} description={`Your target is ${habit.target}${habit.unit ? ` ${habit.unit}` : ''}.`} onClose={() => setEditing(null)}>
          <NumberStepper label={habit.name} value={editing} onChange={setEditing} className="py-2" />
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => {
              if (editing !== habit.value) onSet(habit.id, editing);
              setEditing(null);
            }}
          >
            Save
          </Button>
        </Sheet>
      )}
    </li>
  );
}

export function TickRow({ habit, onToggle }: { habit: HabitTodayDto; onToggle: (id: string, done: boolean) => void }) {
  const done = habit.value >= 1;
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={() => onToggle(habit.id, !done)}
        className={cn('flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left', TAP)}
        data-testid={`habit-tick-${habit.id}`}
      >
        <Text habit={habit} />
        <span className="mr-1.5">
          <Tick on={done} />
        </span>
      </button>
    </li>
  );
}

export function WeighInRow({ habit, valueKg, onOpen }: { habit: HabitTodayDto; valueKg: number | null; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className={cn('flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left', TAP)} data-testid="weigh-in">
        <Text habit={habit} />
        {valueKg === null ? (
          <span className="shrink-0 rounded-full bg-primary/15 px-4 py-2.5 text-sm font-semibold text-primary">Add</span>
        ) : (
          <>
            <span className="shrink-0 tabular-nums text-muted-foreground">{valueKg.toFixed(1)} kg</span>
            <span className="mr-1.5">
              <Tick on />
            </span>
          </>
        )}
      </button>
    </li>
  );
}
