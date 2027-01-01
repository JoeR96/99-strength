/**
 * A YouTube link plays right here and logs itself when it ends; "Log" takes it at any point.
 *
 * Any other follow-along routine (a video or another app's session): Start opens the link in a new tab, and the
 * "How long did you do?" screen records the minutes actually done (default: the expected minutes). Completion
 * goes through the offline-safe session completion and posts to Hevy as Yoga on the server.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { embedUrl, useVideoEnded, youTubeId } from '@/features/home/youtube';
import { useGoBack } from '@/hooks/useGoBack';
import type { MobilityRoutineDto } from '@/types/mobility';
import { useMarkRoutineDone } from './useMarkRoutineDone';

const validMinutes = (text: string): number | null => {
  const n = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return n >= 1 && n <= 600 ? n : null;
};

export function FollowAlongPlayer({ routine, initiallyBack }: { routine: MobilityRoutineDto; initiallyBack?: boolean }) {
  const id = youTubeId(routine.followAlongUrl);
  return id ? <VideoPlayer routine={routine} videoId={id} /> : <LinkPlayer routine={routine} initiallyBack={initiallyBack} />;
}

function VideoPlayer({ routine, videoId }: { routine: MobilityRoutineDto; videoId: string }) {
  const leave = useGoBack('/train');
  const { mark, ready, hasPlan, done, saving } = useMarkRoutineDone(routine);
  const [minutes, setMinutes] = useState(String(routine.targetMinutes));
  const [ended, setEnded] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const { listen } = useVideoEnded(
    frame,
    useCallback((seconds: number) => {
      if (seconds > 0) setMinutes(String(Math.max(1, Math.round(seconds / 60))));
      setEnded(true);
    }, [])
  );
  const parsed = validMinutes(minutes);

  // The end of the video counts by itself, once.
  const recorded = useRef(false);
  useEffect(() => {
    if (!ended || recorded.current || !ready || !hasPlan || done || !parsed) return;
    recorded.current = true;
    mark({ durationMinutes: parsed });
  });

  return (
    <div className="flex min-h-dvh flex-col bg-background pt-[max(env(safe-area-inset-top),0.5rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <header className="flex min-h-11 items-center gap-1 px-2">
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={leave} aria-label="Close">
          <X className="size-6" aria-hidden="true" />
        </Button>
        <h1 className="min-w-0 truncate text-lg font-semibold">{routine.name}</h1>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6">
        <iframe
          ref={frame}
          src={embedUrl(videoId)}
          title={routine.name}
          onLoad={listen}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="aspect-video w-full bg-muted"
        />
        <div className="space-y-3 px-4">
          {done ? (
            <p className="text-center text-muted-foreground" role="status">
              Logged for today.
            </p>
          ) : (
            <div className="flex items-end gap-3">
              <div className="w-24">
                <label htmlFor="video-done" className="mb-1 block text-sm font-medium">
                  Minutes done
                </label>
                <Input id="video-done" inputMode="numeric" value={minutes} aria-invalid={parsed === null} onChange={(e) => setMinutes(e.target.value)} />
              </div>
              <Button size="default" className="flex-1" onClick={() => parsed && mark({ durationMinutes: parsed }, leave)} disabled={saving || !ready || !hasPlan || !parsed} data-testid="log-video">
                {saving ? 'Saving…' : 'Finish and log'}
              </Button>
            </div>
          )}
          {ready && !hasPlan && <p className="text-sm text-muted-foreground">Start a plan to keep a record of your sessions.</p>}
          {done && (
            <Button size="lg" className="w-full" onClick={leave}>
              Done
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}

function LinkPlayer({ routine, initiallyBack = false }: { routine: MobilityRoutineDto; initiallyBack?: boolean }) {
  const leave = useGoBack('/train');
  const { mark, ready, hasPlan, done, saving } = useMarkRoutineDone(routine);
  const [back, setBack] = useState(initiallyBack);
  const [minutes, setMinutes] = useState(String(routine.targetMinutes));
  const parsed = validMinutes(minutes) ?? NaN;
  const minutesValid = !Number.isNaN(parsed);

  const start = () => {
    if (routine.followAlongUrl) window.open(routine.followAlongUrl, '_blank', 'noopener,noreferrer');
    setBack(true);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <header className="flex items-center px-4">
        <Button type="button" variant="ghost" className="h-11 px-2 text-foreground" onClick={leave} aria-label={`Close ${routine.name}`}>
          <X aria-hidden="true" />
          {routine.name}
        </Button>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        {!back ? (
          <div className="w-full max-w-md space-y-6">
            <h1 className="text-3xl font-black text-foreground">{routine.name}</h1>
            <p className="text-muted-foreground">About {routine.targetMinutes} min. It opens in a new tab; come back here to log it.</p>
            <Button size="lg" className="h-16 w-full text-lg" onClick={start} data-testid="start-follow-along">
              <ExternalLink aria-hidden="true" />
              Start
            </Button>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-5 text-left">
            <h1 className="text-center text-3xl font-black text-foreground">How long did you do?</h1>
            <div>
              <label htmlFor="follow-minutes" className="mb-1 block text-sm font-medium text-foreground">
                Minutes done
              </label>
              <Input
                id="follow-minutes"
                inputMode="numeric"
                value={minutes}
                aria-invalid={!minutesValid}
                aria-describedby="follow-minutes-hint"
                onChange={(e) => setMinutes(e.target.value)}
              />
              <p id="follow-minutes-hint" className="mt-1 text-sm text-muted-foreground">
                {minutesValid ? 'Logged in Hevy as Yoga.' : 'Between 1 and 600 minutes'}
              </p>
            </div>
            {hasPlan && !done && (
              <Button size="lg" className="w-full" onClick={() => mark({ durationMinutes: parsed }, leave)} disabled={saving || !ready || !minutesValid} data-testid="log-follow-along">
                {saving ? 'Saving…' : `Log ${minutesValid ? parsed : ''} min`}
              </Button>
            )}
            {done && <p className="text-muted-foreground">Logged for today.</p>}
            {ready && !hasPlan && <p className="text-muted-foreground">Start a plan to keep a record of your sessions.</p>}
            {routine.followAlongUrl && (
              <Button asChild variant="outline" size="lg" className="h-12 w-full">
                <a href={routine.followAlongUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden="true" />
                  Open the video again
                </a>
              </Button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
