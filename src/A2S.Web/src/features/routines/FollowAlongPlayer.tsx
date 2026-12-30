/**
 * A follow-along routine (a video or another app's session): Start opens the link in a new tab, and the
 * "How long did you do?" screen records the minutes actually done (default: the expected minutes). Completion
 * goes through the offline-safe session completion and posts to Hevy as Yoga on the server.
 */

import { useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGoBack } from '@/hooks/useGoBack';
import type { MobilityRoutineDto } from '@/types/mobility';
import { useMarkRoutineDone } from './useMarkRoutineDone';

export function FollowAlongPlayer({ routine, initiallyBack = false }: { routine: MobilityRoutineDto; initiallyBack?: boolean }) {
  const leave = useGoBack('/train');
  const { mark, ready, hasPlan, done, saving } = useMarkRoutineDone(routine);
  const [back, setBack] = useState(initiallyBack);
  const [minutes, setMinutes] = useState(String(routine.targetMinutes));
  const parsed = /^\d+$/.test(minutes.trim()) ? Number(minutes) : NaN;
  const minutesValid = parsed >= 1 && parsed <= 600;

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
