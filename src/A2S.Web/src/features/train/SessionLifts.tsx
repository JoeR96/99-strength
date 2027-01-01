/** A session's lifts with their pictures, under a body map of what they work. Tapping a picture shows that lift alone. */

import { Link } from 'react-router-dom';
import type { PlannedExerciseDto } from '@/api/workouts';
import { WorkedMap } from '@/features/home/BodyMap';
import { capitalise, combine, listing, muscleName } from '@/features/home/muscles';
import { useMusclesWorked } from '@/hooks/useTrainingHistory';
import { shortExerciseName } from '@/lib/exerciseNames';
import { cn } from '@/lib/utils';
import { liftPicture } from './liftPictures';
import { liftWorks } from './muscleSets';
import { setsAndWeight } from './week';

/** What each of these lifts works. Empty while loading, offline, or when the library knows none of them. */
function useWorked(exercises: PlannedExerciseDto[]) {
  const { data } = useMusclesWorked();
  const byId = new Map((data?.lifts ?? []).map((l) => [l.exerciseId, liftWorks(l)]));
  return new Map(exercises.flatMap((e) => (byId.get(e.exerciseId)?.main.length ? [[e.exerciseId, byId.get(e.exerciseId)!] as const] : [])));
}

export function SessionMap({ exercises, picked }: { exercises: PlannedExerciseDto[]; picked: string | null }) {
  const worked = useWorked(exercises);
  if (worked.size === 0) return null;
  const one = picked ? worked.get(picked) : undefined;
  const shown = one ?? combine([...worked.values()]);
  const name = exercises.find((e) => e.exerciseId === picked)?.name;
  return (
    <section className="flex items-center gap-4 rounded-xl border border-border bg-card p-4" aria-label="Muscles worked">
      <WorkedMap worked={shown} decorative className="w-36 shrink-0" />
      <div className="min-w-0 space-y-1" aria-live="polite">
        <p className="font-semibold">{one && name ? shortExerciseName(name) : 'Whole session'}</p>
        <p className="text-sm">{capitalise(listing(shown.main.map(muscleName)))}</p>
        {shown.helps.length > 0 && <p className="text-sm text-muted-foreground">Helps: {listing(shown.helps.map(muscleName))}</p>}
      </div>
    </section>
  );
}

function Lift({ exercise, moves, picked, onPick, canPick }: { exercise: PlannedExerciseDto; /** How it progresses, in one line. */ moves?: string | null; picked: boolean; onPick: () => void; canPick: boolean }) {
  const { sets, weight } = setsAndWeight(exercise);
  const picture = liftPicture(exercise.name);
  return (
    <li className="flex items-center">
      {picture && (
        <button
          type="button"
          aria-pressed={picked}
          aria-label={`Muscles for ${exercise.name}`}
          onClick={onPick}
          disabled={!canPick}
          className={cn(
            'ml-3 size-14 shrink-0 overflow-hidden rounded-xl bg-[#daf1fb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            picked && 'ring-2 ring-primary'
          )}
        >
          <img src={picture} alt="" loading="lazy" className="size-full object-cover" />
        </button>
      )}
      <Link
        to={`/train/exercise/${exercise.exerciseId}`}
        className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 px-4 py-3 transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2">{exercise.name}</span>
          <span className="block text-sm text-muted-foreground">{sets}</span>
          {moves && <span className="block text-sm text-muted-foreground">{moves}</span>}
        </span>
        {weight && <span className="shrink-0 text-sm text-muted-foreground">{weight}</span>}
      </Link>
    </li>
  );
}

/** The rows, for inside a `ListGroup`. */
export function SessionLifts({ exercises, moves, picked, onPick }: { exercises: PlannedExerciseDto[]; moves: ReadonlyMap<string, string | null>; picked: string | null; onPick: (id: string | null) => void }) {
  const worked = useWorked(exercises);
  return exercises.map((e) => (
    <Lift key={e.exerciseId} exercise={e} moves={moves.get(e.exerciseId)} picked={picked === e.exerciseId} canPick={worked.has(e.exerciseId)} onPick={() => onPick(picked === e.exerciseId ? null : e.exerciseId)} />
  ));
}
