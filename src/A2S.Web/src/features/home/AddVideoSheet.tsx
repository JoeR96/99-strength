/** Adds a follow-along video: its link, a name and how long it is. */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { useCreateMobilityRoutine } from '@/hooks/useMobilityRoutines';
import { MobilityRoutineKind } from '@/types/mobility';
import { youTubeId } from './youtube';

export function AddVideoSheet({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const create = useCreateMobilityRoutine();
  const [link, setLink] = useState('');
  const [name, setName] = useState('');
  const [minutes, setMinutes] = useState('20');
  const length = /^\d+$/.test(minutes) ? Number(minutes) : 0;
  const ok = youTubeId(link) !== null && name.trim() !== '' && length >= 1 && length <= 180;

  const save = () =>
    create.mutate(
      { name: name.trim(), targetMinutes: length, drills: [], kind: MobilityRoutineKind.FollowAlong, followAlongUrl: link.trim() },
      { onSuccess: (r) => onAdded(r.id), onError: () => toast.error("Couldn't add that video. Try again.") }
    );

  return (
    <Sheet title="Add a video" description="It plays in the app and logs itself when it ends." onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) save();
        }}
      >
        <div>
          <Label htmlFor="video-link">YouTube link</Label>
          <Input id="video-link" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} aria-invalid={link !== '' && youTubeId(link) === null} className="mt-1" />
          {link !== '' && youTubeId(link) === null && <p className="mt-1 text-sm text-muted-foreground">That isn't a YouTube video link.</p>}
        </div>
        <div>
          <Label htmlFor="video-name">Name</Label>
          <Input id="video-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="video-minutes">Minutes</Label>
          <Input id="video-minutes" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} className="mt-1" />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={!ok || create.isPending}>
          {create.isPending ? 'Adding…' : 'Add video'}
        </Button>
      </form>
    </Sheet>
  );
}
