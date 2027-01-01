/**
 * The open exercise in gym mode: a lift on its own, or a superset (2a/2b) whose sets alternate
 * A1 → B1 → A2 → B2 …. Each row shows the set, what was lifted last time and today's target. Tap the row to
 * confirm the set as planned (tap again to undo); tap today's numbers to change them. The AMRAP set asks how
 * many reps were done. A lift with an extra set shows "+1 left" after its sets. A lift without a training max
 * shows reps and intensity (no kg) and a "Set your training max" prompt. Targets ≥ 44 px.
 */

import { useState } from 'react';
import { Check, Ellipsis } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { formatWeight } from '@/lib/exerciseNames';
import { needsWeight, sideRows, type GymLift, type LiftBlock } from './gymSession';
import { pendingSummary, setSummary } from './gymText';
import type { LastSet } from './lastTime';

export interface GymBlockCardProps {
  block: LiftBlock;
  lifts: GymLift[];
  onToggleSet: (lift: number, set: number) => void;
  onAmrap: (lift: number, set: number) => void;
  onEditSet: (lift: number, set: number, change: { weight?: number; reps?: number }) => void;
  onToggleExtraSet?: (lift: number, change?: { weight?: number; reps?: number }) => void;
  onSetTrainingMax?: (lift: number) => void;
  /** Unilateral lifts: ticks the left side of a set (done first). */
  onToggleLeft?: (lift: number, set: number) => void;
  /** Opens the exercise's menu: replace, training max, note. */
  onMenu?: (lift: number) => void;
  /** Last time's sets by exercise id. */
  lastTime?: ReadonlyMap<string, LastSet[]>;
  /** How each exercise progresses, in one line, by exercise id. */
  moves?: ReadonlyMap<string, string | null>;
}

const GRID = 'grid grid-cols-[2.75rem_minmax(4.5rem,1fr)_minmax(6.5rem,1.4fr)_2.25rem] items-center gap-2 pl-4 pr-3';

interface SetRowProps {
  id: string;
  /** "1", "2a · 1", "1 L". */
  label: string;
  /** What a screen reader hears before the numbers: "Set 1", "Set 5, AMRAP". */
  spoken: string;
  last?: string;
  summary: string;
  done: boolean;
  unit: string;
  weight: number;
  reps: number;
  testId: string;
  /** The next set to do: the one row on the screen that stands out. */
  next?: boolean;
  /** Tapping the row asks for the weight first. */
  askWeight?: boolean;
  onTap: () => void;
  onEdit: (change: { weight?: number; reps?: number }) => void;
}

function SetRow({ id, label, spoken, last, summary, done, unit, weight, reps, testId, next = false, askWeight = false, onTap, onEdit }: SetRowProps) {
  const [editing, setEditing] = useState(false);
  return (
    <li>
      <div className={cn('relative min-h-14 transition-colors', GRID, next && 'bg-primary/15', done && 'text-muted-foreground')}>
        {/* The whole row ticks the set; today's numbers sit above it as their own button. */}
        <button
          type="button"
          className="absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-foreground/[0.06]"
          aria-pressed={done}
          onClick={() => (askWeight && !done ? setEditing(true) : onTap())}
          data-testid={testId}
          data-next={next || undefined}
        >
          <span className="sr-only">
            {spoken}: {summary}
          </span>
        </button>
        <span className="pointer-events-none text-[0.9375rem] font-medium text-muted-foreground" aria-hidden="true">
          {label}
        </span>
        <span className="pointer-events-none truncate text-[0.9375rem] text-muted-foreground">{last ?? '–'}</span>
        <button
          type="button"
          className={cn(
            'relative -ml-2 flex min-h-11 w-fit max-w-full items-center rounded-md px-2 text-left font-semibold underline decoration-foreground/25 decoration-dotted underline-offset-4 hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            askWeight && 'text-primary'
          )}
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
          data-testid={`${testId}-edit`}
        >
          <span className="sr-only">Change {spoken.toLowerCase()}: </span>
          <span className="truncate">{summary}</span>
        </button>
        <span
          className={cn(
            'pointer-events-none flex size-8 items-center justify-center rounded-full border-2',
            done ? 'animate-tick border-success bg-success text-success-foreground' : 'border-muted-foreground/40'
          )}
          aria-hidden="true"
        >
          {done && <Check className="size-5" />}
        </span>
      </div>

      {editing && (
        <form
          className="grid animate-rise grid-cols-2 gap-2 bg-foreground/[0.04] p-3"
          onSubmit={(e) => {
            e.preventDefault();
            setEditing(false);
          }}
        >
          <div>
            <Label htmlFor={`w-${id}`}>Weight ({unit})</Label>
            <Input id={`w-${id}`} type="number" inputMode="decimal" step="any" min={0} className="mt-1 h-12" value={weight === 0 ? '' : weight} autoFocus={askWeight} onChange={(e) => onEdit({ weight: Number(e.target.value) })} />
          </div>
          <div>
            <Label htmlFor={`r-${id}`}>Reps</Label>
            <Input id={`r-${id}`} type="number" inputMode="numeric" min={0} className="mt-1 h-12" value={reps} onChange={(e) => onEdit({ reps: Number(e.target.value) })} />
          </div>
          <Button type="submit" className="col-span-2 h-12">
            Done
          </Button>
        </form>
      )}
    </li>
  );
}

export function GymBlockCard({ block, lifts, onToggleSet, onAmrap, onEditSet, onToggleExtraSet, onSetTrainingMax, onToggleLeft, onMenu, lastTime, moves }: GymBlockCardProps) {
  const first = block.lifts[0];
  const superset = block.lifts.length > 1;
  const headingId = `lift-${first}-heading`;
  const labelOf = (lift: number) => block.labels[block.lifts.indexOf(lift)];
  const total = block.lifts.reduce((n, l) => n + lifts[l].sets.length, 0);
  const done = block.lifts.reduce((n, l) => n + lifts[l].sets.filter((s) => s.done).length, 0);
  // Rows in the order they are done; the first unticked one is "next".
  const rows = block.order.flatMap(({ lift: li, set: si }) => sideRows(lifts[li]).map((side) => ({ li, si, side, key: side === 'Left' ? `${li}-${si}-left` : `${li}-${si}` })));
  const nextKey = rows.find(({ li, si, side }) => (side === 'Left' ? !lifts[li].sets[si].leftDone && !lifts[li].sets[si].done : !lifts[li].sets[si].done))?.key;
  const lastOf = (li: number, si: number) => {
    const set = lifts[li].substitution ? undefined : lastTime?.get(lifts[li].exerciseId)?.[si];
    return set && (set.weight > 0 ? `${Math.round(set.weight * 100) / 100} × ${set.reps}` : `${set.reps} reps`);
  };

  const movesOf = (li: number) => (lifts[li].substitution ? null : moves?.get(lifts[li].exerciseId));

  return (
    <section className="overflow-hidden rounded-xl border border-primary/40 bg-card" aria-labelledby={headingId} data-testid={superset ? `gym-superset-${first}` : `gym-lift-${first}`}>
      <div className="flex items-start justify-between gap-2 pb-1 pl-4 pr-1 pt-3">
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className={superset ? 'text-sm font-medium text-muted-foreground' : 'truncate text-lg font-semibold'}>
            {superset ? 'Superset · no rest between' : lifts[first].name}
          </h2>
          <p className="text-[0.8125rem] text-muted-foreground">
            {done} of {total} sets
          </p>
          {!superset && movesOf(first) && <p className="text-[0.8125rem] text-muted-foreground">{movesOf(first)}</p>}
        </div>
        {!superset && onMenu && <MenuButton name={lifts[first].name} onClick={() => onMenu(first)} />}
      </div>
      {superset && (
        <ul className="pb-1">
          {block.lifts.map((l) => (
            <li key={l} className="flex items-center gap-2 pl-4 pr-1">
              <span className="w-7 shrink-0 text-sm font-medium text-primary">{labelOf(l)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{lifts[l].name}</span>
                {movesOf(l) && <span className="block text-[0.8125rem] text-muted-foreground">{movesOf(l)}</span>}
              </span>
              {onMenu ? <MenuButton name={lifts[l].name} onClick={() => onMenu(l)} /> : <span className="h-11" />}
            </li>
          ))}
        </ul>
      )}

      {block.lifts
        .filter((l) => lifts[l].trainingMaxPending)
        .map((l) => (
          <div key={`tm-${l}`} className="mx-4 mb-3 mt-2 space-y-2 rounded-md bg-foreground/[0.06] p-3" data-testid={`tm-pending-${l}`}>
            <p className="text-sm text-foreground">
              Set your training max to get the weights for {lifts[l].name}. Until then: {pendingSummary(lifts[l])}.
            </p>
            {onSetTrainingMax && (
              <Button type="button" className="h-12 w-full" onClick={() => onSetTrainingMax(l)}>
                Set your training max
              </Button>
            )}
          </div>
        ))}
      {block.lifts
        .filter((l) => lifts[l].note)
        .map((l) => (
          <p key={`note-${l}`} className="px-4 pb-2 text-sm text-muted-foreground">
            Note: {lifts[l].note}
          </p>
        ))}

      <div className={cn(GRID, 'pb-1 pt-1 text-xs font-medium text-muted-foreground')} aria-hidden="true">
        <span>Set</span>
        <span>Last time</span>
        <span>Today</span>
      </div>
      <ol className="pb-1">
        {rows.map(({ li, si, side, key }) => {
          const lift = lifts[li];
          const set = lift.sets[si];
          const prefix = superset ? `${labelOf(li)}·` : '';
          const isLeft = side === 'Left';
          return (
            <SetRow
              key={key}
              id={key}
              label={`${prefix}${set.setNumber}${side ? ` ${side[0]}` : ''}`}
              spoken={`${superset ? `${lift.name}, set` : 'Set'} ${set.setNumber}${side ? ` ${side.toLowerCase()}` : ''}${set.isAmrap ? ', as many reps as you can' : ''}`}
              last={lastOf(li, si)}
              summary={setSummary(set, lift)}
              done={isLeft ? set.leftDone === true || set.done : set.done}
              unit={lift.unit}
              weight={set.weight}
              reps={set.reps}
              testId={isLeft ? `set-${li}-${si}-left` : `set-${li}-${si}`}
              next={nextKey === key}
              askWeight={needsWeight(lift, set)}
              onTap={() => (isLeft ? onToggleLeft?.(li, si) : set.isAmrap && !set.done ? onAmrap(li, si) : onToggleSet(li, si))}
              onEdit={(change) => onEditSet(li, si, change)}
            />
          );
        })}
        {block.lifts
          .filter((l) => lifts[l].extraSet)
          .map((l) => {
            const lift = lifts[l];
            const extra = lift.extraSet!;
            const side = extra.side.toLowerCase();
            return (
              <SetRow
                key={`${l}-extra`}
                id={`${l}-extra`}
                label={`+1 ${extra.side[0]}`}
                spoken={`Extra ${side} set of ${lift.name}`}
                summary={`${formatWeight(extra.weight, lift.unit)} × ${extra.reps}`}
                done={extra.done}
                unit={lift.unit}
                weight={extra.weight}
                reps={extra.reps}
                testId={`extra-set-${l}`}
                next={nextKey === undefined && !extra.done}
                onTap={() => onToggleExtraSet?.(l)}
                onEdit={(change) => onToggleExtraSet?.(l, change)}
              />
            );
          })}
      </ol>
    </section>
  );
}

function MenuButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`More for ${name}`} onClick={onClick}>
      <Ellipsis className="!size-5" aria-hidden="true" />
    </Button>
  );
}
