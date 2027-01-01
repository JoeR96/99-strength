/**
 * After a routine: the minutes, what it added to the week, and "Did anything strain?". Done saves how the drills
 * felt (everything not tapped was clean), then shows what changes next time, if anything does.
 */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { AreaBars } from '@/features/home/AreaBars';
import { areaTotals, postureAreas, stretchAreas } from '@/features/home/homeSessions';
import { useHomeHistory } from '@/hooks/useHomeSessions';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useRecordDrillFeedback } from '@/hooks/useMobilityRoutines';
import { weekStartLocal } from '@/lib/localDate';
import { cn } from '@/lib/utils';
import { DrillOutcome, type DrillWorkDto, type MobilityRoutineDto } from '@/types/mobility';
import { defaultFeedback, drillsToRate, nextTimeLines } from './drillLevels';
import { LevelSuggestionPrompt } from './RoutineProgress';

interface RoutineFinishProps {
  routine: MobilityRoutineDto;
  ticks: boolean[];
  minutes: number;
  work: DrillWorkDto[];
  /** "Logged", "Saving…" or what went wrong. */
  status: string;
  /** Made when the player opened, so a replayed save counts once. */
  sessionKey: string;
  onClose: () => void;
}

export function RoutineFinish({ routine, ticks, minutes, work, status, sessionKey, onClose }: RoutineFinishProps) {
  const weekStart = weekStartLocal(useLocalToday());
  const history = useHomeHistory();
  // The week as it was when the session ended: once saved, the refreshed history has today's work in it too.
  const [earlier] = useState(() => (history.data ?? []).filter((l) => l.date >= weekStart));
  const before = areaTotals(earlier.flatMap((l) => l.work ?? []));
  const added = areaTotals(work);
  const stretched = Object.keys(added.stretch).length > 0;
  const trained = Object.keys(added.posture).length > 0;

  const rate = drillsToRate(routine, ticks);
  const [strained, setStrained] = useState<string[]>([]);
  const [lines, setLines] = useState<string[] | null>(null);
  const record = useRecordDrillFeedback();
  const toggle = (name: string) => setStrained((s) => (s.includes(name) ? s.filter((n) => n !== name) : [...s, name]));

  const save = () => {
    if (rate.length === 0 || lines) return onClose();
    const feedback = defaultFeedback(routine, ticks).map((f) => (strained.includes(f.drillName) ? { ...f, outcome: DrillOutcome.Strained } : f));
    record.mutate(
      { id: routine.id, request: { sessionKey, feedback }, label: routine.name },
      {
        onSuccess: (outcome) => {
          const next = outcome.queued ? [] : nextTimeLines(outcome.data.routine, outcome.data.changes);
          if (next.length > 0) setLines(next);
          else onClose();
        },
        onError: () => toast.error("Couldn't save how it felt. Try again."),
      }
    );
  };

  return (
    <>
      <main className="mx-auto w-full max-w-md flex-1 space-y-4 overflow-y-auto px-4 pb-4 pt-6">
        <div>
          <h1 className="text-hero">{ticks.some(Boolean) ? `${minutes} min done` : 'Nothing done yet'}</h1>
          <p className="mt-1 text-muted-foreground" role="status">
            {status}
          </p>
        </div>

        {lines ? (
          <section aria-labelledby="next-time-heading" className="space-y-2 rounded-xl border border-border bg-card p-4" data-testid="next-time">
            <h2 id="next-time-heading" className="text-lg font-semibold">
              What changes next time
            </h2>
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
            {/* `routine` is the live cached routine, so an answered suggestion disappears. */}
            {routine.drills.map((d) => (
              <LevelSuggestionPrompt key={d.name} routineId={routine.id} drill={d} />
            ))}
          </section>
        ) : (
          <>
            {(stretched || trained) && (
              <section className="space-y-3 rounded-xl border border-border bg-card p-4">
                {stretched && (
                  <>
                    <h2 className="text-lg font-semibold">Stretching this week, a side</h2>
                    <AreaBars areas={stretchAreas} before={before.stretch} added={added.stretch} unit="min" />
                  </>
                )}
                {trained && (
                  <>
                    <h2 className="text-lg font-semibold">Posture work this week</h2>
                    <AreaBars areas={postureAreas} before={before.posture} added={added.posture} unit="sets" />
                  </>
                )}
                <p className="text-sm text-muted-foreground">The lighter part is from today.</p>
              </section>
            )}
            {rate.length > 0 && (
              <section aria-labelledby="strain-heading" className="rounded-xl border border-border bg-card p-4" data-testid="drill-feedback">
                <h2 id="strain-heading" className="text-lg font-semibold">
                  Did anything strain?
                </h2>
                <p className="mb-3 mt-1 text-sm text-muted-foreground">Tap it and it gets easier next time. Leave the rest.</p>
                <div className="flex flex-wrap gap-2">
                  {rate.map((d) => (
                    <button
                      key={d.name}
                      type="button"
                      aria-pressed={strained.includes(d.name)}
                      onClick={() => toggle(d.name)}
                      className={cn(
                        'min-h-11 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        strained.includes(d.name) ? 'bg-warning text-warning-foreground' : 'bg-foreground/10 text-foreground'
                      )}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
      <footer className="mx-auto w-full max-w-md px-4 pb-2 pt-3">
        <Button type="button" size="lg" className="w-full" onClick={save} disabled={record.isPending} data-testid="save-feedback">
          {record.isPending ? 'Saving…' : 'Done'}
        </Button>
      </footer>
    </>
  );
}
