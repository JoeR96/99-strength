/** Progress (`/progress?view=strength|body|cardio|mobility`): one question at a time, each with its details behind a tap. */

import { useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { CardioView } from '@/features/cardio/CardioView';
import { MobilityView } from '@/features/home/MobilityView';
import { BodyView } from './BodyView';
import { StrengthView } from './StrengthView';

type View = 'strength' | 'body' | 'cardio' | 'mobility';
const VIEWS: { value: View; label: string }[] = [
  { value: 'strength', label: 'Strength' },
  { value: 'body', label: 'Body' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Mobility' },
];

export function ProgressPage() {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.value === params.get('view'))?.value ?? 'strength';

  return (
    <div className="min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] lg:min-h-dvh bg-background">
      <Navbar />
      <main className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
        <h1 className="text-hero">Progress</h1>
        <SegmentedControl label="Show" options={VIEWS} value={view} onChange={(v) => setParams(v === 'strength' ? {} : { view: v }, { replace: true })} />
        {view === 'strength' && <StrengthView />}
        {view === 'body' && <BodyView />}
        {view === 'cardio' && <CardioView />}
        {view === 'mobility' && <MobilityView />}
      </main>
    </div>
  );
}
