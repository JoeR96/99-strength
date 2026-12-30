/**
 * You → Warm-ups and finishers: a row with the current warm-up, opening a sheet where, for each lift slot in the active plan's schedule, you pick the warm-up routine
 * (default "Mobility A") and an optional finisher (a cardio protocol). Saving replaces the schedule
 * with the same slots and the new choices.
 */

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useActivePlan } from '@/hooks/usePlan';
import { useMobilityRoutines } from '@/hooks/useMobilityRoutines';
import { useCardioProtocols, useUpdateSchedule } from '@/hooks/useGymSession';
import { SessionKind, type FixedFinisherDto, type ScheduledSessionDto, type TrainingPlanDto } from '@/types/plan';
import { useCardioTracks } from '@/hooks/useCardioTracks';

/** The fixed cool-down choice: logged as cardio after the lifts, no track or protocol. */
const TREADMILL_VALUE = 'fixed:treadmill-10';
const TREADMILL_COOL_DOWN: FixedFinisherDto = { kind: 'Treadmill', minutes: 10, notes: 'Easy incline' };

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SELECT = 'mt-1 h-12 w-full rounded-md border border-border bg-muted/50 px-3 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-primary';

const DEFAULT_WARM_UP = 'Mobility A';

/** Hidden without a plan: there are no lifting days to set. */
export function GymSessionRow() {
  const { data: plan } = useActivePlan();
  const routines = useMobilityRoutines();
  const [open, setOpen] = useState(false);
  const lifts = (plan?.schedule ?? []).filter((s) => s.kind === SessionKind.Lift);
  if (!plan || lifts.length === 0) return null;

  const names = new Set(lifts.map((s) => (s.warmUpRoutineId ? routines.data?.find((r) => r.id === s.warmUpRoutineId)?.name : DEFAULT_WARM_UP)));
  const [only] = names;
  return (
    <>
      <ListRow label="Warm-ups and finishers" value={names.size > 1 ? 'Varies by day' : only} onClick={() => setOpen(true)} />
      {open && <GymSessionSheet plan={plan} onClose={() => setOpen(false)} />}
    </>
  );
}

function GymSessionSheet({ plan, onClose }: { plan: TrainingPlanDto; onClose: () => void }) {
  const routines = useMobilityRoutines();
  const protocols = useCardioProtocols(true);
  const tracks = useCardioTracks();
  const save = useUpdateSchedule();
  // Unsaved choices per schedule index, laid over the plan's schedule.
  const [edits, setEdits] = useState<Record<number, Partial<ScheduledSessionDto>>>({});
  const schedule = useMemo(() => plan.schedule.map((s, i) => ({ ...s, ...edits[i] })), [plan, edits]);

  const lifts = useMemo(() => schedule.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === SessionKind.Lift), [schedule]);

  const change = (index: number, patch: Partial<ScheduledSessionDto>) =>
    setEdits((current) => ({ ...current, [index]: { ...current[index], ...patch } }));

  const dirty = JSON.stringify(schedule) !== JSON.stringify(plan.schedule);

  return (
    <Sheet title="Warm-ups and finishers" description="What gym mode puts before and after each lifting day." onClose={onClose} testId="gym-session-sheet">
        {lifts.map(({ s, i }) => (
          <fieldset key={`${s.day}-${s.label}-${i}`} className="rounded-xl border border-border p-3">
            <legend className="px-1 font-medium text-foreground">
              {DAY[s.day]}: {s.label}
            </legend>
            <div className="grid gap-3 min-[480px]:grid-cols-2">
              <div>
                <Label htmlFor={`warm-up-${i}`}>Warm-up</Label>
                <select id={`warm-up-${i}`} className={SELECT} value={s.warmUpRoutineId ?? ''} onChange={(e) => change(i, { warmUpRoutineId: e.target.value || null })}>
                  <option value="">{DEFAULT_WARM_UP} (default)</option>
                  {(routines.data ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor={`finisher-${i}`}>Finisher</Label>
                <select
                  id={`finisher-${i}`}
                  className={SELECT}
                  value={
                    s.finisherFixed
                      ? TREADMILL_VALUE
                      : s.finisherCardioTrackId
                        ? `track:${s.finisherCardioTrackId}`
                        : (s.finisherCardioProtocolId ?? '')
                  }
                  onChange={(e) => {
                    const value = e.target.value;
                    change(
                      i,
                      value === TREADMILL_VALUE
                        ? { finisherFixed: TREADMILL_COOL_DOWN, finisherCardioTrackId: null, finisherCardioProtocolId: null }
                        : value.startsWith('track:')
                          ? { finisherCardioTrackId: value.slice(6), finisherCardioProtocolId: null, finisherFixed: null }
                          : { finisherCardioProtocolId: value || null, finisherCardioTrackId: null, finisherFixed: null }
                    );
                  }}
                >
                  <option value="">None</option>
                  <option value={TREADMILL_VALUE}>Treadmill, easy incline, 10 min</option>
                  {(tracks.data ?? []).map((t) => (
                    <option key={t.id} value={`track:${t.id}`}>
                      {t.name} (track)
                    </option>
                  ))}
                  {(protocols.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>
        ))}
        <Button
          className="h-12 w-full"
          disabled={!dirty || save.isPending}
          onClick={() =>
            save.mutate(
              { planId: plan.id, schedule },
              {
                onSuccess: () => {
                  toast.success('Warm-ups and finishers saved');
                  onClose();
                },
                onError: () => toast.error('Could not save the schedule') }
            )
          }
        >
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
    </Sheet>
  );
}
