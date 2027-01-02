/**
 * Home session (`/home-session`): pick a focus and a length, see what it works and the moves in it, then Start.
 * `?focus=pelvis|posture|whole|video` opens on that one; without it the suggested session is picked.
 */

import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { shortDose } from '@/features/routines/drillLevels';
import { primeAudio } from '@/features/routines/playerEffects';
import { primeVoice } from '@/features/routines/playerVoice';
import { routineMinutes } from '@/features/routines/routinePlayer';
import { useHomeHistory, useHomeSessions } from '@/hooks/useHomeSessions';
import { useLocalToday } from '@/hooks/useLocalToday';
import { cn } from '@/lib/utils';
import { SideBias, type HomeSessionKey, type MobilityDrillDto, type MobilityRoutineDto } from '@/types/mobility';
import { AddVideoSheet } from './AddVideoSheet';
import { WorkedMap } from './BodyMap';
import { drillInfo, type DrillInfo } from './drills';
import { DemoSheet, WatchButton } from './DemoVideo';
import { ExercisePicture, PictureCredit } from './ExercisePicture';
import { SESSION_LENGTHS, isVideo, suggestSession, withLength, type SessionLength } from './homeSessions';
import { capitalise, combine, listing, muscleName } from './muscles';

type Focus = HomeSessionKey | 'video';
const FOCUSES: Focus[] = ['pelvis', 'posture', 'whole', 'video'];

function dose(d: MobilityDrillDto): string {
  const extra = d.extraSetSide === SideBias.Left ? ', 1 more left' : d.extraSetSide === SideBias.Right ? ', 1 more right' : '';
  return `${shortDose(d.sets, d.dose)}${d.perSide ? ' each side' : ''}${extra}`;
}

function SessionContents({ routine }: { routine: MobilityRoutineDto }) {
  const [watching, setWatching] = useState<string | null>(null);
  const infos = routine.drills.map((d) => drillInfo(d.name)).filter((i): i is DrillInfo => i !== null);
  const worked = combine(infos);
  // The hip flexors sit under the front of the thigh, so the map lights that up.
  const name = (m: (typeof worked.main)[number]) => (m === 'quadriceps' ? 'hip flexors' : muscleName(m));
  return (
    <>
      {worked.main.length > 0 && (
        <section className="flex items-center gap-4 rounded-xl border border-border bg-card p-4" aria-label="What it works">
          <WorkedMap worked={worked} decorative className="w-36 shrink-0" />
          <div>
            <p className="font-semibold">{capitalise(listing(worked.main.map(name)))}</p>
            {worked.helps.length > 0 && <p className="mt-1 text-sm text-muted-foreground">Also {listing(worked.helps.map(muscleName))}</p>}
          </div>
        </section>
      )}
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card" aria-label="Exercises">
        {routine.drills.map((d) => {
          const info = drillInfo(d.name);
          return (
            <li key={d.name} className="flex min-h-16 items-center gap-3 p-2 pr-3">
              {info && <ExercisePicture src={info.pictures?.[0]} figure={info.figure} className="size-16" />}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{d.name}</span>
                <span className="block text-sm text-muted-foreground">{dose(d)}</span>
              </span>
              {info && <WatchButton name={d.name} onClick={() => setWatching(d.name)} />}
            </li>
          );
        })}
      </ul>
      {watching && <DemoSheet name={watching} onClose={() => setWatching(null)} />}
    </>
  );
}

export function HomeSessionPage() {
  const [params, setParams] = useSearchParams();
  const today = useLocalToday();
  const { routines, isLoading, isError, retry } = useHomeSessions();
  const history = useHomeHistory();
  const [length, setLength] = useState<SessionLength>('medium');
  const [videoId, setVideoId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const suggested = suggestSession([], routines, history.data ?? [], today);
  const focus = FOCUSES.find((f) => f === params.get('focus')) ?? suggested;
  const sessionOf = (key: Focus) => routines.find((r) => r.homeSession === key);
  const videos = routines.filter(isVideo);
  const video = videos.find((v) => v.id === videoId) ?? videos[0];
  const session = sessionOf(focus);
  const chosen = focus === 'video' ? video : session && withLength(session, length);
  const start = focus === 'video' ? video && `/routines/${video.id}/play` : session && `/routines/${session.id}/play${length === 'medium' ? '' : `?len=${length}`}`;

  return (
    <SubPage
      title="Home session"
      backTo="/today"
      footer={
        chosen &&
        start && (
          <Button asChild size="lg" className="w-full">
            <Link
              to={start}
              onClick={() => {
                primeAudio();
                primeVoice();
              }}
              data-testid="start-home-session"
            >
              Start, {routineMinutes(chosen)} min
            </Link>
          </Button>
        )
      }
    >
      {isLoading && <div className="h-80 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {isError && (
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p>Couldn't load your home sessions.</p>
          <Button variant="outline" className="h-11" onClick={retry}>
            Try again
          </Button>
        </div>
      )}
      {!isLoading && !isError && (
        <>
          <div role="radiogroup" aria-label="Focus" className="grid grid-cols-2 gap-2">
            {FOCUSES.map((key) => {
              const on = key === focus;
              const routine = sessionOf(key);
              const line = key === 'video' ? 'Plays in the app' : key === suggested && history.isSuccess ? 'Due next' : routine ? `${routineMinutes(routine)} min` : '';
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setParams({ focus: key }, { replace: true })}
                  className={cn(
                    'min-h-16 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? 'bg-primary text-primary-foreground' : 'bg-foreground/[0.07] text-foreground'
                  )}
                >
                  <span className="block text-sm font-semibold">{key === 'video' ? 'Yoga video' : (routine?.name ?? key)}</span>
                  <span className={cn('block text-sm', !on && 'text-muted-foreground')}>{line}</span>
                </button>
              );
            })}
          </div>

          {focus !== 'video' && session && (
            <>
              <SegmentedControl
                label="Length"
                value={length}
                onChange={setLength}
                options={SESSION_LENGTHS.map((l) => ({ value: l, label: `${routineMinutes(withLength(session, l))} min` }))}
              />
              <SessionContents routine={withLength(session, length)} />
              <PictureCredit />
            </>
          )}

          {focus === 'video' && (
            <ListGroup>
              {videos.map((v) => (
                <ListRow
                  key={v.id}
                  label={v.name}
                  description={`${v.targetMinutes} min`}
                  onClick={() => setVideoId(v.id)}
                  trailing={v.id === video?.id ? <Check className="size-5 text-primary" aria-label="Picked" /> : <span />}
                />
              ))}
              <ListRow icon={<Plus aria-hidden="true" />} label="Add a YouTube link" onClick={() => setAdding(true)} trailing={<span />} />
            </ListGroup>
          )}
        </>
      )}
      {adding && (
        <AddVideoSheet
          onClose={() => setAdding(false)}
          onAdded={(id) => {
            setVideoId(id);
            setAdding(false);
          }}
        />
      )}
    </SubPage>
  );
}
