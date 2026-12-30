import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { parseKg } from './weighIn';

/** Types in today's weight. Saving the same number again just closes. */
export function WeighInSheet({ valueKg, onSave, onClose, saving = false }: { valueKg: number | null; onSave: (kg: number) => void; onClose: () => void; saving?: boolean }) {
  const [draft, setDraft] = useState(valueKg === null ? '' : String(valueKg));
  const [error, setError] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const kg = parseKg(draft);
    if (kg === null) setError(true);
    else if (kg === valueKg) onClose();
    else onSave(kg);
  };
  return (
    <Sheet title="Weigh-in" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="weigh-in-kg">Weight today (kg)</Label>
          <Input
            id="weigh-in-kg"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            placeholder="94.6"
            className="h-14 text-xl"
            value={draft}
            onChange={(e) => {
              setError(false);
              setDraft(e.target.value);
            }}
            aria-invalid={error || undefined}
            aria-describedby={error ? 'weigh-in-error' : undefined}
          />
          {error && (
            <p id="weigh-in-error" role="alert" className="text-sm text-destructive">
              Enter a weight in kg, like 94.6
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </form>
    </Sheet>
  );
}
