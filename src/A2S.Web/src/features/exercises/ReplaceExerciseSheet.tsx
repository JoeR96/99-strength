/** "Replace Bench Press": exercises for the same muscles first, or search the whole library. One tap picks. */

import { useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { useExerciseLibrary } from '@/hooks/useWorkouts';
import { shortExerciseName } from '@/lib/exerciseNames';
import type { ExerciseTemplate } from '@/types/workout';
import { EQUIPMENT_LABEL, searchExercises, similarExercises } from './replacement';

const muscle = (t: ExerciseTemplate) => {
  const group = t.muscleGroup?.replace(/_/g, ' ');
  return [group ? group.charAt(0).toUpperCase() + group.slice(1) : null, EQUIPMENT_LABEL[t.equipment]].filter(Boolean).join(' · ');
};

export function ReplaceExerciseSheet({
  name,
  title,
  description,
  onPick,
  onClose,
}: {
  /** The exercise being replaced; empty when adding one. */
  name: string;
  title?: string;
  description?: string;
  onPick: (template: ExerciseTemplate) => void;
  onClose: () => void;
}) {
  const { data, isLoading, isError } = useExerciseLibrary();
  const [query, setQuery] = useState('');
  const templates = data?.templates ?? [];
  const searching = query.trim() !== '' || name === '';
  const shown = searching ? searchExercises(templates, query) : similarExercises(templates, name);

  return (
    <Sheet
      title={title ?? `Replace ${shortExerciseName(name)}`}
      description={description ?? 'Same muscles first. Search for anything else.'}
      onClose={onClose}
      testId="replace-sheet"
      className="h-[92dvh] sm:h-[80dvh]"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input type="search" className="h-12 pl-10" placeholder="Search all exercises" aria-label="Search all exercises" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {isLoading && <p className="px-1 text-muted-foreground">Loading exercises…</p>}
      {isError && <p className="px-1 text-muted-foreground">The exercise list could not be loaded. Check your connection and try again.</p>}
      {data && shown.length === 0 && <p className="px-1 text-muted-foreground">Nothing matches. Try a shorter word.</p>}
      {shown.length > 0 && (
        <ListGroup>
          {shown.map((t) => (
            <ListRow key={t.name} label={t.name} description={muscle(t)} onClick={() => onPick(t)} />
          ))}
        </ListGroup>
      )}
    </Sheet>
  );
}
