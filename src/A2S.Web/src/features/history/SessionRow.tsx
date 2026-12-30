import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { wentUpText, type PastSession } from './sessions';

/** One finished session. Tapping it lists what was done. */
export function SessionRow({ session, label }: { session: PastSession; label: string }) {
  const [open, setOpen] = useState(false);
  const up = wentUpText(session.wentUp);
  return (
    <>
      <ListRow label={label} description={session.date} value={up ? <Badge variant="success">{up}</Badge> : undefined} onClick={() => setOpen(true)} />
      {open && (
        <Sheet title={label} description={`${session.date} · Week ${session.week}${session.isDeload ? ' · Deload' : ''}`} onClose={() => setOpen(false)} testId="past-session">
          {session.wentUp.length > 0 && <p className="px-1 text-sm text-success">Went up afterwards: {session.wentUp.join(', ')}</p>}
          <ListGroup>
            {session.exercises.map((e) => (
              <ListRow key={e.id} label={e.name} description={e.detail} />
            ))}
            {session.exercises.length === 0 && <ListRow label={<span className="text-muted-foreground">No sets were logged</span>} />}
          </ListGroup>
        </Sheet>
      )}
    </>
  );
}
