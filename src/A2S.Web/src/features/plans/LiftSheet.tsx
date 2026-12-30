/** One number of "Your lifts": the training max (with the Hevy set it was worked out from) or the start weight. */

import { useState } from 'react';
import type { SuggestedPlanInput } from '@/api/suggestedPlans';
import type { StartingNumberSuggestion } from '@/api/workouts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { suggestionLine } from '@/features/suggestions/startingNumbers';
import { buildApplyRequest, liftName, START_WEIGHT_KEY } from './planTemplateForm';

export function LiftSheet({
  input,
  value,
  suggestion,
  onSave,
  onClose,
}: {
  input: SuggestedPlanInput;
  value: string;
  suggestion: StartingNumberSuggestion | null;
  onSave: (value: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const isWeight = input.key === START_WEIGHT_KEY;

  return (
    <Sheet title={liftName(input)} description={isWeight ? 'What you weigh now. Your weight trend starts here.' : 'About 90% of your best single.'} onClose={onClose}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const problem = buildApplyRequest([input], { [input.key]: text }, '').errors[input.key];
          if (problem) setError(problem);
          else onSave(text.trim());
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="lift-value">
            {isWeight ? 'Weight' : 'Training max'} ({input.unit})
          </Label>
          <Input
            id="lift-value"
            inputMode="decimal"
            autoComplete="off"
            className="h-12"
            value={text}
            onChange={(e) => {
              setError(null);
              setText(e.target.value);
            }}
            aria-invalid={error !== null}
            aria-describedby={error ? 'lift-error' : undefined}
          />
        </div>
        {error && (
          <p id="lift-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {suggestion && <p className="text-sm text-muted-foreground">{suggestionLine(suggestion)}</p>}
        <Button type="submit" size="lg" className="w-full">
          Save
        </Button>
        {input.optional && (
          <Button type="button" variant="ghost" className="w-full" onClick={() => onSave('')}>
            Set it later
          </Button>
        )}
      </form>
    </Sheet>
  );
}
