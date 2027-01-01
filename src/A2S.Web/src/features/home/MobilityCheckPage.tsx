/** The mobility check (`/mobility-check`): five tests, one per screen, each with last time beside it. Any can be skipped. */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Minus, Plus, Timer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGoBack } from '@/hooks/useGoBack';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMobilityChecks, useSaveMobilityCheck } from '@/hooks/useMobilityChecks';
import { FigureDrawing } from './ExercisePicture';
import { TESTS, toMeasurements, valuesOf, type CheckTest } from './mobilityChecks';

interface ResultRowProps {
  test: CheckTest;
  label: string;
  value: number | null;
  last: number | null;
  onChange: (value: number | null) => void;
}

function ResultRow({ test, label, value, last, onChange }: ResultRowProps) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const step = test.unit === 's' ? 5 : 0.5;
  const set = (v: number) => onChange(Math.min(test.max, Math.max(0, v)));
  const nudge = (by: number) => set(value === null ? (last ?? 0) : value + by);
  const id = `${test.key}-${label}`;

  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setInterval(() => {
      const seconds = Math.min(test.max, Math.round((Date.now() - startedAt) / 1000));
      onChange(seconds);
      if (seconds >= test.max) setStartedAt(null);
    }, 250);
    return () => window.clearInterval(timer);
  });

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="min-w-0 flex-1">
          <span className="block font-semibold">{label}</span>
          <span className="block text-sm text-muted-foreground">{last === null ? 'First time' : `Last time ${last} ${test.unit}`}</span>
        </label>
        <Button type="button" variant="outline" size="icon" className="size-11 rounded-full" onClick={() => nudge(-step)} aria-label={`Less, ${label}`}>
          <Minus aria-hidden="true" />
        </Button>
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={test.max}
          step="any"
          value={value ?? ''}
          placeholder="–"
          onChange={(e) => (e.target.value === '' ? onChange(null) : set(Number(e.target.value)))}
          className="w-16 px-1 text-center text-lg font-semibold tabular-nums"
        />
        <span className="w-6 text-sm text-muted-foreground">{test.unit}</span>
        <Button type="button" variant="outline" size="icon" className="size-11 rounded-full" onClick={() => nudge(step)} aria-label={`More, ${label}`}>
          <Plus aria-hidden="true" />
        </Button>
      </div>
      {test.unit === 's' && (
        <Button type="button" variant={startedAt === null ? 'outline' : 'tinted'} size="sm" className="w-full" onClick={() => setStartedAt(startedAt === null ? Date.now() : null)}>
          <Timer aria-hidden="true" />
          {startedAt === null ? 'Time it' : 'Stop'} <span className="sr-only">{label}</span>
        </Button>
      )}
    </div>
  );
}

export function MobilityCheckPage() {
  const leave = useGoBack('/progress?view=mobility');
  const navigate = useNavigate();
  const today = useLocalToday();
  const checks = useMobilityChecks();
  const save = useSaveMobilityCheck();
  const [at, setAt] = useState(0);
  const [values, setValues] = useState<(number | null)[][]>(() => TESTS.map((t) => (t.sided ? [null, null] : [null])));

  const test = TESTS[at];
  const isLast = at === TESTS.length - 1;
  const earlier = (checks.data ?? []).filter((c) => c.date < today).map((c) => valuesOf(test, c.results));
  const last = (side: number) => earlier.map((v) => v[side]).filter((v) => v !== null).at(-1) ?? null;
  const change = (side: number, value: number | null) => setValues((all) => all.map((v, i) => (i === at ? v.map((x, s) => (s === side ? value : x)) : v)));

  const next = () => {
    if (!isLast) return setAt(at + 1);
    const results = toMeasurements(values);
    if (!results) return toast('Measure at least one test to save the check.');
    save.mutate(
      { date: today, results },
      {
        onSuccess: () => navigate('/progress?view=mobility', { replace: true }),
        onError: () => toast.error("Couldn't save the check. Try again."),
      }
    );
  };
  const skipped = values[at].every((v) => v === null);

  return (
    <div className="flex min-h-dvh flex-col bg-background pt-[max(env(safe-area-inset-top),0.5rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <header className="flex min-h-11 items-center gap-1 px-2">
        <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full text-foreground" onClick={leave} aria-label="Close">
          <X className="size-6" aria-hidden="true" />
        </Button>
        <p className="text-sm text-muted-foreground">
          Mobility check, {at + 1} of {TESTS.length}
        </p>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 space-y-4 px-4 pb-4 pt-2">
        <div className="grid place-items-center rounded-2xl bg-[#daf1fb] p-4">
          <FigureDrawing name={test.figure} className="w-full max-w-64" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{test.name}</h1>
          <p className="mt-1.5">{test.how}</p>
        </div>
        {values[at].map((value, side) => (
          <ResultRow key={`${test.key}-${side}`} test={test} label={test.sided ? (side === 0 ? 'Left' : 'Right') : 'Result'} value={value} last={last(side)} onChange={(v) => change(side, v)} />
        ))}
      </main>
      <footer className="mx-auto flex w-full max-w-md gap-2 px-4 pt-2">
        {at > 0 && (
          <Button type="button" variant="outline" size="lg" onClick={() => setAt(at - 1)}>
            Back
          </Button>
        )}
        <Button type="button" size="lg" className="flex-1" onClick={next} disabled={save.isPending} data-testid="check-next">
          {save.isPending ? 'Saving…' : isLast ? 'Save check' : skipped ? 'Skip' : 'Next'}
        </Button>
      </footer>
    </div>
  );
}
