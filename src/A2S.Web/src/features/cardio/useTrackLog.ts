/** Logging a track session from anywhere: which sheet is open, saving it, and the banner with Undo afterwards. */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { useLogTrackSession, useUndoTrack } from '@/hooks/useCardioTracks';
import type { CardioTrackDto, LogTrackSessionRequest } from '@/types/cardioTracks';
import { loggedText } from './trackText';

export interface LoggedTrack {
  text: string;
  /** Null while the log waits on this phone: there is nothing on the server to undo yet. */
  undoId: string | null;
}

export function useTrackLog() {
  const log = useLogTrackSession();
  const undo = useUndoTrack();
  const [open, setOpen] = useState<CardioTrackDto | null>(null);
  const [logged, setLogged] = useState<LoggedTrack | null>(null);
  const fail = () => toast.error("Couldn't save that. Try again.");

  return {
    open,
    setOpen,
    saving: log.isPending,
    logged,
    undoing: undo.isPending,
    submit: (track: CardioTrackDto, request: LogTrackSessionRequest) =>
      log.mutate(
        { id: track.id, request, label: track.name },
        {
          onSuccess: (outcome) => {
            setOpen(null);
            setLogged(
              outcome.queued
                ? { text: `${track.name} is saved on this phone. It syncs when you're back online.`, undoId: null }
                : { text: loggedText(outcome.data), undoId: outcome.data.track.canUndo ? track.id : null }
            );
          },
          onError: fail,
        }
      ),
    undoLogged: () => {
      if (!logged?.undoId) return;
      undo.mutate(logged.undoId, { onSuccess: () => setLogged(null), onError: () => toast.error("Couldn't undo that. Try again.") });
    },
  };
}
