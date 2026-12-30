import type { Meta, StoryObj } from '@storybook/react';
import { Route, Routes } from 'react-router-dom';
import { phoneParameters, withApiMocks, withAppProviders } from '@/mocks/storyProviders';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { MOBILITY_B_ID, MOBILITY_YOGA_ID } from '@/mocks/fixtures/plan';
import { RoutineDetailPage } from './RoutineDetailPage';

const meta = {
  title: 'Features/Routines/RoutineDetailPage',
  component: RoutineDetailPage,
  parameters: phoneParameters,
  render: () => (
    <Routes>
      <Route path="/routines/:id" element={<RoutineDetailPage />} />
    </Routes>
  ),
} satisfies Meta<typeof RoutineDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Stretch: Story = {
  decorators: [withApiMocks(() => installMobilityRoutinesHandlers(mobilityRoutinesHandlers.default())), withAppProviders(`/routines/${MOBILITY_B_ID}`)],
};

/** Drills with levels: Level 2 waits for Accept or Not yet, then recent changes and Undo. */
export const WithProgress: Story = {
  decorators: [withApiMocks(() => installMobilityRoutinesHandlers(mobilityRoutinesHandlers.homePending())), withAppProviders(`/routines/${MOBILITY_YOGA_ID}`)],
};
