/**
 * You → Start fresh: end the current plan (its history stays), or wipe all training data. A wipe is kept on the
 * server as a backup, listed here, that can be put back. Both need a connection and nothing waiting to sync, or
 * a queued set would land in data that is gone.
 */

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { trainingDataApi, type TrainingBackupDto } from '@/api/trainingData';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { GYM_SESSION_PREFIX } from '@/features/gym/gymSession';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { FORM_DRAFT_PREFIX } from '@/hooks/useFormDraft';
import { usePendingSyncCount } from '@/offline/context';
import { useOnlineStatus } from '@/offline/useOnlineStatus';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Half-done sessions and forms on this phone belong to the data that just went, and so do cached pages. */
async function forgetThisPhone() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(GYM_SESSION_PREFIX) || key.startsWith(FORM_DRAFT_PREFIX)) localStorage.removeItem(key);
  }
  if ('caches' in window) await caches.delete('api-today');
}

/** A full load, so no page keeps showing what it had in memory. */
const openToday = () => window.location.assign('/today');

export function StartFreshRow({ onDone = openToday }: { onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListRow label="Start fresh" onClick={() => setOpen(true)} />
      {open && <StartFreshSheet onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}

function StartFreshSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const online = useOnlineStatus();
  const waiting = usePendingSyncCount();
  const backups = useQuery({ queryKey: ['training-data', 'backups'], queryFn: () => trainingDataApi.backups(), staleTime: 0 });
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const run = useMutation({
    mutationFn: async (action: () => Promise<void>) => {
      await action();
      await forgetThisPhone();
    },
    retry: false,
    onSuccess: onDone,
    onError: () => toast.error("That didn't work. Check your connection and try again."),
  });

  const blocked = !online ? "You're offline. Connect to start fresh." : waiting > 0 ? 'Some of your logs are still waiting to sync. Try again once they have.' : null;

  const endPlan = async () => {
    const yes = await confirm({
      title: 'End your current plan?',
      description: 'Today will ask you to choose a plan. Your history stays, and you can switch back to this plan from Train.',
      confirmLabel: 'End plan',
    });
    if (yes) run.mutate(trainingDataApi.endPlan);
  };

  const wipe = async () => {
    const yes = await confirm({
      title: 'Wipe your training data?',
      description: 'Plans, sessions, cardio, routines, weigh-ins and habit ticks all go. A backup is kept here so you can put them back. Nothing is deleted from Hevy.',
      confirmLabel: 'Wipe it',
      variant: 'destructive',
    });
    if (yes) run.mutate(trainingDataApi.wipe);
  };

  const restore = async (backup: TrainingBackupDto) => {
    const yes = await confirm({
      title: `Put back ${day(backup.createdAtUtc)}?`,
      description: 'It replaces the training data you have now, which is kept as a backup too.',
      confirmLabel: 'Put it back',
    });
    if (yes) run.mutate(() => trainingDataApi.restore(backup.id));
  };

  return (
    <>
      <Sheet title="Start fresh" description="Your habits, settings and Hevy connection stay either way." onClose={onClose} testId="start-fresh">
        {run.isPending ? (
          <p role="status" className="px-1 text-muted-foreground">
            Working on it…
          </p>
        ) : blocked ? (
          <p className="px-1 text-muted-foreground">{blocked}</p>
        ) : (
          <>
            <ListGroup>
              <ListRow label="End current plan" description="Keeps your history" onClick={() => void endPlan()} />
              <ListRow label="Wipe training data" description="Everything you've logged, back to day one" destructive onClick={() => void wipe()} />
            </ListGroup>
            {backups.data && backups.data.length > 0 && (
              <ListGroup label="Put back">
                {backups.data.map((b) => (
                  <ListRow key={b.id} label={day(b.createdAtUtc)} description={[b.plans.at(-1), `${b.sessions} ${b.sessions === 1 ? 'session' : 'sessions'}`].filter(Boolean).join(' · ')} onClick={() => void restore(b)} />
                ))}
              </ListGroup>
            )}
          </>
        )}
      </Sheet>
      {ConfirmDialog}
    </>
  );
}
