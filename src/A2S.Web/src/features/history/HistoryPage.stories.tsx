import type { Meta, StoryObj } from '@storybook/react';
import { Route, Routes } from 'react-router-dom';
import { HistoryPage } from './HistoryPage';
import { withAppProviders, withApiMocks, phoneParameters } from '@/mocks/storyProviders';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';

const meta = {
  title: 'Features/History/HistoryPage',
  component: HistoryPage,
  parameters: phoneParameters,
  render: () => (
    <Routes>
      <Route path="/history" element={<HistoryPage />} />
    </Routes>
  ),
  decorators: [withApiMocks(() => installWorkoutsHandlers(workoutsHandlers.plan())), withAppProviders('/history')],
} satisfies Meta<typeof HistoryPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithAnEarlierPlan: Story = { decorators: [withApiMocks(() => installWorkoutsHandlers(workoutsHandlers.secondPlan()))] };
