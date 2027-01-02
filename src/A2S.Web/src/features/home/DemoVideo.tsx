/** A short video of someone doing a move: the Watch button and the sheet it opens. */

import { ExternalLink, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { drillInfo } from './drills';
import { embedUrl, watchUrl } from './youtube';

export function WatchButton({ name, onClick, className }: { name: string; onClick: () => void; className?: string }) {
  return (
    <Button type="button" variant="outline" size="sm" className={cn('min-h-11 shrink-0 rounded-full', className)} onClick={onClick} aria-label={`Watch ${name}`}>
      <Play aria-hidden="true" />
      Watch
    </Button>
  );
}

export function DemoSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const video = drillInfo(name)?.video;
  if (!video) return null;
  return (
    <Sheet title={name} onClose={onClose}>
      {navigator.onLine ? (
        <iframe
          src={embedUrl(video, true)}
          title={`${name} video`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="aspect-video w-full rounded-xl bg-muted"
        />
      ) : (
        <p className="grid aspect-video w-full place-items-center rounded-xl bg-muted text-muted-foreground">The video needs internet.</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button asChild variant="outline" className="h-12">
          <a href={watchUrl(video)} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden="true" />
            Open in YouTube
          </a>
        </Button>
        <Button type="button" className="h-12" onClick={onClose}>
          Close
        </Button>
      </div>
    </Sheet>
  );
}
