/**
 * Progress, Cardio (`/cardio` redirects here): the week's zone 4–5 warning, then one card per track with its
 * trend and its one next action. Each track steps up on its own, the way A2S2 does for lifts. History, numbers,
 * pause and undo are behind each card's ⋯.
 */

import { useState } from 'react';
import { Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import {
  useApplyDefaultGate,
  useCardioTracks,
  useCardioTrackTemplates,
  useDecideSuggestion,
  useSetTrackPaused,
  useStartCardioTrack,
  useStartGatedTrack,
  useTodayCardio,
  useUndoTrack,
  useUpdateCardioTrack,
} from '@/hooks/useCardioTracks';
import type { CardioTrackDto, UpdateCardioTrackRequest } from '@/types/cardioTracks';
import { LoggedBanner } from './LoggedBanner';
import { TrackCard } from './TrackCard';
import { TrackHistorySheet, TrackMenu } from './TrackMenu';
import { TrackInfoSheet } from './TrackInfoSheet';
import { TrackLogSheet } from './TrackLogSheet';
import { clearTrackInfoDraft } from './trackInfoDraft';
import { useTrackLog } from './useTrackLog';

type Open = { sheet: 'menu' | 'numbers' | 'history'; track: CardioTrackDto } | { sheet: 'start' } | null;

function StartTrackSheet({ onClose }: { onClose: () => void }) {
  const templates = useCardioTrackTemplates();
  const start = useStartCardioTrack();
  return (
    <Sheet title="Start a track" description="You can change every number later." onClose={onClose} testId="start-track">
      {templates.isError && <p className="px-1 text-muted-foreground">The tracks could not be loaded. Check your connection and try again.</p>}
      <ListGroup>
        {templates.data?.map((template) => (
          <ListRow
            key={template.key}
            label={template.name}
            description={template.description}
            onClick={() => {
              if (start.isPending) return;
              start.mutate(
                { templateKey: template.key },
                {
                  onSuccess: (t) => {
                    toast.success(`${t.name} started: ${t.prescription.title}`);
                    onClose();
                  },
                  onError: () => toast.error("Couldn't start that track. Try again."),
                }
              );
            }}
          />
        ))}
      </ListGroup>
    </Sheet>
  );
}

export function CardioView() {
  const tracksQuery = useCardioTracks();
  const warnings = useTodayCardio().data?.warnings ?? [];
  const log = useTrackLog();
  const decide = useDecideSuggestion();
  const undo = useUndoTrack();
  const startGated = useStartGatedTrack();
  const applyGate = useApplyDefaultGate();
  const setPaused = useSetTrackPaused();
  const update = useUpdateCardioTrack();
  const [open, setOpen] = useState<Open>(null);

  const tracks = tracksQuery.data;
  const busy = log.saving || decide.isPending || undo.isPending || setPaused.isPending || startGated.isPending;
  const close = () => setOpen(null);
  const fail = () => toast.error("Couldn't save that. Try again.");

  const save = (track: CardioTrackDto, request: UpdateCardioTrackRequest) =>
    update.mutate(
      { id: track.id, request },
      {
        onSuccess: () => {
          clearTrackInfoDraft(track.id);
          close();
        },
        onError: fail,
      }
    );

  return (
    <>
      {log.logged && <LoggedBanner logged={log.logged} onUndo={log.undoLogged} undoing={log.undoing} />}
      {warnings.map((warning) => (
        <p key={warning.code} role="status" className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <TriangleAlert className="size-5 shrink-0 text-warning" aria-hidden="true" />
          {warning.message}
        </p>
      ))}

      {tracksQuery.isLoading && <div className="h-40 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {tracksQuery.isError && (
        <div role="alert" className="space-y-3 rounded-xl border border-destructive/40 bg-card p-4">
          <p>Couldn't load your tracks.</p>
          <Button variant="outline" onClick={() => void tracksQuery.refetch()}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}
      {tracks?.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">
          Walks, runs and finishers that step up on their own as you log them.
        </p>
      )}
      {tracks?.map((track) => (
        <TrackCard
          key={track.id}
          track={track}
          busy={busy}
          onLog={log.setOpen}
          onMenu={(t) => setOpen({ sheet: 'menu', track: t })}
          onDecide={(t, accept) => decide.mutate({ id: t.id, accept }, { onError: fail })}
          onStartGate={(t) => startGated.mutate(t.id, { onSuccess: () => toast.success(`${t.name} started`), onError: fail })}
        />
      ))}
      {tracks && (
        <Button type="button" variant="ghost" className="w-full text-primary hover:text-primary" onClick={() => setOpen({ sheet: 'start' })}>
          <Plus aria-hidden="true" />
          Start a track
        </Button>
      )}

      {log.open && <TrackLogSheet key={log.open.id} track={log.open} onClose={() => log.setOpen(null)} onSubmit={log.submit} saving={log.saving} />}
      {open?.sheet === 'start' && <StartTrackSheet onClose={close} />}
      {open?.sheet === 'menu' && (
        <TrackMenu
          track={open.track}
          onClose={close}
          onHistory={() => setOpen({ sheet: 'history', track: open.track })}
          onNumbers={() => setOpen({ sheet: 'numbers', track: open.track })}
          onUndo={(t) => {
            close();
            undo.mutate(t.id, { onSuccess: () => toast.success('Undone'), onError: fail });
          }}
          onPause={(t, paused) => {
            close();
            setPaused.mutate({ track: t, paused }, { onError: fail });
          }}
          onAddGate={(t) => {
            close();
            applyGate.mutate(t.id, { onSuccess: () => toast.success('Waiting for the running gate'), onError: fail });
          }}
        />
      )}
      {open?.sheet === 'history' && <TrackHistorySheet track={open.track} onClose={close} />}
      {open?.sheet === 'numbers' && <TrackInfoSheet key={open.track.id} track={open.track} onClose={close} onSave={save} saving={update.isPending} />}
    </>
  );
}
