/**
 * One routine (`/routines/:id`): its drills with dose and cues, how its levels are going, and Play. A drill
 * with an easier, harder or standing version opens them in a sheet.
 */

import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ExternalLink, Pencil, Play } from 'lucide-react';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useMobilityRoutine } from '@/hooks/useMobilityRoutines';
import { MobilityRoutineKind, routineKindLabel, type MobilityDrillDto } from '@/types/mobility';
import { levelLabel, levelNeighbours, shortDose } from './drillLevels';
import { RoutineProgress } from './RoutineProgress';
import { currentLevel, estimateMinutes } from './routinePlayer';

function drillLine(drill: MobilityDrillDto): string {
  const level = currentLevel(drill);
  const dose = `${shortDose(drill.sets, drill.dose)}${drill.perSide ? ' each side' : ''}`;
  return [level && levelLabel(level), dose, level?.cues ?? drill.cues].filter(Boolean).join(' · ');
}

function VersionsSheet({ drill, onClose }: { drill: MobilityDrillDto; onClose: () => void }) {
  const { easier, harder } = levelNeighbours(drill);
  return (
    <Sheet title={drill.name} description={drillLine(drill)} onClose={onClose}>
      <ListGroup>
        {easier && <ListRow label="Easier" description={`${levelLabel(easier)} · ${shortDose(easier.sets, easier.dose)}`} />}
        {harder && <ListRow label="Harder" description={`${levelLabel(harder)} · ${shortDose(harder.sets, harder.dose)}`} />}
        {drill.standingAlternative && <ListRow label="Standing" description={drill.standingAlternative} />}
      </ListGroup>
    </Sheet>
  );
}

export function RoutineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { routine, isLoading, isError, refetch } = useMobilityRoutine(id);
  const [open, setOpen] = useState<MobilityDrillDto | null>(null);

  if (!isLoading && !isError && !routine) return <Navigate to="/train" replace />;

  return (
    <SubPage
      title={routine?.name ?? 'Routine'}
      backTo="/train"
      action={
        routine && (
          <Button asChild variant="ghost" size="icon" className="size-11 rounded-full text-foreground">
            <Link to={`/routines/${routine.id}/edit`} aria-label="Edit routine">
              <Pencil className="size-5" aria-hidden="true" />
            </Link>
          </Button>
        )
      }
      footer={
        routine && (
          <Button asChild size="lg" className="w-full">
            <Link to={`/routines/${routine.id}/play`}>
              <Play aria-hidden="true" />
              Play
            </Link>
          </Button>
        )
      }
    >
      {isLoading && <div className="h-60 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {isError && (
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p>Couldn't load this routine.</p>
          <Button variant="outline" className="h-11" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}
      {routine && (
        <>
          <p className="px-1 text-sm text-muted-foreground">
            {routineKindLabel[routine.kind ?? MobilityRoutineKind.Stretch]} · about {routine.kind === MobilityRoutineKind.FollowAlong ? routine.targetMinutes : estimateMinutes(routine)} min
          </p>
          {routine.followAlongUrl && (
            <Button asChild variant="outline" className="w-full">
              <a href={routine.followAlongUrl} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden="true" />
                Open the video
              </a>
            </Button>
          )}
          {routine.drills.length > 0 && (
            <ListGroup>
              {routine.drills.map((drill) => {
                const { easier, harder } = levelNeighbours(drill);
                const more = easier || harder || drill.standingAlternative;
                return <ListRow key={drill.name} label={drill.name} description={drillLine(drill)} onClick={more ? () => setOpen(drill) : undefined} />;
              })}
            </ListGroup>
          )}
          <RoutineProgress routine={routine} />
        </>
      )}
      {open && <VersionsSheet drill={open} onClose={() => setOpen(null)} />}
    </SubPage>
  );
}
