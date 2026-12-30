/** One drill in the routine editor: name, dose, sides, cues and levels, with its place in the list. */

import { ArrowDown, ArrowUp, ChevronDown, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { DoseUnit, SideBias } from '@/types/mobility';
import { DrillLevelsEditor } from './DrillLevelsEditor';
import { selectClass } from './editorStyles';
import { FieldError } from './FieldError';
import type { DrillDraft, RoutineErrors } from './routineForm';

export function DrillSheet({
  drill,
  number,
  count,
  errors,
  onChange,
  onMove,
  onRemove,
  onClose,
}: {
  drill: DrillDraft;
  /** 1-based place in the routine. */
  number: number;
  count: number;
  errors: Pick<RoutineErrors, 'drill' | 'level'>;
  onChange: (patch: Partial<DrillDraft>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const e = errors.drill[drill.key] ?? {};
  const field = (key: 'name' | 'sets' | 'amount', label: string, extra?: React.ComponentProps<typeof Input>) => (
    <div className="space-y-1.5">
      <Label htmlFor={`drill-${key}`}>{label}</Label>
      <Input id={`drill-${key}`} className="h-12" value={drill[key]} aria-invalid={!!e[key]} aria-describedby={e[key] ? `drill-${key}-error` : undefined} onChange={(ev) => onChange({ [key]: ev.target.value })} {...extra} />
      <FieldError id={`drill-${key}-error`} message={e[key]} />
    </div>
  );

  return (
    <Sheet title={drill.name.trim() || 'New drill'} description={`Drill ${number} of ${count}`} onClose={onClose} testId="drill-sheet">
      {field('name', 'Drill name', { placeholder: 'Half-kneeling hip flexor stretch' })}
      <div className="grid grid-cols-3 gap-2">
        {field('sets', 'Sets', { inputMode: 'numeric' })}
        {field('amount', 'Amount', { inputMode: 'numeric' })}
        <div className="space-y-1.5">
          <Label htmlFor="drill-unit">Unit</Label>
          <select id="drill-unit" className={selectClass} value={drill.unit} onChange={(ev) => onChange({ unit: Number(ev.target.value) as DoseUnit })}>
            <option value={DoseUnit.Seconds}>seconds</option>
            <option value={DoseUnit.Breaths}>breaths</option>
            <option value={DoseUnit.Reps}>reps</option>
          </select>
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-3 px-1">
        <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={drill.perSide} onChange={(ev) => onChange({ perSide: ev.target.checked })} />
        Each side
      </label>
      <div className="space-y-1.5">
        <Label htmlFor="drill-cues">Cues (optional)</Label>
        <Input id="drill-cues" className="h-12" value={drill.cues} onChange={(ev) => onChange({ cues: ev.target.value })} placeholder="Squeeze the back glute, ribs down" />
      </div>
      <details className="group rounded-xl border border-border bg-card" open={Boolean(errors.level && drill.levels.some((l) => errors.level[l.key]))}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
          Extra set, standing version and levels
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-4 p-4 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="drill-extra">Extra set</Label>
            <select id="drill-extra" className={selectClass} value={drill.extraSetSide} onChange={(ev) => onChange({ extraSetSide: Number(ev.target.value) as SideBias })}>
              <option value={SideBias.None}>No extra set</option>
              <option value={SideBias.Left}>Extra set left</option>
              <option value={SideBias.Right}>Extra set right</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drill-standing">Standing version (optional)</Label>
            <Input id="drill-standing" className="h-12" value={drill.standingAlternative} onChange={(ev) => onChange({ standingAlternative: ev.target.value })} placeholder="For when the floor is out" />
          </div>
          <DrillLevelsEditor drill={drill} drillNumber={number} errors={errors.level} selectClass={selectClass} onChange={onChange} />
        </div>
      </details>
      <Button type="button" size="lg" className="w-full" onClick={onClose}>
        Done
      </Button>
      {count > 1 && (
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          {number > 1 && (
            <Button type="button" variant="outline" onClick={() => onMove(-1)}>
              <ArrowUp aria-hidden="true" />
              Move up
            </Button>
          )}
          {number < count && (
            <Button type="button" variant="outline" onClick={() => onMove(1)}>
              <ArrowDown aria-hidden="true" />
              Move down
            </Button>
          )}
        </div>
      )}
      <Button type="button" variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={onRemove}>
        <Trash2 aria-hidden="true" />
        Remove drill
      </Button>
    </Sheet>
  );
}
