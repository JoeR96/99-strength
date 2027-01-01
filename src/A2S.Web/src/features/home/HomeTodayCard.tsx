/** Today's home session: what is suggested tonight with Start, or that one is done. */

import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primeAudio } from '@/features/routines/playerEffects';
import { primeVoice } from '@/features/routines/playerVoice';
import { routineMinutes } from '@/features/routines/routinePlayer';
import { useHomeHistory, useHomeSessions } from '@/hooks/useHomeSessions';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { useMobilityChecks } from '@/hooks/useMobilityChecks';
import { checkIsDue } from './mobilityChecks';
import { useLocalToday } from '@/hooks/useLocalToday';
import type { HomeSessionKey, MobilityRoutineDto } from '@/types/mobility';
import { drillInfo } from './drills';
import { ExercisePicture } from './ExercisePicture';
import { suggestSession } from './homeSessions';

const WHY: Record<HomeSessionKey, string> = {
  pelvis: 'For a level, tucked pelvis and your left side.',
  posture: 'For your head position and upper back.',
  whole: 'A bit of everything, with hamstrings and calves.',
};
const HERO: Record<HomeSessionKey, string> = { pelvis: 'Bridge hold', posture: 'Puppy pose', whole: 'Half-kneeling hip flexor' };

/** One row, only while the four-weekly check is due. */
export function CheckDueRow() {
  const today = useLocalToday();
  const checks = useMobilityChecks();
  if (!checks.data || !checkIsDue(checks.data, today)) return null;
  return (
    <ListGroup>
      <ListRow label={checks.data.length ? 'Mobility check is due' : 'Do your first mobility check'} description="5 measurements, about 6 min" to="/mobility-check" />
    </ListGroup>
  );
}

export function HomeTodayCard({ scheduled }: { scheduled: MobilityRoutineDto[] }) {
  const today = useLocalToday();
  const { routines } = useHomeSessions();
  const history = useHomeHistory();
  const logs = history.data ?? [];
  const key = suggestSession(scheduled, routines, logs, today);
  const session = routines.find((r) => r.homeSession === key);
  if (!session || history.isLoading) return null;

  const done = logs.filter((l) => l.date === today);
  if (done.length > 0) {
    const minutes = done.reduce((n, l) => n + (l.minutes ?? 0), 0);
    return (
      <Link to="/home-session" className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-2 transition-colors hover:bg-foreground/[0.04]" data-testid="home-done">
        <span className="min-w-0 flex-1">
          <span className="block truncate">{done.map((l) => l.routineName ?? 'Home session').join(', ')}</span>
          <span className="block text-sm text-muted-foreground">{minutes} min at home today</span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success text-success-foreground">
          <Check className="size-5" aria-hidden="true" />
          <span className="sr-only">Done</span>
        </span>
      </Link>
    );
  }

  const hero = drillInfo(HERO[key]);
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4" aria-labelledby="home-today" data-testid="home-today">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Tonight at home</p>
          <h2 id="home-today" className="mt-0.5 text-xl font-semibold">
            {session.name}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {routineMinutes(session)} min, {session.drills.length} exercises
          </p>
          <p className="mt-2 text-sm">{WHY[key]}</p>
        </div>
        {hero && <ExercisePicture src={hero.pictures?.[0]} figure={hero.figure} className="size-24" />}
      </div>
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <Button asChild>
          <Link
            to={`/routines/${session.id}/play`}
            onClick={() => {
              primeAudio();
              primeVoice();
            }}
          >
            Start <span className="sr-only">{session.name}</span>
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`/home-session?focus=${key}`}>
            Change <span className="sr-only">home session</span>
          </Link>
        </Button>
      </div>
    </section>
  );
}
