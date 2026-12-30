/** Step 1 of starting a plan (`/plans/templates`): every ready-made plan, or build your own. */

import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { planTemplatesApi } from '@/api/planTemplates';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { daysPerWeek } from './planTemplateForm';
import { StepPage } from './StepPage';

export function ChoosePlanPage() {
  const list = useQuery({ queryKey: ['plans', 'templates', 'list'], queryFn: () => planTemplatesApi.list() });

  return (
    <StepPage step={1} title="Choose a plan" description="You can see everything in it before you start." backTo="/train">
      {list.isLoading && <div className="h-60 animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
      {list.isError && (
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p>Couldn't load the plans.</p>
          <Button variant="outline" className="h-11" onClick={() => void list.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {list.data && (
        <ul className="space-y-3">
          {list.data.map((t) => (
            <li key={t.key}>
              <Link
                to={`/plans/templates/${t.key}`}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold">{t.name}</span>
                  <span className="mt-0.5 block text-sm text-primary">
                    {daysPerWeek(t)} days a week · {t.programWeeks} weeks
                  </span>
                  <span className="mt-1.5 line-clamp-3 text-sm text-muted-foreground">{t.description}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ListGroup>
        <ListRow icon={<Plus className="text-primary" />} label="Build my own" description="Pick your days and exercises" to="/setup" />
      </ListGroup>
    </StepPage>
  );
}
