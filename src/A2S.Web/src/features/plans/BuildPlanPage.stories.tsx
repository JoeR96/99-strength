import type { Meta, StoryObj } from '@storybook/react';
import { userEvent, within } from 'storybook/test';
import { phoneParameters, withApiMocks, withAppProviders } from '@/mocks/storyProviders';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { BuildPlanPage } from './BuildPlanPage';

const meta = {
  title: 'Features/Plans/BuildPlanPage',
  component: BuildPlanPage,
  parameters: phoneParameters,
  decorators: [withApiMocks(() => installWorkoutsHandlers(workoutsHandlers.plan())), withAppProviders('/setup')],
} satisfies Meta<typeof BuildPlanPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

/** Filled in from one of the app's own programs. */
export const Filled: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Start from a program instead' }));
    await userEvent.click(await within(document.body).findByRole('button', { name: /4-Day Hypertrophy/ }));
  },
};

export const Review: Story = {
  play: async (context) => {
    await Filled.play!(context);
    await userEvent.click(await within(context.canvasElement).findByRole('button', { name: 'Next' }));
  },
};
