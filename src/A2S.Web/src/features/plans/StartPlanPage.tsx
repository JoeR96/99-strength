/**
 * Steps 2 to 4 of starting a ready-made plan (`/plans/templates/:key/start?step=date|lifts|review`): the first
 * Monday, the training maxes (filled from Hevy where it can) and a review. The answers live here, so moving
 * between steps keeps them.
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { planTemplatesApi, replaceConfirmation, type ApplyPlanTemplateRequest } from '@/api/planTemplates';
import type { SuggestedPlanInput } from '@/api/suggestedPlans';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { hevyFallbackNote } from '@/features/suggestions/startingNumbers';
import { useCurrentWorkout } from '@/hooks/useWorkouts';
import { LiftSheet } from './LiftSheet';
import { buildApplyRequest, daysPerWeek, formatLongDate, liftName, mondaysFrom, snapToMonday, START_WEIGHT_KEY } from './planTemplateForm';
import { StepPage } from './StepPage';

type Step = 'date' | 'lifts' | 'review';

function serverMessage(error: unknown): string {
  const data = (error as { response?: { data?: { detail?: string; title?: string } } })?.response?.data;
  return data?.detail ?? data?.title ?? 'Could not start the plan. Check your connection and try again.';
}

export function StartPlanPage() {
  const { key = '' } = useParams<{ key: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const asked = params.get('step');
  const step: Step = asked === 'lifts' || asked === 'review' ? asked : 'date';
  const go = (to: Step) => setParams({ step: to });

  const query = useQuery({ queryKey: ['plans', 'templates', key], queryFn: () => planTemplatesApi.get(key) });
  const numbers = useQuery({ queryKey: ['plans', 'templates', key, 'starting-numbers'], queryFn: () => planTemplatesApi.startingNumbers(key), retry: false });
  const current = useCurrentWorkout();
  const template = query.data;

  const [picked, setPicked] = useState<string | null>(null);
  /** What the person typed; anything untouched follows Hevy, then the plan's own default. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<SuggestedPlanInput | null>(null);
  /** The server found a running plan the page did not know about. */
  const [conflict, setConflict] = useState<{ name: string; samePlan: boolean } | null>(null);

  const suggestionFor = (inputKey: string) => numbers.data?.items.find((i) => i.inputKey === inputKey)?.suggestion ?? null;
  const valueOf = (input: SuggestedPlanInput) => typed[input.key] ?? String(suggestionFor(input.key)?.valueKg ?? input.default ?? '');

  const apply = useMutation({
    mutationFn: (request: ApplyPlanTemplateRequest) => planTemplatesApi.apply(key, request),
    onSuccess: (result, request) => {
      if (result.alreadyStarted && !request.confirmReplace) {
        setConflict({ name: template?.name ?? 'This plan', samePlan: true });
        return;
      }
      for (const area of ['plans', 'workouts', 'habits']) void queryClient.invalidateQueries({ queryKey: [area] });
      toast.success('Plan started');
      navigate('/today');
    },
    onError: (error) => {
      const confirm = replaceConfirmation(error);
      if (confirm) setConflict({ name: confirm.activePlanName, samePlan: false });
    },
  });

  if (!template) {
    return (
      <StepPage step={2} title="When do you start?" description="Plans start on a Monday." backTo={`/plans/templates/${key}`}>
        {query.isError ? (
          <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
            <p>Couldn't load this plan.</p>
            <Button variant="outline" className="h-11" onClick={() => void query.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="h-60 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        )}
      </StepPage>
    );
  }

  const monday = picked ?? template.startDate;
  const lifts = template.inputs.filter((i) => i.key !== START_WEIGHT_KEY);

  if (step === 'date') {
    const choices = mondaysFrom(template.startDate, 4);
    return (
      <StepPage
        step={2}
        title="When do you start?"
        description="Plans start on a Monday."
        backTo={`/plans/templates/${key}`}
        footer={
          <Button size="lg" className="w-full" onClick={() => go('lifts')}>
            Continue
          </Button>
        }
      >
        <fieldset className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          <legend className="sr-only">First Monday</legend>
          {choices.map((date) => (
            <label key={date} className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4">
              {formatLongDate(date)}
              <input type="radio" name="start" className="size-5 accent-[var(--color-primary)]" checked={monday === date} onChange={() => setPicked(date)} />
            </label>
          ))}
        </fieldset>
        <div className="space-y-1.5 px-1">
          <Label htmlFor="start-date">Or another date</Label>
          <Input
            id="start-date"
            type="date"
            className="h-12"
            value={choices.includes(monday) ? '' : monday}
            onChange={(e) => {
              const snapped = snapToMonday(e.target.value);
              if (snapped) setPicked(snapped);
            }}
          />
          {!choices.includes(monday) && <p className="text-sm text-muted-foreground">Starts {formatLongDate(monday)}</p>}
        </div>
      </StepPage>
    );
  }

  if (step === 'lifts') {
    const note = hevyFallbackNote(numbers.data && { ...numbers.data, hevyMessage: null, items: [] }, numbers.isError);
    const describe = (input: SuggestedPlanInput) => {
      if (input.key === START_WEIGHT_KEY) return 'Your weight trend starts here';
      if (valueOf(input) === '') return 'Before its first session';
      return typed[input.key] === undefined ? 'From Hevy' : 'Set by you';
    };
    return (
      <StepPage
        step={3}
        title="Your lifts"
        description="A training max is about 90% of your best single."
        backTo={`/plans/templates/${key}/start`}
        footer={
          <>
            <Button size="lg" className="w-full" onClick={() => go('review')} disabled={numbers.isLoading}>
              Continue
            </Button>
            {lifts.some((i) => i.optional && valueOf(i) !== '') && (
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setTyped((t) => ({ ...t, ...Object.fromEntries(lifts.filter((i) => i.optional).map((i) => [i.key, ''])) }));
                  go('review');
                }}
              >
                Set them all later
              </Button>
            )}
          </>
        }
      >
        {numbers.isLoading ? (
          <div className="h-60 animate-pulse rounded-xl bg-muted" role="status">
            <span className="sr-only">Looking at your Hevy history</span>
          </div>
        ) : (
          <ListGroup>
            {template.inputs.map((input) => {
              const value = valueOf(input);
              return (
                <ListRow
                  key={input.key}
                  label={liftName(input)}
                  description={describe(input)}
                  value={value === '' ? <span className="text-primary">Set later</span> : <span className="text-base text-foreground">{`${value} ${input.unit}`}</span>}
                  onClick={() => setEditing(input)}
                />
              );
            })}
          </ListGroup>
        )}
        {note && <p className="px-1 text-sm text-muted-foreground">{note}</p>}
        {editing && (
          <LiftSheet
            input={editing}
            value={valueOf(editing)}
            suggestion={suggestionFor(editing.key)}
            onSave={(value) => {
              setTyped((t) => ({ ...t, [editing.key]: value }));
              setEditing(null);
            }}
            onClose={() => setEditing(null)}
          />
        )}
      </StepPage>
    );
  }

  const values = Object.fromEntries(template.inputs.map((i) => [i.key, valueOf(i)]));
  const later = lifts.filter((i) => values[i.key] === '');
  const maxes =
    later.length === 0 ? `All ${lifts.length} set` : later.length === lifts.length ? 'Set later' : later.length === 1 ? `${lifts.length - 1} set, ${liftName(later[0])} later` : `${lifts.length - later.length} set, ${later.length} later`;
  const running = conflict?.name ?? current.data?.name ?? null;
  const samePlan = conflict?.samePlan ?? template.alreadyStarted;

  const start = () => {
    // Someone who has read which plan stops has confirmed it.
    const { request, errors } = buildApplyRequest(template.inputs, values, monday, running !== null || samePlan);
    if (request) apply.mutate(request);
    else {
      toast.error(Object.values(errors)[0]);
      go('lifts');
    }
  };

  return (
    <StepPage
      step={4}
      title="Ready to start?"
      description="Tap anything to change it."
      backTo={`/plans/templates/${key}/start?step=lifts`}
      footer={
        <Button size="lg" className="w-full" onClick={start} disabled={apply.isPending || current.isLoading || numbers.isLoading}>
          {apply.isPending ? 'Starting…' : samePlan ? 'Start a fresh copy' : 'Start plan'}
        </Button>
      }
    >
      <ListGroup>
        <ListRow label="Plan" description={template.name} to="/plans/templates" />
        <ListRow label="Starts" description={formatLongDate(monday)} onClick={() => go('date')} />
        <ListRow label="Training days" description={`${daysPerWeek(template)} a week for ${template.programWeeks} weeks`} to={`/plans/templates/${key}`} />
        <ListRow label="Training maxes" description={maxes} onClick={() => go('lifts')} />
      </ListGroup>
      {(samePlan || running) && (
        <p className="px-1 text-sm text-muted-foreground" data-testid="replaces">
          {samePlan
            ? `${template.name} is already your plan. This starts a fresh copy; the one you are on is kept with its history.`
            : `${running} stops when this one starts. You can switch back from Train.`}
        </p>
      )}
      {apply.isError && !replaceConfirmation(apply.error) && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {serverMessage(apply.error)}
        </p>
      )}
    </StepPage>
  );
}
