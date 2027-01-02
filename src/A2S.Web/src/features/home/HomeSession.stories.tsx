import type { Meta, StoryObj } from '@storybook/react';
import { Route, Routes } from 'react-router-dom';
import { RoutinePlayerPage } from '@/features/routines/RoutinePlayerPage';
import { RoutineFinish } from '@/features/routines/RoutineFinish';
import { PELVIS_ID, homeSessionsFixture } from '@/mocks/fixtures/homeSessions';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { installMobilityChecksHandlers } from '@/mocks/handlers/mobilityChecks';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { phoneParameters, withApiMocks, withAppProviders } from '@/mocks/storyProviders';
import { plannedWork } from './homeSessions';
import { MobilityCheckPage } from './MobilityCheckPage';
import { DemoSheet } from './DemoVideo';
import { HomeSessionPage } from './HomeSessionPage';

const meta = {
  title: 'Features/Home/HomeSessionPage',
  component: HomeSessionPage,
  parameters: phoneParameters,
} satisfies Meta<typeof HomeSessionPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const mocks = withApiMocks(() => {
  installMobilityChecksHandlers();
  installMobilityRoutinesHandlers(mobilityRoutinesHandlers.homeSessions());
  installPlansHandlers(plansHandlers.default());
});
const at = (path: string): Story => ({
  decorators: [mocks, withAppProviders(path)],
  render: () => (
    <Routes>
      <Route path="/home-session" element={<HomeSessionPage />} />
      <Route path="/routines/:id/play" element={<RoutinePlayerPage />} />
    </Routes>
  ),
});

/** Opens on the session that is due. */
export const Suggested: Story = at('/home-session');
export const Pelvis: Story = at('/home-session?focus=pelvis');
export const Posture: Story = at('/home-session?focus=posture');
export const Video: Story = at('/home-session?focus=video');
/** A timed, two-sided test of the mobility check. */
export const Check: Story = {
  decorators: [mocks, withAppProviders('/mobility-check')],
  render: () => <MobilityCheckPage />,
};
/** The player on a built-in session: picture, clock, cue. */
export const Playing: Story = at(`/routines/${PELVIS_ID}/play`);

const pelvis = homeSessionsFixture[0];

/** The finish screen: what the session added to the week, and the strain chips. */
export const Finished: Story = {
  decorators: [mocks, withAppProviders('/home-session')],
  render: () => (
    <div className="flex h-dvh flex-col bg-background">
      <RoutineFinish routine={pelvis} ticks={pelvis.drills.map(() => true)} minutes={14} work={plannedWork(pelvis)} status="Marked done for today." sessionKey="story" onClose={() => {}} />
    </div>
  ),
};
/** A move's video, opened from the list. */
export const Demo: Story = {
  decorators: [mocks],
  render: () => (
    <main className="min-h-dvh bg-background">
      <DemoSheet name="Dead bug" onClose={() => {}} />
    </main>
  ),
};
