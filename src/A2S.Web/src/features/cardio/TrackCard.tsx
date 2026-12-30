/** One cardio track: what is next, its trend, how close the next step is, and one action. */

import { Ellipsis } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCardioTrack } from '@/hooks/useCardioTracks';
import { Sparkline } from '@/features/progress/Sparkline';
import { CardioTrackStatus, type CardioTrackDto } from '@/types/cardioTracks';
import { GateProgress } from './GateProgress';
import { stepUpText } from './trackText';

export interface TrackCardProps {
  track: CardioTrackDto;
  onLog: (track: CardioTrackDto) => void;
  onMenu: (track: CardioTrackDto) => void;
  onDecide: (track: CardioTrackDto, accept: boolean) => void;
  /** Accepts the Start suggestion of a gated track. */
  onStartGate: (track: CardioTrackDto) => void;
  busy?: boolean;
}

export function TrackCard({ track, onLog, onMenu, onDecide, onStartGate, busy = false }: TrackCardProps) {
  const paused = track.status === CardioTrackStatus.Paused;
  const gated = track.status === CardioTrackStatus.Gated;
  const steps = useCardioTrack(track.id).data?.chart.map((p) => p.step) ?? [];
  const headingId = `track-${track.id}-name`;

  return (
    <article className="rounded-xl border border-border bg-card p-4 pt-2" aria-labelledby={headingId}>
      <div className="flex items-center gap-2">
        <h2 id={headingId} className="min-w-0 truncate text-sm text-muted-foreground">
          {track.name}
        </h2>
        {track.isHard && <Badge variant="warning">Zone 4–5</Badge>}
        {paused && <Badge variant="neutral">Paused</Badge>}
        {track.benchmarkDue && <Badge variant="primary">Benchmark due</Badge>}
        {(track.pendingSessions ?? 0) > 0 && <Badge variant="neutral">Waiting to sync</Badge>}
        <Button type="button" variant="ghost" size="icon" className="-mr-2 ml-auto size-11 shrink-0 rounded-full" onClick={() => onMenu(track)} aria-label={`More for ${track.name}`}>
          <Ellipsis className="size-5" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xl font-semibold" data-testid="prescription">
          {track.prescription.title}
        </p>
        <Sparkline values={steps} className="shrink-0" />
      </div>
      {track.prescription.note && <p className="text-sm text-muted-foreground">{track.prescription.note}</p>}

      {gated && track.gate ? (
        <div className="mt-3">
          <GateProgress trackName={track.name} gate={track.gate} onStart={() => onStartGate(track)} busy={busy} />
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{stepUpText(track)}</p>
          {!gated && (
            <Button type="button" variant="tinted" size="sm" className="shrink-0 rounded-full px-5" onClick={() => onLog(track)} disabled={busy}>
              Log <span className="sr-only">{track.name}</span>
            </Button>
          )}
        </div>
      )}

      {track.suggestionText && (
        <div className="mt-3 space-y-2 rounded-lg bg-primary/10 p-3" role="status">
          <p className="text-sm">{track.suggestionText}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => onDecide(track, true)} disabled={busy}>
              Yes
            </Button>
            <Button variant="outline" onClick={() => onDecide(track, false)} disabled={busy}>
              No, carry on
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}
