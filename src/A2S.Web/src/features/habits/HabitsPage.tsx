/**
 * Habits: one row per habit opening its settings, and twelve weeks of history.
 * Logging happens on Today.
 */

import { useMemo, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { cn } from '@/lib/utils';
import { useLocalToday } from '@/hooks/useLocalToday';
import {
  useArchiveHabit,
  useCreateHabit,
  useHabitHistory,
  useHabits,
  useUpdateHabit,
} from '@/hooks/useHabits';
import type { CreateHabitRequest, HabitDto } from '@/types/habits';
import { HabitHeatmap } from './HabitHeatmap';
import { HabitEditSheet } from './HabitEditSheet';
import { HabitIcon } from './HabitIcon';
import { heatmapStart } from './heatmap';
import { describeHabit, toUpdateRequest } from './habitForm';

type SheetState = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; habit: HabitDto };

export function HabitsPage() {
  const date = useLocalToday();
  const definitionsQuery = useHabits(true);
  const historyFrom = heatmapStart(date);
  const historyQuery = useHabitHistory(historyFrom, date);
  const createHabit = useCreateHabit();
  const updateHabit = useUpdateHabit();
  const archiveHabit = useArchiveHabit();

  const [sheet, setSheet] = useState<SheetState>({ mode: 'closed' });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const definitions = useMemo(() => definitionsQuery.data ?? [], [definitionsQuery.data]);
  const active = useMemo(() => definitions.filter((d) => !d.archived), [definitions]);
  const archived = definitions.filter((d) => d.archived);
  const selected = useMemo(() => active.find((d) => d.id === selectedId) ?? active[0] ?? null, [active, selectedId]);

  const save = (request: Omit<CreateHabitRequest, 'order'>, habit: HabitDto | null) => {
    if (habit) {
      updateHabit.mutate(
        { id: habit.id, request: toUpdateRequest(request, habit.order) },
        {
          onSuccess: () => {
            setSheet({ mode: 'closed' });
            toast.success(`${request.name} updated`);
          },
          onError: () => toast.error("Couldn't save the habit. Try again."),
        }
      );
    } else {
      const order = definitions.reduce((max, d) => Math.max(max, d.order), 0) + 1;
      createHabit.mutate(
        { ...request, order },
        {
          onSuccess: () => {
            setSheet({ mode: 'closed' });
            toast.success(`${request.name} added`);
          },
          onError: () => toast.error("Couldn't add the habit. Try again."),
        }
      );
    }
  };

  const archive = (habit: HabitDto, shouldArchive: boolean) => {
    archiveHabit.mutate(
      { id: habit.id, archive: shouldArchive },
      {
        onSuccess: () => {
          setSheet({ mode: 'closed' });
          toast.success(shouldArchive ? `${habit.name} archived` : `${habit.name} restored`);
        },
        onError: () => toast.error("Couldn't change that habit. Try again."),
      }
    );
  };

  const saving = createHabit.isPending || updateHabit.isPending || archiveHabit.isPending;

  return (
    <SubPage
      title="Habits"
      backTo="/settings"
      action={
        <Button type="button" variant="ghost" className="h-11 text-primary" onClick={() => setSheet({ mode: 'create' })} data-testid="new-habit">
          <Plus aria-hidden="true" />
          New
        </Button>
      }
    >
      {definitionsQuery.isLoading && <div className="h-60 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {definitionsQuery.isError && (
        <div className="rounded-xl border border-destructive/50 bg-card p-4" role="alert">
          <p className="text-sm text-foreground">Couldn't load habits.</p>
          <Button variant="outline" className="mt-3 h-11" onClick={() => void definitionsQuery.refetch()}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}
      {definitionsQuery.isSuccess && active.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="habit-list-empty">
          No habits yet. Tap New to add one, then tick it off on Today.
        </p>
      )}
      {active.length > 0 && (
        <ListGroup>
          {active.map((habit) => (
            <ListRow
              key={habit.id}
              icon={<HabitIcon icon={habit.icon} type={habit.type} />}
              label={habit.name}
              description={describeHabit(habit)}
              onClick={() => setSheet({ mode: 'edit', habit })}
            />
          ))}
        </ListGroup>
      )}

      {active.length > 0 && (
        <section aria-labelledby="habits-history-heading" className="space-y-2">
          <h2 id="habits-history-heading" className="text-section">
            Last 12 weeks
          </h2>
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Choose a habit">
            {active.map((habit) => (
              <button
                key={habit.id}
                type="button"
                role="tab"
                aria-selected={selected?.id === habit.id}
                onClick={() => setSelectedId(habit.id)}
                className={cn(
                  'h-11 shrink-0 rounded-full border px-4 text-sm font-medium',
                  selected?.id === habit.id ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'
                )}
              >
                {habit.name}
              </button>
            ))}
          </div>
          {historyQuery.isError && (
            <p className="text-sm text-muted-foreground" role="alert">
              Couldn't load history.
            </p>
          )}
          {selected && !historyQuery.isError && <HabitHeatmap habit={selected} history={historyQuery.data} to={date} />}
        </section>
      )}

      {archived.length > 0 && (
        <details className="rounded-lg border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Archived ({archived.length})</summary>
          <ul className="mt-3 space-y-2">
            {archived.map((habit) => (
              <li key={habit.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">{habit.name}</span>
                <Button variant="outline" size="sm" className="h-11" onClick={() => archive(habit, false)}>
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {sheet.mode !== 'closed' && (
        <HabitEditSheet
          key={sheet.mode === 'edit' ? sheet.habit.id : 'create'}
          open
          habit={sheet.mode === 'edit' ? sheet.habit : null}
          onClose={() => setSheet({ mode: 'closed' })}
          onSave={save}
          onArchive={archive}
          saving={saving}
        />
      )}
    </SubPage>
  );
}
