/**
 * The top of Progress: "am I getting stronger?" in one look. Pick a lift, see its estimated one-rep max
 * now and its change over the range, then the weekly trend. Built from the sets you logged.
 */

import { useMemo, useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { chartAxisProps, chartColors, chartTooltipContentStyle } from '@/lib/chartTheme';
import { cn } from '@/lib/utils';
import { useWorkoutHistory } from '@/hooks/useWorkouts';
import { headline, lastWeeks, strengthLifts } from './strength';

type Range = '4' | '12' | 'all';
const RANGES: { value: Range; label: string }[] = [
  { value: '4', label: '4 weeks' },
  { value: '12', label: '12 weeks' },
  { value: 'all', label: 'All' },
];

export function StrengthCard({ workoutId }: { workoutId?: string }) {
  const history = useWorkoutHistory(workoutId, true);
  const lifts = useMemo(() => strengthLifts(history.data), [history.data]);
  const [picked, setPicked] = useState<string | null>(null);
  const [range, setRange] = useState<Range>('12');
  const lift = lifts.find((l) => l.exerciseId === picked) ?? lifts[0];
  const points = lift ? lastWeeks(lift.points, range === 'all' ? null : Number(range)) : [];
  const head = headline(points);

  return (
    <section aria-labelledby="strength-heading" className="space-y-4 rounded-xl border border-border bg-card p-4" data-testid="strength-card">
      <h2 id="strength-heading" className="text-section">
        Strength
      </h2>

      {history.isLoading && <div className="h-48 animate-pulse rounded-lg bg-muted" aria-hidden="true" />}

      {history.isError && (
        <div role="alert" className="space-y-3">
          <p className="text-sm">Couldn't load your lifts.</p>
          <Button variant="outline" className="h-11" onClick={() => void history.refetch()}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}

      {history.isSuccess && lifts.length === 0 && (
        <p className="rounded-md bg-foreground/[0.04] p-4 text-center text-sm text-muted-foreground" data-testid="strength-empty">
          Finish a workout and your lifts show up here.
        </p>
      )}

      {lift && head && (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label="Lift">
            {lifts.map((l) => {
              const on = l.exerciseId === lift.exerciseId;
              return (
                <button
                  key={l.exerciseId}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPicked(l.exerciseId)}
                  className={cn(
                    'min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? 'bg-primary text-primary-foreground' : 'bg-foreground/[0.06] text-foreground hover:bg-foreground/[0.1]',
                  )}
                >
                  {l.name}
                </button>
              );
            })}
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Estimated 1RM</p>
            <p className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold tabular-nums" data-testid="strength-latest">
                {head.latest} {lift.unit}
              </span>
              {points.length > 1 && (
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums',
                    head.change > 0 ? 'bg-success/15 text-success' : head.change < 0 ? 'bg-destructive/15 text-destructive' : 'bg-foreground/[0.06] text-muted-foreground',
                  )}
                  data-testid="strength-change"
                >
                  {head.change > 0 ? '+' : ''}
                  {head.change} {lift.unit}
                </span>
              )}
            </p>
          </div>

          {points.length > 1 && (
            <div className="h-44 w-full" data-testid="strength-chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <XAxis dataKey="week" {...chartAxisProps} tickFormatter={(w: number) => `W${w}`} minTickGap={16} />
                  <YAxis {...chartAxisProps} width={44} domain={['dataMin - 5', 'dataMax + 5']} tickFormatter={(v: number) => v.toFixed(0)} />
                  <Tooltip
                    contentStyle={chartTooltipContentStyle}
                    labelFormatter={(w) => `Week ${w}`}
                    formatter={(v) => [`${v} ${lift.unit}`, 'Estimated 1RM']}
                  />
                  <Line type="monotone" dataKey="e1rm" stroke={chartColors.primary} strokeWidth={2.5} dot={{ r: 3, fill: chartColors.primary, stroke: 'none' }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <SegmentedControl label="Range" value={range} onChange={setRange} options={RANGES} />
        </>
      )}
    </section>
  );
}
