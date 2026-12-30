/**
 * You → Max heart rate and Heart-rate zones: two rows with their current value, each opening a short
 * form. Cardio tracks use them to judge easy sessions (average HR under the zone 2 ceiling) and hard
 * ones. Both are saved in one call, so each form sends the other's stored value along.
 */

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { cardioTracksApi } from '@/api/cardioTracks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import type { HeartRateZonesDto } from '@/types/cardioTracks';
import { isWhoopZones, validateZones, WHOOP_ZONES } from './heartRateZones';

const zonesKey = ['cardio-tracks', 'heart-rate-zones'] as const;

export function HeartRateRows() {
  const query = useQuery({ queryKey: zonesKey, queryFn: () => cardioTracksApi.getZones() });
  const [open, setOpen] = useState<'max' | 'zones' | null>(null);
  const zones = query.data;
  if (!zones) return null;
  const close = () => setOpen(null);

  return (
    <>
      <ListRow label="Max heart rate" value={zones.maxHeartRate ? `${zones.maxHeartRate} bpm` : 'Not set'} onClick={() => setOpen('max')} />
      <ListRow label="Heart-rate zones" value={isWhoopZones(zones.lowerPercents) ? 'WHOOP' : 'Custom'} onClick={() => setOpen('zones')} />
      {open === 'max' && <MaxHeartRateSheet zones={zones} onClose={close} />}
      {open === 'zones' && <ZonesSheet zones={zones} onClose={close} />}
    </>
  );
}

function useSaveZones(onSaved: () => void) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: ({ max, lowers }: { max: number | null; lowers: number[] }) => cardioTracksApi.setZones(max, isWhoopZones(lowers) ? null : lowers),
    onSuccess: (saved) => {
      queryClient.setQueryData(zonesKey, saved);
      toast.success('Heart rate saved');
      onSaved();
    },
    onError: () => toast.error('Could not save. Try again.'),
  });
  const save = (max: number | null, lowers: number[]) => {
    const problem = validateZones(max, lowers);
    setError(problem);
    if (!problem) mutation.mutate({ max, lowers });
  };
  return { save, error, saving: mutation.isPending };
}

function FormError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

export function MaxHeartRateSheet({ zones, onClose }: { zones: HeartRateZonesDto; onClose: () => void }) {
  const [max, setMax] = useState(zones.maxHeartRate?.toString() ?? '');
  const { save, error, saving } = useSaveZones(onClose);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save(max.trim() === '' ? null : Number(max), zones.lowerPercents);
  };
  return (
    <Sheet title="Max heart rate" description="Used to tell easy cardio from hard. Leave it empty to go by effort only." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="max-hr">Beats per minute</Label>
          <Input id="max-hr" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="190" className="mt-1 h-12" />
        </div>
        <FormError message={error} />
        <Button type="submit" className="h-12 w-full" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </form>
    </Sheet>
  );
}

export function ZonesSheet({ zones, onClose }: { zones: HeartRateZonesDto; onClose: () => void }) {
  const [floors, setFloors] = useState(zones.lowerPercents.map(String));
  const { save, error, saving } = useSaveZones(onClose);
  const max = zones.maxHeartRate;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save(max, floors.map(Number));
  };
  return (
    <Sheet title="Heart-rate zones" description="Where each zone starts, as a percentage of your max." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-5 gap-2">
          {floors.map((value, i) => {
            const upper = i === 4 ? 100 : Number(floors[i + 1]);
            return (
              <div key={i}>
                <Label htmlFor={`zone-${i + 1}`}>Z{i + 1}</Label>
                <Input
                  id={`zone-${i + 1}`}
                  inputMode="numeric"
                  value={value}
                  onChange={(e) => setFloors((current) => current.map((f, j) => (j === i ? e.target.value : f)))}
                  className="mt-1 h-12 px-2 text-center"
                />
                <p className="mt-1 text-center text-xs text-muted-foreground">
                  {max ? `${Math.round((max * Number(value)) / 100)}–${Math.round((max * upper) / 100)}` : `–${upper}%`}
                </p>
              </div>
            );
          })}
        </div>
        <FormError message={error} />
        <Button type="submit" className="h-12 w-full" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        {!isWhoopZones(floors.map(Number)) && (
          <Button type="button" variant="ghost" className="h-11 w-full" onClick={() => setFloors(WHOOP_ZONES.map(String))}>
            Use WHOOP zones
          </Button>
        )}
      </form>
    </Sheet>
  );
}
