/** The You tab: habits, then every setting on its own row with its current value. */

import { useState } from 'react';
import { CircleCheck, Download, FlaskConical } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { useHabitsToday } from '@/hooks/useHabits';
import { useLocalToday } from '@/hooks/useLocalToday';
import { ApiTokensRow } from './ApiTokensSettings';
import { exportData } from './exportData';
import { GymSessionRow } from './GymSessionRow';
import { HeartRateRows } from './HeartRateRows';
import { HevyAccountRow } from './HevyAccountRow';
import { HevySyncRows } from './HevySyncRows';
import { PushRows, type PushRowsProps } from './PushRows';
import { StartFreshRow } from './StartFreshRow';

export interface SettingsPageProps {
  /** Stories and tests stand in for the browser's push support. */
  push?: PushRowsProps;
}

export function SettingsPage({ push }: SettingsPageProps) {
  const [exporting, setExporting] = useState(false);
  const runExport = async () => {
    if (exporting) return;
    setExporting(true);
    await exportData();
    setExporting(false);
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] lg:min-h-dvh bg-background">
      <Navbar />
      <main className="container-page max-w-2xl space-y-6 py-4">
        <h1 className="text-hero">You</h1>

        <ListGroup>
          <HabitsRow />
        </ListGroup>

        <ListGroup label="Training">
          <GymSessionRow />
          <HeartRateRows />
          <PushRows {...push} />
        </ListGroup>

        <ListGroup label="Hevy">
          <HevyAccountRow />
          <HevySyncRows />
        </ListGroup>

        <ListGroup label="More">
          <ApiTokensRow />
          <ListRow
            label="Export my data"
            description={exporting ? 'Exporting…' : undefined}
            onClick={() => void runExport()}
            trailing={<Download aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
          />
          <StartFreshRow />
          <ListRow label="Exercise pictures" description="Exercise data by RepDB (repdb.co)" onClick={() => window.open('https://repdb.co', '_blank', 'noopener,noreferrer')} trailing={<span />} />
          {/* The API drops the simulate routes in Production ([NonProductionOnly]), so the link would open a page that can only fail there. */}
          {import.meta.env.DEV && <ListRow icon={<FlaskConical />} label="Simulator" description="Developer: project progression" to="/simulate" />}
        </ListGroup>
      </main>
    </div>
  );
}

function HabitsRow() {
  const { data } = useHabitsToday(useLocalToday());
  const count = data?.habits.length ?? 0;
  const parts = [`${count} ${count === 1 ? 'habit' : 'habits'}`];
  if (data && data.streak.current > 0) parts.push(`${data.streak.current}-day streak`);
  return <ListRow icon={<CircleCheck />} label="Habits" description={!data ? 'Set up and history' : count === 0 ? 'None yet' : parts.join(' · ')} to="/habits" />;
}
