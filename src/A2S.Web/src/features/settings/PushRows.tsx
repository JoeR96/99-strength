/**
 * Notifications on You: a switch for the "time to train" reminder (with its time) and one for the 20:00
 * habit nudge. Turning the first one on asks permission and subscribes this device; turning the last one
 * off unsubscribes it. Where push cannot work there is one row that says why. iOS Safari in a tab cannot
 * receive push, so its row opens the Home Screen install steps.
 */

import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Share, SquarePlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { pushApi } from '@/api/push';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ListRow, SwitchRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { browserPushClient, type PushClient } from './pushClient';
import { detectPushSupport, readSupportEnv, type SupportEnv } from './pushSupport';
import { pushKeys, toTimeInput } from './pushKeys';

export interface PushRowsProps {
  /** The browser environment; defaults to the real window (stories pass a fake). */
  env?: SupportEnv;
  /** Permission and subscription calls; defaults to the real browser APIs. */
  client?: PushClient;
}

export function PushRows({ env, client = browserPushClient }: PushRowsProps) {
  const support = detectPushSupport(env ?? readSupportEnv());
  if (support === 'unsupported') return <ListRow label="Notifications" value="Not in this browser" />;
  if (support === 'ios-needs-install') {
    return (
      <HelpRow value="Needs installing" title="Turn on notifications">
        <InstallSteps />
      </HelpRow>
    );
  }
  return <PushControls client={client} />;
}

/** "Notifications" with the reason it is off, opening what to do about it. */
function HelpRow({ value, title, children }: { value: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListRow label="Notifications" value={value} onClick={() => setOpen(true)} />
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          {children}
        </Sheet>
      )}
    </>
  );
}

function InstallSteps() {
  return (
    <div data-testid="push-install-steps" className="space-y-3">
      <p className="text-sm text-foreground">
        On iPhone and iPad, notifications only work once 99 Strength is on your Home Screen.
      </p>
      <ol className="space-y-2 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">1</span>
          Tap <Share className="h-4 w-4" aria-hidden="true" /> <span className="font-medium text-foreground">Share</span> in Safari.
        </li>
        <li className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">2</span>
          Choose <SquarePlus className="h-4 w-4" aria-hidden="true" /> <span className="font-medium text-foreground">Add to Home Screen</span>.
        </li>
        <li className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">3</span>
          Open 99 Strength from the Home Screen and come back here.
        </li>
      </ol>
    </div>
  );
}

interface Nudges {
  session: boolean;
  habits: boolean;
  /** `HH:mm`; left out keeps the stored time. */
  time?: string;
}

function PushControls({ client }: { client: PushClient }) {
  const queryClient = useQueryClient();
  const vapid = useQuery({ queryKey: pushKeys.vapid(), queryFn: pushApi.getVapidPublicKey, staleTime: Infinity });
  const browser = useQuery({ queryKey: pushKeys.browser(), queryFn: () => client.getSubscription(), staleTime: Infinity });
  const server = useQuery({ queryKey: pushKeys.subscriptions(), queryFn: pushApi.listSubscriptions });
  const [permission, setPermission] = useState<NotificationPermission>(() => client.permission());
  const [editingTime, setEditingTime] = useState(false);

  const current = browser.data ?? null;
  const stored = current ? (server.data?.find((s) => s.endpoint === current.endpoint) ?? null) : null;
  const time = toTimeInput(stored?.sessionStartTime);

  const save = useMutation({
    mutationFn: async (next: Nudges) => {
      if (!next.session && !next.habits) {
        if (!current) return;
        await pushApi.unsubscribe(current.endpoint);
        await current.unsubscribe();
        return;
      }
      if (!vapid.data) throw new Error("Notifications aren't set up on the server.");
      const granted = await client.requestPermission();
      setPermission(granted);
      if (granted !== 'granted') throw new Error('Notifications were not allowed.');
      const subscription = (await client.getSubscription()) ?? (await client.subscribe(vapid.data));
      await pushApi.subscribe({
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent: navigator.userAgent,
        sessionStartTime: next.time ?? time,
        sessionNudgeEnabled: next.session,
        habitNudgeEnabled: next.habits,
      });
    },
    onSuccess: () => setEditingTime(false),
    onError: (error: Error) => toast.error('response' in error ? "Couldn't save that. Try again." : error.message),
    // Awaited, so the switch keeps its new position until the server's answer is in.
    onSettled: () =>
      Promise.all([queryClient.invalidateQueries({ queryKey: pushKeys.browser() }), queryClient.invalidateQueries({ queryKey: pushKeys.subscriptions() })]),
  });

  if (vapid.isError || browser.isError || server.isError) {
    const retry = () => void Promise.all([vapid.refetch(), browser.refetch(), server.refetch()]);
    return <ListRow label="Notifications" description="Couldn't check them. Tap to try again." onClick={retry} />;
  }
  if (vapid.data === null) return <ListRow label="Notifications" value="Not set up" />;
  if (permission === 'denied') {
    return (
      <HelpRow value="Blocked" title="Notifications are blocked">
        <p className="px-1 text-muted-foreground">Allow notifications for 99 Strength in your browser's site settings, then come back here.</p>
      </HelpRow>
    );
  }

  const loading = vapid.isLoading || browser.isLoading || server.isLoading;
  const shown: Nudges = save.isPending ? save.variables : { session: stored?.sessionNudgeEnabled ?? false, habits: stored?.habitNudgeEnabled ?? false };
  const disabled = loading || save.isPending;
  return (
    <>
      <SwitchRow label="Session reminder" checked={shown.session} disabled={disabled} onChange={(session) => save.mutate({ ...shown, session })} />
      {shown.session && <ListRow label="Reminder time" value={shown.time ?? time} onClick={() => setEditingTime(true)} />}
      <SwitchRow
        label="Habit nudge at 20:00"
        description="Only when one is under its minimum"
        checked={shown.habits}
        disabled={disabled}
        onChange={(habits) => save.mutate({ ...shown, habits })}
      />
      {editingTime && <TimeSheet time={time} saving={save.isPending} onSave={(next) => save.mutate({ ...shown, time: next })} onClose={() => setEditingTime(false)} />}
    </>
  );
}

function TimeSheet({ time, saving, onSave, onClose }: { time: string; saving: boolean; onSave: (time: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(time);
  return (
    <Sheet title="Reminder time" description="Sent on days with a session you haven't done yet." onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (value) onSave(value);
        }}
      >
        <div>
          <Label htmlFor="reminder-time">Time</Label>
          <Input id="reminder-time" type="time" value={value} onChange={(event) => setValue(event.target.value)} className="mt-1 h-12" />
        </div>
        <Button type="submit" className="h-12 w-full" disabled={saving || !value}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </form>
    </Sheet>
  );
}
