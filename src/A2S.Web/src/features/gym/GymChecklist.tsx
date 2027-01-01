/**
 * Gym mode's screen: warm-up → each lift → cardio exercises → finisher. Only the section being done is open; the
 * rest are one line each and open on a tap (`gymOpen.ts`). Purely presentational: the page owns the session state
 * and the rest timer and passes the steps in. Finish sits top right, the rest timer at the bottom.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { GymFinisher, GymSessionState } from './gymSession';
import { isFinisherLogged, liftBlocks, progressOf } from './gymSession';
import { GymBlockCard } from './GymLiftCard';
import { liftSummary } from './gymText';
import { AmrapPrompt, FinishEarlyDialog, LiftMenu } from './GymDialogs';
import { CollapsedSection, FinisherCard, FixedFinisherCard, ReplacedBanner, RestTimerBar, WarmUpSection } from './GymSections';
import { ReplaceExerciseSheet } from '@/features/exercises/ReplaceExerciseSheet';
import { cn } from '@/lib/utils';
import { formatWeight } from '@/lib/exerciseNames';
import type { ExerciseTemplate } from '@/types/workout';
import { currentSection, isBlockDone, staysOpen, type SectionKey } from './gymOpen';
import { canReplace } from './gymSwap';
import type { LastSet } from './lastTime';
import { useMinutesSince } from './useMinutesSince';
import { GymCardioCard } from './GymCardioCard';
import type { CardioSettingsValues } from './CardioSettingsDialog';
import { isCardioDone, type GymCardioChange } from './gymCardio';
import type { Effort } from '@/types/gym';

export interface GymChecklistProps {
  state: GymSessionState;
  rest: { remaining: number; total: number; running: boolean; onAdjust: (seconds: number) => void; onSkip: () => void };
  online: boolean;
  finishing: boolean;
  onTickDrill: (index: number) => void;
  onAllDrillsDone: () => void;
  /** Confirms (or undoes) a set; `reps` is given for the AMRAP set. */
  onToggleSet: (lift: number, set: number, reps?: number) => void;
  onEditSet: (lift: number, set: number, change: { weight?: number; reps?: number }) => void;
  onFinisherChange: (change: Partial<Pick<GymFinisher, 'minutes' | 'workMinutes' | 'level' | 'floors' | 'effort' | 'pain'>>) => void;
  onFinish: () => void;
  /** Ticks the extra set ("+1 left"); with a change, edits its weight or reps. */
  onToggleExtraSet?: (lift: number, change?: { weight?: number; reps?: number }) => void;
  /** Ticks the fixed cool-down. */
  onToggleFixedFinisher?: () => void;
  /** Opens the live finisher wizard (stair finisher only). */
  onStartFinisher?: () => void;
  finisherStartLabel?: string;
  /** Opens "Set your training max" for a lift without one. */
  onSetTrainingMax?: (lift: number) => void;
  /** Unilateral lifts: ticks a set's left side (done first). */
  onToggleLeft?: (lift: number, set: number) => void;
  /** Cardio exercises (by index into `state.cardio`): log fields, Easy / Solid / Brutal, the walk's tick. */
  onCardioChange?: (index: number, change: GymCardioChange) => void;
  onCardioEffort?: (index: number, effort: Effort) => void;
  onTickCardio?: (index: number) => void;
  /** A cardio exercise's blank starting values chosen with no signal. */
  onCardioSettingsChosen?: (index: number, values: CardioSettingsValues) => void;
  /** Opens the live wizard for the stair climber. */
  onStartCardio?: (index: number) => void;
  cardioStartLabel?: string;
  /** Red readiness skipped the stair climber: keep it after all. */
  onKeepHardCardio?: () => void;
  /** Last time's sets by exercise id. */
  lastTime?: ReadonlyMap<string, LastSet[]>;
  /** How each exercise progresses, in one line, by exercise id. */
  moves?: ReadonlyMap<string, string | null>;
  /** Replaces an exercise for today; undo puts the planned one back, keep changes the plan too. */
  onReplace?: (lift: number, template: ExerciseTemplate) => void;
  onUndoReplace?: (lift: number) => void;
  onKeepReplacement?: (lift: number) => void;
  keeping?: boolean;
  onNote?: (lift: number, note: string) => void;
  /** Stories and tests: open with the AMRAP prompt or the Finish early dialog showing. */
  initialPrompt?: { lift: number; set: number } | null;
  initialConfirmEarly?: boolean;
  initialReplace?: number | null;
}

export function GymChecklist({
  state,
  rest,
  online,
  finishing,
  onTickDrill,
  onAllDrillsDone,
  onToggleSet,
  onEditSet,
  onFinisherChange,
  onFinish,
  onToggleExtraSet,
  onToggleFixedFinisher,
  onStartFinisher,
  finisherStartLabel,
  onSetTrainingMax,
  onToggleLeft,
  onCardioChange,
  onCardioEffort,
  onTickCardio,
  onCardioSettingsChosen,
  onStartCardio,
  cardioStartLabel,
  onKeepHardCardio,
  lastTime,
  moves,
  onReplace,
  onUndoReplace,
  onKeepReplacement,
  keeping = false,
  onNote,
  initialPrompt = null,
  initialConfirmEarly = false,
  initialReplace = null,
}: GymChecklistProps) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [confirmEarly, setConfirmEarly] = useState(initialConfirmEarly);
  const progress = progressOf(state);
  const blocks = liftBlocks(state);
  const current = currentSection(state, blocks);
  const [open, setOpen] = useState<{ key: SectionKey | null; current: SectionKey | null }>({ key: current, current });
  if (open.current !== current) setOpen({ key: current === null || staysOpen(open.key) ? open.key : current, current });
  const show = (key: SectionKey) => setOpen({ key, current });
  const [menu, setMenu] = useState<number | null>(null);
  const [replacing, setReplacing] = useState<number | null>(initialReplace);
  const minutes = useMinutesSince(progress.setsDone > 0 || progress.drillsDone > 0 ? state.startedAt : null);
  const promptLift = prompt ? state.lifts[prompt.lift] : null;
  const promptSet = prompt && promptLift ? promptLift.sets[prompt.set] : null;
  const skipped = [
    ...state.lifts.filter((l) => l.sets.every((s) => !s.done)).map((l) => l.name),
    ...state.cardio.filter((c) => !c.skipped && !isCardioDone(c)).map((c) => c.name),
    ...(state.finisher && !isFinisherLogged(state.finisher) ? [state.finisher.name] : []),
  ];
  const blocked = finishing || !progress.canFinish;
  const swapped = state.lifts.findIndex((l) => l.substitution && !l.substitution.kept);
  // "Cut to 85 · W3 Upper A" → "Upper A".
  const name = state.title.replace(/^.*· W\d+ /, '');

  return (
    <div className={cn('mx-auto max-w-2xl', rest.running && 'pb-24')}>
      <header className="sticky top-0 z-20 surface-bar px-4 pb-3" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="-ml-3 flex h-14 items-center gap-1">
          <Button asChild variant="ghost" size="icon" className="size-11 shrink-0 text-foreground">
            <Link to="/today">
              <ChevronDown className="!size-6" aria-hidden="true" />
              <span className="sr-only">Leave, your sets are kept</span>
            </Link>
          </Button>
          <h1 className="min-w-0 flex-1 truncate text-[1.0625rem] font-semibold">
            {name}
            {minutes !== null && <span className="text-sm font-normal text-muted-foreground"> · {minutes} min</span>}
          </h1>
          <Button
            type="button"
            size="sm"
            variant={current === null ? 'default' : 'tinted'}
            className="shrink-0 rounded-full"
            onClick={() => (current === null ? onFinish() : setConfirmEarly(true))}
            disabled={blocked}
            data-testid={current === null ? 'gym-finish' : 'gym-finish-early'}
          >
            {finishing ? 'Finishing…' : 'Finish'}
          </Button>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {state.lifts.flatMap((l, li) =>
            l.sets.map((set, si) => <span key={`${li}-${si}`} className={cn('h-1.5 min-w-0 flex-1 rounded-full', set.done ? 'bg-success' : 'bg-foreground/10')} />)
          )}
        </div>
        <p className="sr-only" aria-live="polite" data-testid="gym-progress">
          {progress.setsDone} of {progress.setsTotal} sets done
        </p>
      </header>

      <main className="space-y-3 px-4 pb-10 pt-1">
        {!online && (
          <p className="flex items-center gap-2 rounded-xl bg-foreground/[0.06] p-3 text-sm" data-testid="gym-offline">
            <WifiOff className="size-4 shrink-0" aria-hidden="true" />
            Offline. Every set is saved on this phone, and Finish sends them when you are back online.
          </p>
        )}
        {progress.needsTrainingMax.length > 0 && (
          <p className="rounded-xl bg-foreground/[0.06] p-3 text-sm" role="alert" data-testid="gym-needs-tm">
            Set your training max for {progress.needsTrainingMax.join(' and ')} before finishing, or untick its sets to leave it out.
          </p>
        )}
        {swapped >= 0 && onUndoReplace && (
          <ReplacedBanner
            name={state.lifts[swapped].name}
            canUndo={canReplace(state.lifts[swapped])}
            keeping={keeping}
            onUndo={() => onUndoReplace(swapped)}
            onKeep={online && onKeepReplacement ? () => onKeepReplacement(swapped) : undefined}
          />
        )}

        {state.drills.length > 0 &&
          (open.key === 'warm-up' ? (
            <WarmUpSection drills={state.drills} onTick={onTickDrill} onAllDone={onAllDrillsDone} />
          ) : (
            <CollapsedSection
              title="Warm-up"
              detail={`${progress.drillsDone} of ${state.drills.length} drills done`}
              done={progress.drillsDone === state.drills.length}
              onOpen={() => show('warm-up')}
              testId="open-warm-up"
            />
          ))}

        {blocks.map((block) => {
          const first = block.lifts[0];
          const key: SectionKey = `lift-${first}`;
          if (open.key !== key) {
            const single = block.lifts.length === 1;
            return (
              <CollapsedSection
                key={state.lifts[first].exerciseId}
                title={block.lifts.map((l) => state.lifts[l].name).join(' + ')}
                detail={single ? liftSummary(state.lifts[first]) : `Superset · ${Math.max(...block.lifts.map((l) => state.lifts[l].sets.length))} rounds`}
                done={isBlockDone(state, block)}
                onOpen={() => show(key)}
                testId={`open-lift-${first}`}
              />
            );
          }
          return (
            <GymBlockCard
              key={state.lifts[first].exerciseId}
              block={block}
              lifts={state.lifts}
              lastTime={lastTime}
              moves={moves}
              onToggleSet={(l, s) => onToggleSet(l, s)}
              onAmrap={(l, s) => setPrompt({ lift: l, set: s })}
              onEditSet={onEditSet}
              onToggleExtraSet={onToggleExtraSet}
              onSetTrainingMax={onSetTrainingMax}
              onToggleLeft={onToggleLeft}
              onMenu={onReplace ? setMenu : undefined}
            />
          );
        })}

        {state.cardio.map((item, i) => {
          const key: SectionKey = `cardio-${i}`;
          if (open.key !== key) {
            return (
              <CollapsedSection
                key={item.exerciseId}
                title={item.name}
                detail={item.skipped ? 'Skipped for recovery today' : item.block.text}
                done={isCardioDone(item)}
                onOpen={() => show(key)}
                testId={`open-${key}`}
              />
            );
          }
          return (
            <GymCardioCard
              key={item.exerciseId}
              item={item}
              workoutId={state.workoutId}
              onChange={(change) => onCardioChange?.(i, change)}
              onEffort={(effort) => onCardioEffort?.(i, effort)}
              onTick={() => onTickCardio?.(i)}
              onStart={onStartCardio ? () => onStartCardio(i) : undefined}
              startLabel={cardioStartLabel}
              onKeep={onKeepHardCardio}
              onSettingsChosen={(values) => onCardioSettingsChosen?.(i, values)}
            />
          );
        })}

        {state.finisher &&
          (open.key !== 'finisher' ? (
            <CollapsedSection
              title={state.finisher.fixed ? 'Cool-down' : state.finisher.name}
              detail={state.finisher.prescription}
              done={isFinisherLogged(state.finisher)}
              onOpen={() => show('finisher')}
              testId="open-finisher"
            />
          ) : state.finisher.fixed ? (
            <FixedFinisherCard finisher={state.finisher} onToggle={() => onToggleFixedFinisher?.()} />
          ) : (
            <FinisherCard finisher={state.finisher} onChange={onFinisherChange} onStart={onStartFinisher} startLabel={finisherStartLabel} />
          ))}

        {current === null && (
          <Button type="button" size="lg" className="w-full" onClick={onFinish} disabled={blocked}>
            {finishing ? 'Finishing…' : 'Finish workout'}
          </Button>
        )}
      </main>

      {rest.running && <RestTimerBar remaining={rest.remaining} total={rest.total} onAdjust={rest.onAdjust} onSkip={rest.onSkip} />}

      {prompt && promptLift && promptSet && (
        <AmrapPrompt
          exerciseName={promptLift.name}
          weightLabel={promptLift.trainingMaxPending && promptSet.weight === 0 ? 'a weight to be set' : formatWeight(promptSet.weight, promptLift.unit)}
          targetReps={promptSet.plannedReps}
          lastReps={lastTime?.get(promptLift.exerciseId)?.find((s) => s.wasAmrap)?.reps}
          onCancel={() => setPrompt(null)}
          onSubmit={(reps) => {
            onToggleSet(prompt.lift, prompt.set, reps);
            setPrompt(null);
          }}
        />
      )}

      {menu !== null && state.lifts[menu] && (
        <LiftMenu
          lift={state.lifts[menu]}
          onReplace={() => {
            setReplacing(menu);
            setMenu(null);
          }}
          onUndoReplace={() => {
            onUndoReplace?.(menu);
            setMenu(null);
          }}
          onTrainingMax={
            onSetTrainingMax && state.lifts[menu].progressionType === 'Linear' && !state.lifts[menu].substitution
              ? () => {
                  onSetTrainingMax(menu);
                  setMenu(null);
                }
              : undefined
          }
          onNote={(note) => onNote?.(menu, note)}
          onClose={() => setMenu(null)}
        />
      )}

      {replacing !== null && state.lifts[replacing] && (
        <ReplaceExerciseSheet
          name={state.lifts[replacing].name}
          onPick={(template) => {
            onReplace?.(replacing, template);
            setReplacing(null);
          }}
          onClose={() => setReplacing(null)}
        />
      )}

      {confirmEarly && (
        <FinishEarlyDialog
          skipped={skipped}
          setsLeft={progress.setsTotal - progress.setsDone}
          onCancel={() => setConfirmEarly(false)}
          onConfirm={() => {
            setConfirmEarly(false);
            onFinish();
          }}
        />
      )}
    </div>
  );
}
