/**
 * Create or edit a routine: name, kind and length, then one row per drill that opens its fields in a sheet.
 * When editing, a changed name or length is saved first, then the drills. The server refuses to delete a
 * routine that a plan's week still schedules. A follow-along is just a link and minutes.
 */

import { useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { cn } from '@/lib/utils';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { useGoBack } from '@/hooks/useGoBack';
import { useFormDraft } from '@/hooks/useFormDraft';
import { DraftRestorePrompt } from '@/components/shared/DraftRestorePrompt';
import { UnsavedChangesGuard } from '@/components/shared/UnsavedChangesGuard';
import {
  useCreateMobilityRoutine,
  useDeleteMobilityRoutine,
  useMobilityRoutine,
  useReplaceDrills,
  useUpdateMobilityRoutine,
} from '@/hooks/useMobilityRoutines';
import { MobilityRoutineKind, routineKindLabel, type MobilityRoutineDto } from '@/types/mobility';
import { shortDose } from './drillLevels';
import { DrillSheet } from './DrillSheet';
import { FieldError } from './FieldError';
import {
  draftFromRoutine,
  emptyDrill,
  emptyRoutine,
  hasErrors,
  moveDrill,
  newLevelKey,
  toDrillDtos,
  validateRoutine,
  type DrillDraft,
  type RoutineDraft,
  type RoutineErrors,
} from './routineForm';
import { estimateMinutes } from './routinePlayer';

/** The server's explanation when it sent one (a ProblemDetails `detail`), otherwise the fallback. */
function serverMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { detail?: string } } } | null)?.response?.data;
  return data?.detail || fallback;
}

/** Bump when RoutineDraft changes shape, so an old draft is dropped instead of restored. */
const ROUTINE_DRAFT_VERSION = 2;

/** The draft without the drills' row keys (random per load), so "unchanged" means unchanged. */
function comparable(draft: RoutineDraft): RoutineDraft {
  return { ...draft, drills: draft.drills.map((d) => ({ ...d, key: '', levels: d.levels.map((l) => ({ ...l, key: '' })) })) };
}

/** A restored draft gets fresh row keys. */
function withKeys(draft: RoutineDraft): RoutineDraft {
  return {
    ...draft,
    drills: draft.drills.map((d) => ({ ...d, key: emptyDrill().key, levels: (d.levels ?? []).map((l) => ({ ...l, key: newLevelKey() })) })),
  };
}

export function RoutineEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { routine, isLoading } = useMobilityRoutine(id);

  if (id !== undefined && isLoading) return <p className="p-4 text-muted-foreground">Loading…</p>;
  if (id !== undefined && !routine) return <Navigate to="/train" replace />;
  return <RoutineForm key={routine?.id ?? 'new'} routine={routine} />;
}

function RoutineForm({ routine }: { routine: MobilityRoutineDto | undefined }) {
  const id = routine?.id;
  const editing = routine !== undefined;
  const navigate = useNavigate();
  const goBack = useGoBack('/train');
  const create = useCreateMobilityRoutine();
  const replace = useReplaceDrills();
  const update = useUpdateMobilityRoutine();
  const remove = useDeleteMobilityRoutine();
  const { confirm, ConfirmDialog } = useConfirmDialog();

  const [initial] = useState<RoutineDraft>(() => (routine ? draftFromRoutine(routine) : emptyRoutine()));
  const [draft, setDraft] = useState<RoutineDraft>(initial);
  const [submitted, setSubmitted] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const saved = useRef(false);
  const unsaved = useFormDraft({ key: `routine:${id ?? 'new'}`, version: ROUTINE_DRAFT_VERSION, value: comparable(draft), initial: comparable(initial) });

  const errors: RoutineErrors = useMemo(() => validateRoutine(draft), [draft]);
  const shown: RoutineErrors = submitted ? errors : { drill: {}, level: {} };
  const followAlong = draft.kind === MobilityRoutineKind.FollowAlong;
  const saving = create.isPending || replace.isPending || update.isPending || remove.isPending;
  const estimate = useMemo(
    () =>
      followAlong || hasErrors({ ...errors, name: undefined, targetMinutes: undefined })
        ? null
        : estimateMinutes({ id: '', name: '', targetMinutes: 1, drills: toDrillDtos(draft) }),
    [draft, errors, followAlong]
  );

  const updateDrill = (key: string, patch: Partial<DrillDraft>) =>
    setDraft((d) => ({ ...d, drills: d.drills.map((x) => (x.key === key ? { ...x, ...patch } : x)) }));

  const openAt = draft.drills.findIndex((d) => d.key === openKey);
  const opened = draft.drills[openAt];
  const removeDrill = (key: string) => {
    setDraft((d) => ({ ...d, drills: d.drills.filter((x) => x.key !== key) }));
    setOpenKey(null);
  };
  const addDrill = () => {
    const drill = emptyDrill();
    setDraft((d) => ({ ...d, drills: [...d.drills, drill] }));
    setOpenKey(drill.key);
  };
  /** A drill closed without a name was never meant. */
  const closeDrill = () => (opened && !opened.name.trim() ? removeDrill(opened.key) : setOpenKey(null));
  const drillProblem = (drill: DrillDraft) => Object.values(shown.drill[drill.key] ?? {})[0] ?? drill.levels.flatMap((l) => Object.values(shown.level[l.key] ?? {}))[0];

  const save = () => {
    setSubmitted(true);
    if (hasErrors(errors)) {
      toast.error('Fix the highlighted fields first');
      return;
    }
    const drills = toDrillDtos(draft);
    const onSuccess = () => {
      saved.current = true;
      unsaved.clear();
      toast.success(editing ? 'Routine saved' : 'Routine created');
      goBack();
    };
    const onError = (error: unknown) => toast.error(serverMessage(error, "Couldn't save the routine. Try again."));
    const name = draft.name.trim();
    const targetMinutes = Number(draft.targetMinutes);
    const kind = draft.kind ?? MobilityRoutineKind.Stretch;
    const followAlongUrl = followAlong ? (draft.followAlongUrl ?? '').trim() : null;
    if (!editing || !id) {
      create.mutate({ name, targetMinutes, drills, kind, followAlongUrl }, { onSuccess, onError });
      return;
    }
    const detailsChanged =
      name !== routine.name ||
      targetMinutes !== routine.targetMinutes ||
      kind !== (routine.kind ?? MobilityRoutineKind.Stretch) ||
      (followAlongUrl ?? null) !== (routine.followAlongUrl ?? null);
    // A follow-along has no drills to save; switching away from one saves the drills first so the kind change is valid.
    const saveDrills = followAlong ? onSuccess : () => replace.mutate({ id, drills }, { onSuccess, onError });
    const saveDetails = (then: () => void) => update.mutate({ id, request: { name, targetMinutes, kind, followAlongUrl } }, { onSuccess: then, onError });
    const wasFollowAlong = routine.kind === MobilityRoutineKind.FollowAlong;
    if (!detailsChanged) saveDrills();
    else if (wasFollowAlong && !followAlong) replace.mutate({ id, drills }, { onSuccess: () => saveDetails(onSuccess), onError });
    else saveDetails(saveDrills);
  };

  const askToDelete = async () => {
    if (!routine) return;
    const confirmed = await confirm({
      title: `Delete ${routine.name}?`,
      description: 'The routine and its drills go for good. Sessions you have already done stay in your history.',
      confirmLabel: 'Delete',
      cancelLabel: 'Keep it',
      variant: 'destructive',
    });
    if (!confirmed) return;
    remove.mutate(routine.id, {
      onSuccess: () => {
        saved.current = true;
        unsaved.clear();
        toast.success(`${routine.name} deleted`);
        navigate('/train');
      },
      onError: (error) => toast.error(serverMessage(error, "Couldn't delete the routine. Try again.")),
    });
  };

  const row = 'flex min-h-14 items-center gap-3 px-4';
  const inline = 'h-11 min-w-0 flex-1 bg-transparent text-right text-muted-foreground placeholder:text-muted-foreground/70 focus:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md';

  return (
    <SubPage
      title={editing ? `Edit ${routine.name}` : 'New routine'}
      backTo="/train"
      action={
        <Button type="button" size="sm" className="mr-2 rounded-full" onClick={save} disabled={saving} data-testid="save-routine">
          {saving ? 'Saving…' : 'Save'}
        </Button>
      }
    >
      <UnsavedChangesGuard
        when={() => unsaved.isDirty && !saved.current}
        detail="Your changes stay on this phone, and you can restore them next time you open this routine."
      />
      {unsaved.pendingDraft && (
        <DraftRestorePrompt savedAt={unsaved.pendingDraft.savedAt} onRestore={() => setDraft(withKeys(unsaved.restore()))} onDiscard={unsaved.discard} />
      )}

      <div className="space-y-1.5">
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          <div className={row}>
            <label htmlFor="routine-name">Name</label>
            <input id="routine-name" className={inline} value={draft.name} placeholder="Evening reset" aria-invalid={!!shown.name} aria-describedby={shown.name ? 'routine-name-error' : undefined} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
          </div>
          <div className={row}>
            <label htmlFor="routine-kind">Kind</label>
            <select id="routine-kind" className={cn(inline, '[text-align-last:right]')} value={draft.kind ?? MobilityRoutineKind.Stretch} onChange={(e) => setDraft((d) => ({ ...d, kind: Number(e.target.value) as MobilityRoutineKind }))}>
              {Object.values(MobilityRoutineKind).map((k) => (
                <option key={k} value={k}>
                  {routineKindLabel[k]}
                </option>
              ))}
            </select>
          </div>
          {followAlong && (
            <div className={row}>
              <label htmlFor="routine-url">Video link</label>
              <input id="routine-url" inputMode="url" className={inline} value={draft.followAlongUrl ?? ''} placeholder="https://…" aria-invalid={!!shown.followAlongUrl} aria-describedby={shown.followAlongUrl ? 'routine-url-error' : undefined} onChange={(e) => setDraft((d) => ({ ...d, followAlongUrl: e.target.value }))} />
            </div>
          )}
          <div className={row}>
            <label htmlFor="routine-minutes">Length (min)</label>
            <input id="routine-minutes" inputMode="numeric" className={inline} value={draft.targetMinutes} aria-invalid={!!shown.targetMinutes} aria-describedby={shown.targetMinutes ? 'routine-minutes-error' : 'routine-minutes-hint'} onChange={(e) => setDraft((d) => ({ ...d, targetMinutes: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-1 px-1">
          <FieldError id="routine-name-error" message={shown.name} />
          <FieldError id="routine-url-error" message={shown.followAlongUrl} />
          <FieldError id="routine-minutes-error" message={shown.targetMinutes} />
          <p id="routine-minutes-hint" className="text-sm text-muted-foreground">
            {followAlong ? 'The video opens in a new tab. You log the minutes when you come back.' : estimate !== null ? `The drills take about ${estimate} min.` : ''}
          </p>
        </div>
      </div>

      {!followAlong && (
        <>
          {draft.drills.length > 0 && (
            <ListGroup label="Drills">
              {draft.drills.map((drill) => {
                const problem = drillProblem(drill);
                const dose = shortDose(Number(drill.sets) || 0, { unit: drill.unit, amount: Number(drill.amount) || 0 });
                return (
                  <ListRow
                    key={drill.key}
                    label={drill.name.trim() || 'New drill'}
                    description={problem ? <span className="text-destructive">{problem}</span> : `${dose}${drill.perSide ? ' each side' : ''}`}
                    onClick={() => setOpenKey(drill.key)}
                  />
                );
              })}
            </ListGroup>
          )}
          <Button type="button" variant="outline" className="w-full" onClick={addDrill} data-testid="add-drill">
            <Plus aria-hidden="true" />
            Add drill
          </Button>
          {shown.drills && <p className="px-1 text-sm text-destructive">{shown.drills}</p>}
        </>
      )}

      {editing && (
        <Button type="button" variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={() => void askToDelete()} disabled={saving} data-testid="delete-routine">
          Delete routine
        </Button>
      )}
      {opened && (
        <DrillSheet
          key={opened.key}
          drill={opened}
          number={openAt + 1}
          count={draft.drills.length}
          errors={shown}
          onChange={(patch) => updateDrill(opened.key, patch)}
          onMove={(by) => setDraft((d) => ({ ...d, drills: moveDrill(d.drills, openAt, by) }))}
          onRemove={() => removeDrill(opened.key)}
          onClose={closeDrill}
        />
      )}
      {ConfirmDialog}
    </SubPage>
  );
}
