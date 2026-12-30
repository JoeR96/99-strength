/** Everything a ready-made plan sets up (`/plans/templates/:key`), before you start it. Each session opens its exercises. */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { planTemplatesApi, type PlanTemplatePhase, type PlanTemplatePreview, type PlanTemplateSession } from '@/api/planTemplates';
import { SubPage } from '@/components/layout/SubPage';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { shortExerciseName } from '@/lib/exerciseNames';
import { phaseTypeLabel } from '@/types/plan';
import { daysPerWeek, formatShortDate } from './planTemplateForm';

type Open = { kind: 'session'; session: PlanTemplateSession } | { kind: 'phases' } | { kind: 'home' } | null;

function summary({ exercises }: PlanTemplateSession): string {
  const first = exercises.slice(0, 2).map((e) => shortExerciseName(e.name)).join(', ');
  return exercises.length > 2 ? `${first} + ${exercises.length - 2} more` : first;
}

function SessionSheet({ session, onClose }: { session: PlanTemplateSession; onClose: () => void }) {
  return (
    <Sheet title={session.label} description={`About ${session.estimatedMinutes} min`} onClose={onClose}>
      <ListGroup>
        {session.warmUp && <ListRow label="Warm-up" description={session.warmUp} />}
        {session.exercises.map((e) => (
          <ListRow key={`${e.slot}-${e.name}`} label={shortExerciseName(e.name)} description={[e.prescription, e.note].filter(Boolean).join(' · ')} />
        ))}
        {session.finisher && <ListRow label="Finisher" description={session.finisher} />}
      </ListGroup>
    </Sheet>
  );
}

const phaseName = (phase: PlanTemplatePhase) => phaseTypeLabel[phase.type];

function PhasesSheet({ template, onClose }: { template: PlanTemplatePreview; onClose: () => void }) {
  return (
    <Sheet title="Phases" description="Dates if you start on the next Monday." onClose={onClose}>
      <ListGroup>
        {template.phases.map((p) => (
          <ListRow key={p.from} label={phaseName(p)} description={p.note ?? undefined} value={`${formatShortDate(p.from)} to ${formatShortDate(p.to)}`} />
        ))}
      </ListGroup>
    </Sheet>
  );
}

function HomeSheet({ template, onClose }: { template: PlanTemplatePreview; onClose: () => void }) {
  return (
    <Sheet title="Outside the gym" onClose={onClose}>
      {template.cardioTracks.length > 0 && (
        <ListGroup label="Cardio">
          {template.cardioTracks.map((t) => (
            <ListRow key={t.name} label={t.name} description={t.description} />
          ))}
        </ListGroup>
      )}
      {template.routines.length > 0 && (
        <ListGroup label="Home routines">
          {template.routines.map((r) => (
            <ListRow key={r.name} label={r.name} description={r.drills.map((d) => d.name).join(', ')} value={`${r.targetMinutes} min`} />
          ))}
        </ListGroup>
      )}
    </Sheet>
  );
}

export function PlanDetailsPage() {
  const { key = '' } = useParams<{ key: string }>();
  const query = useQuery({ queryKey: ['plans', 'templates', key], queryFn: () => planTemplatesApi.get(key) });
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const template = query.data;

  const minutes = template?.sessions.length ? Math.round(template.sessions.reduce((sum, s) => sum + s.estimatedMinutes, 0) / template.sessions.length / 5) * 5 : null;
  const tiles = template
    ? ([[daysPerWeek(template), 'days a week'], [template.programWeeks, 'weeks'], ...(minutes ? [[minutes, 'min a session']] : [])] as [number, string][])
    : [];
  const home = template ? [...template.cardioTracks, ...template.routines].map((x) => x.name) : [];

  return (
    <SubPage
      title={template?.name ?? 'Plan'}
      backTo="/plans/templates"
      footer={
        template && (
          <Button asChild size="lg" className="w-full">
            <Link to={`/plans/templates/${key}/start`}>Use this plan</Link>
          </Button>
        )
      }
    >
      {query.isLoading && <div className="h-72 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {query.isError && (
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p>Couldn't load this plan.</p>
          <Button variant="outline" className="h-11" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {template && (
        <>
          <p className="px-1 text-muted-foreground">{template.description}</p>
          <dl className="grid auto-cols-fr grid-flow-col gap-2">
            {tiles.map(([n, text]) => (
              <div key={text} className="flex flex-col-reverse rounded-xl border border-border bg-card px-1 py-3 text-center">
                <dt className="text-xs text-muted-foreground">{text}</dt>
                <dd className="text-2xl font-bold tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
          {template.sessions.length > 0 && (
            <ListGroup label="Your week">
              {template.sessions.map((session) => (
                <ListRow key={session.liftDay} label={session.label} description={summary(session)} onClick={() => setOpen({ kind: 'session', session })} />
              ))}
            </ListGroup>
          )}
          {(template.phases.length > 0 || home.length > 0) && (
            <ListGroup>
              {template.phases.length > 0 && (
                <ListRow label="Phases" description={[...new Set(template.phases.map(phaseName))].join(', then ')} onClick={() => setOpen({ kind: 'phases' })} />
              )}
              {home.length > 0 && <ListRow label="Cardio and home routines" description={home.join(', ')} onClick={() => setOpen({ kind: 'home' })} />}
            </ListGroup>
          )}
        </>
      )}
      {open?.kind === 'session' && <SessionSheet session={open.session} onClose={close} />}
      {template && open?.kind === 'phases' && <PhasesSheet template={template} onClose={close} />}
      {template && open?.kind === 'home' && <HomeSheet template={template} onClose={close} />}
    </SubPage>
  );
}
