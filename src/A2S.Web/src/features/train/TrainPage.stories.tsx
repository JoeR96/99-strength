import type { Meta, StoryObj } from '@storybook/react';
import { TrainPage } from './TrainPage';
import { withAppProviders, withApiMocks, phoneParameters } from '@/mocks/storyProviders';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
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
      installWorkoutsHandlers(workoutsHandlers.default());
      installMobilityRoutinesHandlers(mobilityRoutinesHandlers.home());
    }),
  ],
};

export const NoProgram: Story = {
  decorators: [
    withApiMocks(() => {
      installWorkoutsHandlers(workoutsHandlers.none());
      installMobilityRoutinesHandlers(mobilityRoutinesHandlers.empty());
    }),
  ],
};
