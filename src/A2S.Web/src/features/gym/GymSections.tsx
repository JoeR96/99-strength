/** The warm-up list, the finisher card, the collapsed rows, the rest timer and the Hevy status line of gym mode. */

import { Check, ChevronDown, CloudOff, RefreshCw, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { HevyPostStatus } from '@/types/plan';
import type { GymDrill, GymFinisher } from './gymSession';
import { formatClock } from './useRestTimer';
import { EFFORTS, numberOrNull } from './gymInputs';
import { FinisherParts, hasSegments } from '@/features/cardio/FinisherParts';

export function WarmUpSection({
  drills,
  onTick,
  onAllDone,
}: {
  drills: GymDrill[];
  onTick: (index: number) => void;
  onAllDone: () => void;
}) {
  const done = drills.filter((d) => d.done).length;
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="warm-up-heading">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="warm-up-heading" className="text-lg font-semibold text-foreground">
          Warm-up
        </h2>
        <span className="text-sm text-muted-foreground">
          {done}/{drills.length}
        </span>
      </div>
      <ul className="space-y-2">
        {drills.map((drill, i) => (
          <li key={`${drill.name}-${i}`}>
            <button
              type="button"
              className={cn(
                'flex min-h-12 w-full items-center gap-3 rounded-md border px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                drill.done ? 'border-transparent bg-foreground/[0.03]' : 'border-transparent bg-foreground/[0.06]'
              )}
              aria-pressed={drill.done}
              onClick={() => onTick(i)}
              data-testid={`drill-${i}`}
            >
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2',
                  drill.done ? 'animate-tick border-success bg-success text-success-foreground' : 'border-muted-foreground/40'
                )}
                aria-hidden="true"
              >
                {drill.done && <Check className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-foreground">{drill.name}</span>
                <span className="block text-sm text-muted-foreground">{drill.dose}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {done < drills.length && (
        <Button type="button" variant="outline" className="mt-3 h-12 w-full" onClick={onAllDone} data-testid="warm-up-all-done">
          All done
        </Button>
      )}
    </section>
  );
}

export function FinisherCard({
  finisher,
  onChange,
  onStart,
  startLabel = 'Start finisher',
}: {
  finisher: GymFinisher;
  onChange: (change: Partial<Pick<GymFinisher, 'minutes' | 'workMinutes' | 'level' | 'floors' | 'effort' | 'pain'>>) => void;
  /** The live guided wizard (stair finisher only); absent: no button. */
  onStart?: () => void;
  startLabel?: string;
}) {
  const segmented = hasSegments(finisher.warmUp, finisher.coolDown);
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="finisher-heading" data-testid="gym-finisher">
      <h2 id="finisher-heading" className="text-lg font-semibold text-foreground">
        Finisher: {finisher.name}
      </h2>
      {segmented ? (
        <div className="mt-1" data-testid="finisher-prescription">
          <FinisherParts work={finisher.prescription} warmUp={finisher.warmUp} coolDown={finisher.coolDown} totalMinutes={finisher.minutes} />
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground" data-testid="finisher-prescription">{finisher.prescription}</p>
      )}
      {finisher.stepUp && <p className="text-sm text-foreground">{finisher.stepUp}</p>}

      {onStart && (
        <Button type="button" size="lg" className="mt-3 h-12 w-full" onClick={onStart} data-testid="finisher-start">
          <Timer aria-hidden="true" />
          {startLabel}
        </Button>
      )}

      {segmented && (
        <div className="mt-3">
          <Label htmlFor="finisher-work-minutes">Work minutes (hard part)</Label>
          <Input
            id="finisher-work-minutes"
            type="number"
            inputMode="decimal"
            min={0}
            className="mt-1 h-12 px-3"
            value={finisher.workMinutes ?? ''}
            onChange={(e) => onChange({ workMinutes: numberOrNull(e.target.value) })}
          />
        </div>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div>
          <Label htmlFor="finisher-minutes">{segmented ? 'Total min' : 'Minutes'}</Label>
          <Input id="finisher-minutes" type="number" inputMode="decimal" min={0} className="mt-1 h-12 px-3" value={finisher.minutes ?? ''} onChange={(e) => onChange({ minutes: numberOrNull(e.target.value) })} />
        </div>
        <div>
          <Label htmlFor="finisher-level">Level</Label>
          <Input id="finisher-level" type="number" inputMode="numeric" min={1} className="mt-1 h-12 px-3" value={finisher.level ?? ''} onChange={(e) => onChange({ level: numberOrNull(e.target.value) })} />
        </div>
        <div>
          <Label htmlFor="finisher-floors">Floors</Label>
          <Input id="finisher-floors" type="number" inputMode="numeric" min={0} className="mt-1 h-12 px-3" value={finisher.floors ?? ''} onChange={(e) => onChange({ floors: numberOrNull(e.target.value) })} />
        </div>
      </div>

      <fieldset className="mt-3">
        <legend className="text-sm font-medium text-foreground">How did it feel?</legend>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {EFFORTS.map((e) => (
            <button
              key={e.value}
              type="button"
              className={cn(
                'min-h-14 rounded-md border px-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                finisher.effort === e.value ? 'border-primary bg-primary text-primary-foreground' : 'border-transparent bg-foreground/[0.06] text-foreground'
              )}
              aria-pressed={finisher.effort === e.value}
              onClick={() => onChange({ effort: e.value })}
            >
              <span className="block font-semibold">{e.value}</span>
              <span className={cn('block text-xs', finisher.effort === e.value ? 'text-primary-foreground' : 'text-muted-foreground')}>{e.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {finisher.trackId && (
        <fieldset className="mt-3">
          <legend className="text-sm font-medium text-foreground">Any pain?</legend>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {(['None', 'Niggle', 'Stop'] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={cn(
                  'min-h-12 rounded-md border px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  (finisher.pain ?? 'None') === value ? 'border-primary bg-primary text-primary-foreground' : 'border-transparent bg-foreground/[0.06] text-foreground'
                )}
                aria-pressed={(finisher.pain ?? 'None') === value}
                onClick={() => onChange({ pain: value })}
              >
                {value === 'None' ? 'No pain' : value === 'Stop' ? 'Had to stop' : 'Niggle'}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </section>
  );
}

/** A fixed cool-down (treadmill, easy incline, 10 min): one tick, logged as done as prescribed. */
export function FixedFinisherCard({ finisher, onToggle }: { finisher: GymFinisher; onToggle: () => void }) {
  const done = finisher.done === true;
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="finisher-heading" data-testid="gym-finisher">
      <h2 id="finisher-heading" className="mb-3 text-lg font-semibold text-foreground">
        Cool-down
      </h2>
      <button
        type="button"
        className={cn(
          'flex min-h-14 w-full items-center gap-3 rounded-md border px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          done ? 'border-transparent bg-foreground/[0.03]' : 'border-transparent bg-foreground/[0.06]'
        )}
        aria-pressed={done}
        onClick={onToggle}
        data-testid="fixed-finisher"
      >
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2',
            done ? 'animate-tick border-success bg-success text-success-foreground' : 'border-muted-foreground/40'
          )}
          aria-hidden="true"
        >
          {done && <Check className="h-5 w-5" />}
        </span>
        <span className="min-w-0 flex-1 font-medium text-foreground" data-testid="finisher-prescription">
          {finisher.prescription}
        </span>
      </button>
    </section>
  );
}

/** The rest countdown, docked at the bottom where the thumb is. */
export function RestTimerBar({
  remaining,
  total,
  onAdjust,
  onSkip,
}: {
  remaining: number;
  total: number;
  onAdjust: (seconds: number) => void;
  onSkip: () => void;
}) {
  const percent = total > 0 ? Math.round((remaining / total) * 100) : 0;
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 animate-rise border-t border-border surface-bar pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      role="region"
      aria-label="Rest timer"
      data-testid="rest-timer"
    >
      <div className="h-1 bg-foreground/10" aria-hidden="true">
        <div className="h-full bg-primary transition-[width] duration-1000 ease-linear" style={{ width: `${percent}%` }} />
      </div>
      <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <p className="text-[0.8125rem] text-muted-foreground">Rest</p>
          <p className="font-display text-3xl font-bold leading-none tabular-nums" role="timer" aria-label={`Rest: ${formatClock(remaining)} left`}>
            {formatClock(remaining)}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => onAdjust(-15)}>
          <span aria-hidden="true">−15</span>
          <span className="sr-only">15 seconds less rest</span>
        </Button>
        <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => onAdjust(15)}>
          <span aria-hidden="true">+15</span>
          <span className="sr-only">15 seconds more rest</span>
        </Button>
        <Button type="button" size="sm" className="rounded-full" onClick={onSkip}>
          Skip
        </Button>
      </div>
    </div>
  );
}

/** A section that is not open: one line, tap to open it. */
export function CollapsedSection({ title, detail, done, onOpen, testId }: { title: string; detail?: string; done: boolean; onOpen: () => void; testId?: string }) {
  return (
    <button
      type="button"
      className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-left transition-colors hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-expanded={false}
      onClick={onOpen}
      data-testid={testId}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        {detail && <span className="block truncate text-[0.8125rem] text-muted-foreground">{detail}</span>}
      </span>
      {done ? (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
          <Check className="size-5" aria-hidden="true" />
          <span className="sr-only">Done</span>
        </span>
      ) : (
        <ChevronDown className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
    </button>
  );
}

/** "Replaced for today", with the two ways it can go. */
export function ReplacedBanner({ name, canUndo, keeping, onUndo, onKeep }: { name: string; canUndo: boolean; keeping: boolean; onUndo: () => void; onKeep?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-1 rounded-xl bg-foreground/[0.08] py-1 pl-4 pr-1" role="status" data-testid="replaced-banner">
      <p className="min-w-0 flex-1 truncate py-2 text-[0.9375rem]">
        Replaced for today<span className="sr-only">: {name}</span>
      </p>
      {canUndo && (
        <Button type="button" variant="link" size="sm" className="px-3" onClick={onUndo}>
          Undo
        </Button>
      )}
      {onKeep && (
        <Button type="button" variant="link" size="sm" className="px-3" onClick={onKeep} disabled={keeping}>
          {keeping ? 'Saving…' : 'Keep for good'}
        </Button>
      )}
    </div>
  );
}

/** Shown only while a finished session is not in Hevy yet, with Retry. */
export function GymHevyStatus({
  status,
  queued = false,
  onRetry,
  retrying = false,
}: {
  status: HevyPostStatus | null;
  queued?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  // In Hevy, or nothing to send: no news.
  if (!queued && status !== 'Pending' && status !== 'Failed') return null;
  const text = queued
    ? 'Saved on this phone. It finishes and goes to Hevy when you are back online.'
    : status === 'Failed'
      ? 'Not in Hevy yet: Hevy refused it. Check your key in Settings, then retry.'
      : 'Not in Hevy yet. It keeps trying every few minutes.';
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-warning/50 bg-warning/10 p-4" data-testid="gym-hevy-status">
      <CloudOff className="h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
      <span className="min-w-0 flex-1 text-sm text-foreground">{text}</span>
      {!queued && onRetry && (
        <Button type="button" variant="outline" className="h-11" onClick={onRetry} disabled={retrying}>
          <RefreshCw aria-hidden="true" />
          {retrying ? 'Retrying…' : 'Retry'}
        </Button>
      )}
    </div>
  );
}
