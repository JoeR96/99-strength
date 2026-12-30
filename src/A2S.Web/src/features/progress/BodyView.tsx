/** Progress, Body: the weight trend against the plan's checkpoints, with the lists behind a tap. */

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { WeighInSheet } from '@/features/today/WeighInSheet';
import { useWeighIn } from '@/features/today/useWeighIn';
import { useWeightTrend } from '@/hooks/useBodyWeight';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useActivePlan } from '@/hooks/usePlan';
import { addDays, compareLocalDates, formatDayLabel } from '@/lib/localDate';
import { CheckpointsList } from './CheckpointsList';
import { WeightTrendChart } from './WeightTrendChart';

const TREND_DAYS = 90;

export function BodyView() {
  const date = useLocalToday();
  const trend = useWeightTrend(addDays(date, -(TREND_DAYS - 1)), date);
  const plan = useActivePlan().data ?? null;
  const weighIn = useWeighIn(date);
  const [open, setOpen] = useState<'checkpoints' | 'weighIns' | 'log' | null>(null);

  if (trend.isLoading) return <div className="h-72 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (!trend.data) {
    return (
      <section className="rounded-xl border border-destructive/50 bg-card p-4" role="alert">
        <p>Couldn't load your weight trend.</p>
        <Button variant="outline" className="mt-3" onClick={() => void trend.refetch()}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </section>
    );
  }

  const checkpoints = plan?.checkpoints ?? [];
  const passed = checkpoints.filter((c) => compareLocalDates(c.date, date) <= 0).length;
  const weighIns = [...trend.data.points].reverse();
  const last = weighIns[0];
  const close = () => setOpen(null);

  return (
    <>
      <WeightTrendChart trend={trend.data} checkpoints={checkpoints} startDate={plan?.startDate} startKg={plan?.startWeightKg} today={date} />
      <Button type="button" variant="tinted" className="w-full" onClick={() => setOpen('log')}>
        {weighIn.kg === null ? 'Log today’s weight' : 'Change today’s weight'}
      </Button>
      {(checkpoints.length > 0 || last) && (
        <ListGroup>
          {checkpoints.length > 0 && <ListRow label="Checkpoints" description={`${passed} passed, ${checkpoints.length - passed} to come`} onClick={() => setOpen('checkpoints')} />}
          {last && (
            <ListRow
              label="Weigh-ins"
              description={`Last: ${last.kg.toFixed(1)} kg, ${last.date === date ? 'today' : formatDayLabel(last.date)}`}
              onClick={() => setOpen('weighIns')}
            />
          )}
        </ListGroup>
      )}
      {open === 'log' && <WeighInSheet valueKg={weighIn.kg} onSave={(kg) => weighIn.save(kg, close)} onClose={close} saving={weighIn.saving} />}
      {open === 'checkpoints' && (
        <Sheet title="Checkpoints" description="Your trend on each date against the plan" onClose={close}>
          <CheckpointsList checkpoints={checkpoints} points={trend.data.points} today={date} />
        </Sheet>
      )}
      {open === 'weighIns' && (
        <Sheet title="Weigh-ins" description="The last 90 days" onClose={close}>
          <ListGroup>
            {weighIns.map((p) => (
              <ListRow key={p.date} label={formatDayLabel(p.date)} value={<span className="text-base tabular-nums text-foreground">{p.kg.toFixed(1)} kg</span>} />
            ))}
          </ListGroup>
        </Sheet>
      )}
    </>
  );
}
