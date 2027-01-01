/** One lift's estimated one-rep max, week by week. Deload weeks are marked and left out of the line. */

import { Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartAxisProps, chartColors, chartTooltipContentStyle } from '@/lib/chartTheme';
import { cn } from '@/lib/utils';
import { formatLocal, formatShortDate } from '@/lib/localDate';
import { headline, type LiftSeries, type StrengthPoint } from './strength';

/** "W3" within one plan. With an earlier plan behind it, week numbers would clash, so weeks go by date. */
function weekLabels(points: StrengthPoint[]): (week: number) => string {
  const anchor = points.find((p) => p.completedAt);
  if (points[0].week > 0 || !anchor) return (w) => `W${w}`;
  const dates = new Map(points.map((p) => [p.week, p.completedAt]));
  return (w) => formatShortDate(formatLocal(new Date(dates.get(w) ?? Date.parse(anchor.completedAt!) + (w - anchor.week) * 7 * 86_400_000)));
}

export function LiftChart({ lift, points }: { lift: LiftSeries; points: StrengthPoint[] }) {
  const head = headline(points);
  if (!head) return null;
  const training = points.filter((p) => !p.isDeloadWeek);
  const byWeek = new Map(points.map((p) => [p.week, p]));
  const first = points[0].week;
  const last = points[points.length - 1].week;
  // One row per week, so a skipped or deload week breaks the solid line and the dotted one bridges it.
  const data = Array.from({ length: last - first + 1 }, (_, i) => {
    const p = byWeek.get(first + i);
    return { week: first + i, e1rm: p && !p.isDeloadWeek ? p.e1rm : null };
  });
  const label = weekLabels(points);
  const deloads = points.filter((p) => p.isDeloadWeek).map((p) => p.week);

  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-label="Estimated 1RM">
      <p className="text-sm text-muted-foreground">Estimated 1RM</p>
      <p className="flex items-center gap-2.5">
        <span className="font-display text-4xl font-bold tabular-nums" data-testid="strength-latest">
          {head.latest} {lift.unit}
        </span>
        {training.length > 1 && (
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums',
              head.change > 0 ? 'bg-success/15 text-success' : head.change < 0 ? 'bg-destructive/15 text-destructive' : 'bg-foreground/[0.06] text-muted-foreground'
            )}
            data-testid="strength-change"
          >
            {head.change > 0 ? '+' : ''}
            {head.change} {lift.unit}
          </span>
        )}
      </p>
      {training.length > 1 ? (
        <div className="mt-3 h-44 w-full" data-testid="strength-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
              {deloads.map((w) => (
                <ReferenceArea
                  key={w}
                  x1={Math.max(first, w - 0.4)}
                  x2={Math.min(last, w + 0.4)}
                  fill={chartColors.mutedForeground}
                  fillOpacity={0.15}
                  label={{ value: 'Deload', position: 'insideTop', fontSize: 11, fill: chartColors.mutedForeground }}
                />
              ))}
              {first <= 0 && last > 0 && (
                <ReferenceLine x={0.5} stroke={chartColors.mutedForeground} strokeDasharray="3 3" label={{ value: 'New plan', position: 'insideTopLeft', fontSize: 11, fill: chartColors.mutedForeground }} />
              )}
              <XAxis
                dataKey="week"
                type="number"
                domain={[first, last]}
                ticks={data.map((d) => d.week)}
                {...chartAxisProps}
                tickFormatter={label}
                minTickGap={16}
              />
              <YAxis {...chartAxisProps} width={44} domain={['dataMin - 5', 'dataMax + 5']} tickFormatter={(v: number) => v.toFixed(0)} />
              <Tooltip contentStyle={chartTooltipContentStyle} labelFormatter={(w) => label(Number(w)).replace(/^W/, 'Week ')} formatter={(v) => [`${v} ${lift.unit}`, 'Estimated 1RM']} />
              <Line dataKey="e1rm" stroke={chartColors.primary} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" connectNulls dot={false} activeDot={false} tooltipType="none" isAnimationActive={false} />
              <Line dataKey="e1rm" stroke={chartColors.primary} strokeWidth={2.5} dot={{ r: 3, fill: chartColors.primary, stroke: 'none' }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">One more week and your trend shows here.</p>
      )}
    </section>
  );
}
