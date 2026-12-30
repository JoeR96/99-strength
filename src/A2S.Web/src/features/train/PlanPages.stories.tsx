import type { Meta, StoryObj } from '@storybook/react';
import { Route, Routes } from 'react-router-dom';
import { withAppProviders, withApiMocks, phoneParameters } from '@/mocks/storyProviders';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { planExercises, planHistory } from '@/mocks/fixtures/trainPlan';
import { BlockSequenceEditor } from '@/features/workout/BlockSequenceEditor';
import { activeWorkoutFixture } from '@/mocks/handlers/workouts';
import { EditExerciseSheet } from './EditExerciseSheet';
import { ExercisePage } from './ExercisePage';
import { HowItProgressesSheet } from './HowItProgressesSheet';
import { lastRule } from './progression';
import { SessionPage } from './SessionPage';
import { TrainPage } from './TrainPage';

/** The pages under Train: one session, one exercise, and the sheets they open. */
function PlanPages() {
  return (
    <Routes>
      <Route path="/train" element={<TrainPage />} />
      <Route path="/train/session/:day" element={<SessionPage />} />
      <Route path="/train/exercise/:id" element={<ExercisePage />} />
    </Routes>
  );
}

const meta = { title: 'Features/Train/PlanPages', component: PlanPages, parameters: phoneParameters } satisfies Meta<typeof PlanPages>;
export default meta;
type Story = StoryObj<typeof meta>;

const at = (path: string): Story => ({
  decorators: [
    withAppProviders(path),
    withApiMocks(() => {
      installWorkoutsHandlers(workoutsHandlers.plan());
      installMobilityRoutinesHandlers(mobilityRoutinesHandlers.home());
    }),
  ],
});

export const NextSession = at('/train/session/2');
export const LaterSession = at('/train/session/3?week=4');
export const MainLift = at(`/train/exercise/${planExercises[0].id}`);
export const Accessory = at(`/train/exercise/${planExercises[1].id}`);
export const SwitchProgram = at('/train?switch=1');

const inApp = [withAppProviders('/train'), withApiMocks(() => installWorkoutsHandlers(workoutsHandlers.plan()))];
const noop = () => {};

export const HowItMoves: Story = {
  decorators: inApp,
  render: () => <HowItProgressesSheet exercise={planExercises[0]} last={{ rule: lastRule(98, planHistory.exerciseHistories[0].trainingMax)!, result: '77.5 kg · 5, 5, 5, 5, 8, so it moved +2%' }} onClose={noop} />,
};
export const EditTrainingMax: Story = { decorators: inApp, render: () => <EditExerciseSheet exercise={planExercises[0]} workoutId="w-1" onClose={noop} /> };
export const EditRepsPerSet: Story = { decorators: inApp, render: () => <EditExerciseSheet exercise={planExercises[1]} workoutId="w-1" onClose={noop} /> };
export const Blocks: Story = { decorators: inApp, render: () => <BlockSequenceEditor workout={{ ...activeWorkoutFixture, currentWeek: 9 }} onClose={noop} /> };
