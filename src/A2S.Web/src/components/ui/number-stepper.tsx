import { Minus, Plus } from 'lucide-react';

import { cn } from '@/lib/utils';

interface NumberStepperProps {
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  /** Small text after the number: "min". */
  unit?: string;
  className?: string;
}

/** A big number between − and + buttons, for entering reps with one thumb (the AMRAP set). */
export function NumberStepper({ value, onChange, label, min = 0, max = 999, step = 1, unit, className }: NumberStepperProps) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  const btn = 'grid size-14 place-items-center rounded-full bg-foreground/[0.08] text-foreground transition-[background-color,scale] active:scale-[0.94] hover:bg-foreground/[0.12] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
  return (
    <div role="group" aria-label={label} className={cn('flex items-center justify-center gap-6', className)}>
      <button type="button" className={btn} onClick={() => set(value - step)} disabled={value <= min} aria-label={`Decrease ${label}`}>
        <Minus className="size-6" />
      </button>
      <output aria-live="polite" className="min-w-[2ch] text-center font-display text-6xl font-bold leading-none tabular-nums">
        {value}
        {unit && <span className="ml-1.5 font-text text-base font-normal text-muted-foreground">{unit}</span>}
      </output>
      <button type="button" className={btn} onClick={() => set(value + step)} disabled={value >= max} aria-label={`Increase ${label}`}>
        <Plus className="size-6" />
      </button>
    </div>
  );
}
