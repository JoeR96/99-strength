/** "Also today": the cardio that is not part of a lift, and the mobility for today, each with its one action. */

import { Link } from 'react-router-dom';
import { Check, Dumbbell, Footprints, Play, StretchHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { routineMinutes } from '@/features/routines/routinePlayer';
import { ListGroup } from '@/components/ui/list-group';
import type { CardioTrackDto } from '@/types/cardioTracks';
import { MobilityRoutineKind, type MobilityRoutineDto } from '@/types/mobility';

export interface AlsoTodayProps {
  tracks: { track: CardioTrackDto; done: boolean }[];
  routines: { routine: MobilityRoutineDto; done: boolean }[];
  onLog: (track: CardioTrackDto) => void;
}

function Row({ icon, name, detail, done, children }: { icon: ReactNode; name: string; detail: string; done: boolean; children: ReactNode }) {
  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-2">
      <span className="text-muted-foreground [&_svg]:size-5" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name}</span>
        <span className="block text-sm text-muted-foreground">{detail}</span>
      </span>
      {done ? (
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success text-success-foreground">
          <Check className="size-5" aria-hidden="true" />
          <span className="sr-only">Done</span>
        </span>
      ) : (
        children
      )}
    </li>
  );
}

export function AlsoToday({ tracks, routines, onLog }: AlsoTodayProps) {
  if (tracks.length === 0 && routines.length === 0) return null;
  return (
    <ListGroup label="Also today">
      {tracks.map(({ track, done }) => (
        <Row key={track.id} icon={<Footprints />} name={track.name} detail={track.prescription.title} done={done}>
          <Button type="button" variant="tinted" size="sm" className="shrink-0 rounded-full" onClick={() => onLog(track)}>
            Log <span className="sr-only">{track.name}</span>
          </Button>
        </Row>
      ))}
      {routines.map(({ routine, done }) => (
        <Row key={routine.id} icon={routine.kind === MobilityRoutineKind.HomeWorkout ? <Dumbbell /> : <StretchHorizontal />} name={routine.name} detail={`${routineMinutes(routine)} min`} done={done}>
          <Button asChild variant="tinted" size="sm" className="shrink-0 rounded-full">
            <Link to={`/routines/${routine.id}/play`}>
              <Play aria-hidden="true" />
              Play <span className="sr-only">{routine.name}</span>
            </Link>
          </Button>
        </Row>
      ))}
    </ListGroup>
  );
}
