import { CircleCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { LoggedTrack } from './useTrackLog';

/** "Walk builder logged. 1 more to step up." with Undo. */
export function LoggedBanner({ logged, onUndo, undoing }: { logged: LoggedTrack; onUndo: () => void; undoing: boolean }) {
  return (
    <div role="status" className="flex min-h-12 animate-rise items-center gap-3 rounded-xl bg-foreground/[0.09] py-1 pl-4 pr-1" data-testid="track-logged">
      <CircleCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
      <p className="min-w-0 flex-1 py-2 text-sm">{logged.text}</p>
      {logged.undoId && (
        <Button type="button" variant="ghost" size="sm" className="text-primary hover:text-primary" onClick={onUndo} disabled={undoing}>
          Undo
        </Button>
      )}
    </div>
  );
}
