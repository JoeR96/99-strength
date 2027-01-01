import type { Meta, StoryObj } from '@storybook/react';
import { Route, Routes } from 'react-router-dom';
import { LiftPage } from './LiftPage';
import { withAppProviders, withApiMocks, phoneParameters } from '@/mocks/storyProviders';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';

const meta = {
  title: 'Features/Progress/LiftPage',
  component: LiftPage,
  parameters: phoneParameters,
  render: () => (
    <Routes>
      <Route path="/progress/lift/:id" element={<LiftPage />} />
    </Routes>
  ),
  decorators: [withApiMocks(() => installWorkoutsHandlers(workoutsHandlers.plan())), withAppProviders('/progress/lift/ex-squat')],
} satisfies Meta<typeof LiftPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The same lift in an earlier plan, with the gap between the two. */
export const AcrossPlans: Story = { decorators: [withApiMocks(() => installWorkoutsHandlers(workoutsHandlers.secondPlan()))] };
