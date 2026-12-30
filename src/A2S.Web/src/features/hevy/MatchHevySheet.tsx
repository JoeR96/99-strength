/**
 * "Match your Hevy workouts": the workouts pulled from Hevy that fitted no planned session, each with what it
 * counts as already picked. Opens from Today, only when something is waiting.
 */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { hevyErrorMessage, useAssignHevyWorkout, useIgnoreHevyWorkout } from '@/hooks/useHevySync';
import { useActivePlan, useToday } from '@/hooks/usePlan';
import { useCurrentWorkout } from '@/hooks/useWorkouts';
import { formatDayLabel } from '@/lib/localDate';
import { useOnlineStatus } from '@/offline/useOnlineStatus';
import type { HevyInboxItemDto } from '@/types/hevySync';
import { SessionKind, SessionStatus, sessionKindLabel } from '@/types/plan';
import { assignRequestFor, exerciseCounts, exerciseNames, extraKindFor, extraRequestFor, likelyLiftDay, suggestedSession, workoutMinutes } from './inboxAssign';

const EXTRA = 'extra';

function MatchCard({ item, online }: { item: HevyInboxItemDto; online: boolean }) {
  const day = useToday(item.localDate);
  const plan = useActivePlan();
  const workout = useCurrentWorkout();
  const assign = useAssignHevyWorkout();
  const ignore = useIgnoreHevyWorkout();
  const [picked, setPicked] = useState<string | null>(null);

  const sessions = (day.data?.sessions ?? []).filter((s) => s.kind !== SessionKind.Rest && s.status !== SessionStatus.Done);
  const likelyDay = likelyLiftDay(item, workout.data?.exercises ?? []);
  const suggested = suggestedSession(item, sessions, likelyDay);
  const choice = picked ?? (suggested >= 0 ? String(suggested) : EXTRA);
  const session = choice === EXTRA ? null : sessions[Number(choice)];
  const minutes = workoutMinutes(item);
  const busy = assign.isPending || ignore.isPending || !online;

  const match = () =>
    assign.mutate(
      { hevyWorkoutId: item.hevyWorkoutId, request: session ? assignRequestFor(item, session) : extraRequestFor(item, plan.data, likelyDay) },
      { onSuccess: () => toast.success(session ? `${item.title} counts as ${session.label}` : `${item.title} saved as an extra session`) }
    );
  const skip = () =>
    ignore.mutate(
      { hevyWorkoutId: item.hevyWorkoutId },
      {
        onSuccess: () => toast.success(`Ignored ${item.title}`),
        onError: (error) => toast.error(hevyErrorMessage(error, "Couldn't ignore that workout. Try again.")),
      }
    );

  const id = `match-${item.hevyWorkoutId}`;
  return (
    <li className="space-y-3 rounded-xl border border-border bg-card p-4" data-testid={`inbox-item-${item.hevyWorkoutId}`}>
      <div>
        <h3 className="truncate text-lg font-semibold">{item.title}</h3>
        <p className="text-sm text-muted-foreground">
          {formatDayLabel(item.localDate)} · {exerciseCounts(item)}
          {minutes !== null && `, ${minutes} min`}
        </p>
        {item.exercises.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{exerciseNames(item)}</p>}
      </div>
      <div>
        <Label htmlFor={id} className="sr-only">
          What {item.title} counts as
        </Label>
        <select
          id={id}
          value={choice}
          onChange={(e) => setPicked(e.target.value)}
          disabled={busy || day.isLoading}
          className="h-12 w-full rounded-md border border-input bg-foreground/[0.06] px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {sessions.map((s, i) => (
            <option key={`${s.kind}-${s.label}-${i}`} value={i}>
              {s.label}
            </option>
          ))}
          {/* There is no plan to add an extra to when the day has none. */}
          {day.data !== null && <option value={EXTRA}>Extra {sessionKindLabel[extraKindFor(item)].toLowerCase()} (your plan stays as it is)</option>}
          {day.data === null && <option value={EXTRA}>No active plan</option>}
        </select>
      </div>
      {assign.isError && (
        <p role="alert" className="text-sm text-destructive">
          {hevyErrorMessage(assign.error, "Couldn't match that workout. Try again.")}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" onClick={match} disabled={busy || day.isLoading || day.data === null}>
          {assign.isPending ? 'Matching…' : 'Match'} <span className="sr-only">{item.title}</span>
        </Button>
        <Button type="button" variant="outline" onClick={skip} disabled={busy}>
          {ignore.isPending ? 'Ignoring…' : 'Ignore'} <span className="sr-only">{item.title}</span>
        </Button>
      </div>
    </li>
  );
}

export function MatchHevySheet({ items, onClose }: { items: HevyInboxItemDto[]; onClose: () => void }) {
  const online = useOnlineStatus();
  return (
    <Sheet
      title={items.length > 0 ? 'Match your Hevy workouts' : 'Nothing to match'}
      description={items.length > 0 ? "These didn't fit a planned session." : 'Every workout from Hevy has its place.'}
      onClose={onClose}
      testId="match-hevy"
    >
      {!online && (
        <p role="status" className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          You're offline. Match them when you're back online.
        </p>
      )}
      {items.length > 0 && (
        <ul className="space-y-3">
          {items.map((item) => (
            <MatchCard key={item.hevyWorkoutId} item={item} online={online} />
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" className="w-full" onClick={onClose}>
        Close
      </Button>
    </Sheet>
  );
}
