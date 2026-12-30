import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import type { CycleSessionDto } from '@/api/workouts';
import { setsAndWeight } from '@/features/train/week';
import type { MobilityRoutineDto } from '@/types/mobility';

/** What is in a session that comes later, without leaving Today. */
export function SessionPreviewSheet({ session, warmUp, before, onClose }: { session: CycleSessionDto; warmUp: MobilityRoutineDto | null; before: string | null; onClose: () => void }) {
  const { plan } = session;
  return (
    <Sheet title={session.label} description={`Week ${session.week} · Session ${session.position}${session.isDeloadWeek ? ' · Deload' : ''}`} onClose={onClose} testId="session-preview">
      <ListGroup>
        {warmUp && <ListRow label="Warm-up" description={warmUp.drills.map((d) => d.name).slice(0, 3).join(', ') || warmUp.name} />}
        {plan.exercises.map((e) => {
          const { sets, weight } = setsAndWeight(e);
          return <ListRow key={e.exerciseId} label={e.name} description={sets} value={weight ?? undefined} />;
        })}
        {plan.cardio && <ListRow label={plan.cardio.name} description={plan.cardio.prescription} />}
      </ListGroup>
      {before && <p className="px-1 text-sm text-muted-foreground">Weights can still change when you finish {before}.</p>}
      <Button type="button" variant="outline" className="w-full" onClick={onClose}>
        Close
      </Button>
    </Sheet>
  );
}
