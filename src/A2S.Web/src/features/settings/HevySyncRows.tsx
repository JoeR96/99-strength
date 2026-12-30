/**
 * You → Hevy, once a key is stored: whether planned sessions are sent to Hevy as routines, and Sync now,
 * which pulls finished workouts and then sends this week's sessions. What happened is said on the row;
 * sessions that could not be sent, and workouts waiting to be matched, get a line of their own.
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { usersApi, type UserPreferencesDto } from '@/api/users';
import { ListRow, SwitchRow } from '@/components/ui/list-group';
import { useHevyStatus } from '@/contexts/hevyStatusContext';
import { hevyErrorMessage, matchedMessage, quietPullMessage, usePullHevy, usePushWeek } from '@/hooks/useHevySync';
import { useActivePlan } from '@/hooks/usePlan';
import { formatDayLabel } from '@/lib/localDate';
import { cn } from '@/lib/utils';
import { useOnlineStatus } from '@/offline/useOnlineStatus';
import type { PushWeekResult } from '@/types/hevySync';

const preferencesKey = ['users', 'me', 'preferences'] as const;

export function HevySyncRows() {
  const { isConfigured } = useHevyStatus();
  return isConfigured ? <SyncRows /> : null;
}

interface SyncOutcome {
  lines: string[];
  errors: string[];
  unmatched: number;
  failed: PushWeekResult['failed'];
}

function SyncRows() {
  const queryClient = useQueryClient();
  const online = useOnlineStatus();
  const { data: plan } = useActivePlan();
  const preferences = useQuery({ queryKey: preferencesKey, queryFn: () => usersApi.getPreferences() });
  const savePreferences = useMutation({
    mutationFn: (next: UserPreferencesDto) => usersApi.setPreferences(next),
    onSuccess: (saved) => queryClient.setQueryData(preferencesKey, saved),
    onError: () => toast.error('Could not save the setting'),
  });
  const pull = usePullHevy();
  const pushWeek = usePushWeek();
  const [outcome, setOutcome] = useState<SyncOutcome | null>(null);
  const [syncing, setSyncing] = useState(false);

  const saved = preferences.data?.pushRoutinesToHevy;
  const sendRoutines = savePreferences.isPending ? savePreferences.variables.pushRoutinesToHevy : saved;
  const sends = Boolean(plan) && sendRoutines !== false;

  const sync = async () => {
    if (syncing || !online) return;
    setSyncing(true);
    const next: SyncOutcome = { lines: [], errors: [], unmatched: 0, failed: [] };
    // One failing half must not hide the other's result.
    try {
      const pulled = await pull.mutateAsync({ manual: true, announce: 'never' });
      next.unmatched = pulled.summary.unmatched;
      next.lines.push(pulled.summary.matched > 0 ? matchedMessage(pulled) : quietPullMessage({ ...pulled.summary, unmatched: 0 }));
    } catch (error) {
      next.errors.push(hevyErrorMessage(error, "Couldn't pull from Hevy. Try again."));
    }
    if (plan && sends) {
      try {
        const pushed = await pushWeek.mutateAsync({ planId: plan.id });
        next.failed = pushed.failed;
        const n = pushed.pushed.length;
        next.lines.push(n === 0 && pushed.failed.length === 0 ? 'No sessions to send this week' : `Sent ${n} ${n === 1 ? 'session' : 'sessions'}`);
      } catch (error) {
        next.errors.push(hevyErrorMessage(error, "Couldn't send this week to Hevy. Try again."));
      }
    }
    setOutcome(next);
    setSyncing(false);
  };

  const idle = !online ? "You're offline" : sends ? 'Pulls workouts and sends this week' : 'Pulls finished workouts';
  const description = syncing ? 'Syncing…' : outcome && online && outcome.lines.length > 0 ? outcome.lines.join(' · ') : idle;
  const errors = [...new Set(outcome?.errors ?? [])];

  return (
    <>
      {sendRoutines !== undefined && (
        <SwitchRow
          label="Send planned routines"
          checked={sendRoutines}
          disabled={savePreferences.isPending}
          onChange={(on) => savePreferences.mutate({ pushRoutinesToHevy: on })}
        />
      )}
      <ListRow
        label="Sync now"
        description={<span role="status">{description}</span>}
        onClick={() => void sync()}
        trailing={<RefreshCw aria-hidden="true" className={cn('size-5 shrink-0 text-primary', syncing && 'animate-spin', !online && 'opacity-40')} />}
      />
      {errors.length > 0 && !syncing && (
        <li className="px-4 py-3 text-sm text-destructive" role="alert">
          {errors.join(' ')}
        </li>
      )}
      {!syncing && outcome?.failed.map((f, i) => (
        <li key={`${f.date}-${i}`} className="px-4 py-3 text-sm" data-testid="hevy-not-sent">
          <span className="block">
            {f.label}, {formatDayLabel(f.date)}: not sent
          </span>
          <span className="block text-muted-foreground">{f.error}</span>
        </li>
      ))}
      {!syncing && outcome && outcome.unmatched > 0 && (
        <ListRow label={`${outcome.unmatched} ${outcome.unmatched === 1 ? 'workout' : 'workouts'} to match`} to="/today?match=1" />
      )}
    </>
  );
}
