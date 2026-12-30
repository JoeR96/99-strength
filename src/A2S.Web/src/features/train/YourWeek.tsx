/** Train → Your week: which days have gym, cardio, and mobility or home workouts. Tap a day to change it. */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeftRight, Dumbbell, Footprints, Plus, StretchHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useCardioTracks } from '@/hooks/useCardioTracks';
import { useUpdateSchedule } from '@/hooks/useGymSession';
import { useMobilityRoutines } from '@/hooks/useMobilityRoutines';
import { useActivePlan } from '@/hooks/usePlan';
import { CardioTrackStatus } from '@/types/cardioTracks';
import { SessionKind, type DayOfWeek, type TrainingPlanDto } from '@/types/plan';
import { addRoutine, addTrack, DAY_NAME, moveSession, removeSession, sessionsOn, WEEK_DAYS, weekCounts } from './weekSchedule';

const ICON = { [SessionKind.Rest]: null, [SessionKind.Lift]: <Dumbbell />, [SessionKind.Cardio]: <Footprints />, [SessionKind.Mobility]: <StretchHorizontal /> };

export function YourWeekRow() {
  const { data: plan } = useActivePlan();
  const [open, setOpen] = useState(false);
  if (!plan) return null;
  return (
    <>
      <ListGroup>
        <ListRow label="Your week" description={weekCounts(plan.schedule)} onClick={() => setOpen(true)} />
      </ListGroup>
      {open && <YourWeekSheet plan={plan} onClose={() => setOpen(false)} />}
    </>
  );
}

function YourWeekSheet({ plan, onClose }: { plan: TrainingPlanDto; onClose: () => void }) {
  const [schedule, setSchedule] = useState(plan.schedule);
  const [day, setDay] = useState<DayOfWeek | null>(null);
  const tracks = useCardioTracks().data ?? [];
  const routines = useMobilityRoutines().data ?? [];
  const save = useUpdateSchedule();

  if (day !== null) {
    const here = sessionsOn(schedule, day);
    const lifts = schedule.filter((s) => s.kind === SessionKind.Lift && s.day !== day);
    const newTracks = tracks.filter((t) => t.status !== CardioTrackStatus.Completed && !here.some((s) => s.cardioTrackId === t.id));
    const newRoutines = routines.filter((r) => !here.some((s) => s.mobilityRoutineId === r.id));
    return (
      <Sheet title={DAY_NAME[day]} onClose={() => setDay(null)} testId="week-day">
        <ListGroup label="Planned">
          {here.length === 0 && <ListRow label={<span className="text-muted-foreground">Rest day</span>} />}
          {here.map((s, i) => (
            <ListRow
              key={i}
              icon={ICON[s.kind]}
              label={s.label}
              trailing={
                s.kind !== SessionKind.Lift && (
                  <Button type="button" variant="ghost" size="icon" className="-my-3 -mr-3 size-11 rounded-full" onClick={() => setSchedule(removeSession(schedule, s))} aria-label={`Remove ${s.label}`}>
                    <X className="size-5" aria-hidden="true" />
                  </Button>
                )
              }
            />
          ))}
        </ListGroup>
        {newTracks.length + newRoutines.length > 0 && (
          <ListGroup label="Add">
            {newTracks.map((t) => (
              <ListRow key={t.id} icon={ICON[SessionKind.Cardio]} label={t.name} trailing={<Plus aria-hidden="true" className="size-5 text-primary" />} onClick={() => setSchedule(addTrack(schedule, day, t))} />
            ))}
            {newRoutines.map((r) => (
              <ListRow key={r.id} icon={ICON[SessionKind.Mobility]} label={r.name} trailing={<Plus aria-hidden="true" className="size-5 text-primary" />} onClick={() => setSchedule(addRoutine(schedule, day, r))} />
            ))}
          </ListGroup>
        )}
        {lifts.length > 0 && (
          <ListGroup label="Move here">
            {lifts.map((s) => (
              <ListRow
                key={s.liftDay}
                icon={ICON[SessionKind.Lift]}
                label={s.label}
                description={`Now on ${DAY_NAME[s.day]}`}
                trailing={<ArrowLeftRight aria-hidden="true" className="size-5 text-primary" />}
                onClick={() => setSchedule(moveSession(schedule, s, day))}
              />
            ))}
          </ListGroup>
        )}
        <Button className="h-12 w-full" onClick={() => setDay(null)}>
          Back to the week
        </Button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Your week" description={weekCounts(schedule)} onClose={onClose} testId="your-week">
      <ListGroup>
        {WEEK_DAYS.map((d) => (
          <ListRow key={d} label={DAY_NAME[d]} description={sessionsOn(schedule, d).map((s) => s.label).join(' · ') || 'Rest'} onClick={() => setDay(d)} />
        ))}
      </ListGroup>
      <Button
        className="h-12 w-full"
        disabled={schedule === plan.schedule || save.isPending}
        onClick={() =>
          save.mutate(
            { planId: plan.id, schedule },
            {
              onSuccess: ({ warnings }) => {
                toast.success('Week saved');
                warnings?.forEach((w) => toast(w.message, { duration: 8000 }));
                onClose();
              },
              onError: () => toast.error('Could not save your week. Check your connection and try again.'),
            }
          )
        }
      >
        {save.isPending ? 'Saving…' : 'Save'}
      </Button>
    </Sheet>
  );
}
