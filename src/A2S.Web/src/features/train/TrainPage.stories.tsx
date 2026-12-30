import type { Meta, StoryObj } from '@storybook/react';
import { userEvent, within } from 'storybook/test';
import { TrainPage } from './TrainPage';
import { withAppProviders, withApiMocks, phoneParameters } from '@/mocks/storyProviders';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { cardioTracksHandlers, installCardioTracksHandlers } from '@/mocks/handlers/cardioTracks';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';

const meta = {
  title: 'Features/Train/TrainPage',
  component: TrainPage,
  parameters: phoneParameters,
  decorators: [withAppProviders('/train')],
} satisfies Meta<typeof TrainPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [
    withApiMocks(() => {
      installWorkoutsHandlers(workoutsHandlers.plan());
      installMobilityRoutinesHandlers(mobilityRoutinesHandlers.home());
    }),
  ],
};

export const YourWeek: Story = {
  decorators: [
    withApiMocks(() => {
      installWorkoutsHandlers(workoutsHandlers.plan());
      installMobilityRoutinesHandlers(mobilityRoutinesHandlers.home());
      installPlansHandlers(plansHandlers.default());
      installCardioTracksHandlers(cardioTracksHandlers.default());
    }),
  ],
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole('button', { name: /Your week/ }));
  },
};

export const NoProgram: Story = {
  decorators: [
    withApiMocks(() => {
      installWorkoutsHandlers(workoutsHandlers.none());
      installMobilityRoutinesHandlers(mobilityRoutinesHandlers.empty());
    }),
  ],
};
