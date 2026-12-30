/** Everything about a track that is not its next session: history, numbers, pause and undo. */

import { ChartLine, Hourglass, Pause, Play, SlidersHorizontal, Undo2 } from 'lucide-react';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useCardioTrack } from '@/hooks/useCardioTracks';
import { CardioTrackStatus, type CardioTrackDto } from '@/types/cardioTracks';
import { CardioTrackChart } from './CardioTrackProgress';

export interface TrackMenuProps {
  track: CardioTrackDto;
  onClose: () => void;
  onHistory: () => void;
  onNumbers: () => void;
  onUndo: (track: CardioTrackDto) => void;
  onPause: (track: CardioTrackDto, paused: boolean) => void;
  /** Applies the template's start gate (offered for a Walk → run track without one). */
  onAddGate: (track: CardioTrackDto) => void;
}

export function TrackMenu({ track, onClose, onHistory, onNumbers, onUndo, onPause, onAddGate }: TrackMenuProps) {
  const paused = track.status === CardioTrackStatus.Paused;
  const gated = track.status === CardioTrackStatus.Gated;
  return (
    <Sheet title={track.name} description={track.prescription.stageName} onClose={onClose} testId="track-menu">
      <ListGroup>
        <ListRow icon={<ChartLine />} label="History" description="Every step up and why" onClick={onHistory} />
        <ListRow icon={<SlidersHorizontal />} label="Numbers" description="Range, step size and safety" onClick={onNumbers} />
        {track.templateKey === 'walk-to-run' && !gated && (track.startGate?.length ?? 0) === 0 && (
          <ListRow icon={<Hourglass />} label="Wait for the running gate" onClick={() => onAddGate(track)} />
        )}
        {track.canUndo && <ListRow icon={<Undo2 />} label="Undo last change" onClick={() => onUndo(track)} />}
        {!gated && <ListRow icon={paused ? <Play /> : <Pause />} label={paused ? 'Resume' : 'Pause'} onClick={() => onPause(track, !paused)} />}
      </ListGroup>
    </Sheet>
  );
}

export function TrackHistorySheet({ track, onClose }: { track: CardioTrackDto; onClose: () => void }) {
  const detail = useCardioTrack(track.id);
  return (
    <Sheet title={`${track.name} history`} onClose={onClose} testId="track-history">
      {detail.isLoading && <div className="h-48 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {detail.isError && <p className="px-1 text-muted-foreground">Couldn't load its history. Check your connection and try again.</p>}
      {detail.data && <CardioTrackChart detail={detail.data} />}
    </Sheet>
  );
}
