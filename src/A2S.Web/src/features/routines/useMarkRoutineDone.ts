/** Records a home routine as done today, whether or not it is on today's plan (offline it queues). */

import toast from 'react-hot-toast';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useActivePlan, useCompleteSession, useToday } from '@/hooks/usePlan';
import type { DrillWorkDto, MobilityRoutineDto } from '@/types/mobility';
import { SessionKind, SessionStatus } from '@/types/plan';

export function useMarkRoutineDone(routine: Pick<MobilityRoutineDto, 'id' | 'name'>) {
  const date = useLocalToday();
  const plan = useActivePlan();
  const today = useToday(date);
  const complete = useCompleteSession();
  const session = today.data?.sessions.find((s) => s.kind === SessionKind.Mobility && s.mobilityRoutineId === routine.id);

  const mark = (details: { drillTicks?: boolean[]; durationMinutes?: number; work?: DrillWorkDto[] }, onDone?: () => void) => {
    if (!plan.data) return;
    complete.mutate(
      { planId: plan.data.id, request: { date, kind: SessionKind.Mobility, mobilityRoutineId: routine.id, ...details }, label: session?.label ?? routine.name },
      {
        onSuccess: (outcome) => {
          toast.success(outcome.queued ? `${routine.name} done. It will sync when you're back online.` : `${routine.name} done`);
          onDone?.();
        },
        onError: () => toast.error("Couldn't mark that done. Try again."),
      }
    );
  };

  return {
    mark,
    /** The plan and today's sessions have been read, so `done` can be trusted. */
    ready: !plan.isLoading && !today.isLoading,
    /** Sessions are kept with the plan; without one there is nowhere to record it. */
    hasPlan: Boolean(plan.data),
    done: session?.status === SessionStatus.Done || complete.isSuccess,
    saving: complete.isPending,
    failed: complete.isError,
  };
}
