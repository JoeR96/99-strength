import type { Meta, StoryObj } from '@storybook/react';
import { ProgressPage } from './ProgressPage';
import { withAppProviders, withApiMocks, phoneParameters } from '@/mocks/storyProviders';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { installBudgetHandlers, budgetHandlers } from '@/mocks/handlers/budget';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { cardioTracksHandlers, installCardioTracksHandlers } from '@/mocks/handlers/cardioTracks';

import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { installMobilityChecksHandlers, mobilityChecksHandlers } from '@/mocks/handlers/mobilityChecks';

const meta = {
  title: 'Features/Progress/ProgressPage',
  component: ProgressPage,
  parameters: phoneParameters,
} satisfies Meta<typeof ProgressPage>;

export default meta;
type Story = StoryObj<typeof meta>;

function mocks(over: () => void = () => {}) {
  return withApiMocks(() => {
    installPlansHandlers(plansHandlers.default());
    installWorkoutsHandlers(workoutsHandlers.plan());
    installBudgetHandlers(budgetHandlers.default());
    installCardioTracksHandlers(cardioTracksHandlers.default());
    installMobilityRoutinesHandlers(mobilityRoutinesHandlers.homeSessions());
    installMobilityChecksHandlers();
    over();
  });
}
const strength = (over?: () => void): Story => ({ decorators: [mocks(over), withAppProviders('/progress')] });
const cardio = (over?: () => void): Story => ({ decorators: [mocks(over), withAppProviders('/progress?view=cardio')] });

/** Lifts with their trend, a muscle over its cap, the last three sessions. */
export const Strength = strength();
/** Nothing logged yet. */
export const StrengthEmpty = strength(() => installWorkoutsHandlers(workoutsHandlers.noHistory()));

/** Walk builder one session from a step, walk → run asking to repeat the week, stair finisher; over the zone 4–5 minutes. */
export const Cardio = cardio();
export const CardioEmpty = cardio(() => installCardioTracksHandlers(cardioTracksHandlers.empty()));
export const CardioError = cardio(() => installCardioTracksHandlers(cardioTracksHandlers.error()));

const mobility = (over?: () => void): Story => ({ decorators: [mocks(over), withAppProviders('/progress?view=mobility')] });
/** The last check against the one before, and eight weeks of home sessions. */
export const Mobility = mobility();
/** Nothing done yet. */
export const MobilityEmpty = mobility(() => {
  installMobilityChecksHandlers(mobilityChecksHandlers.empty());
  installMobilityRoutinesHandlers({ ...mobilityRoutinesHandlers.homeSessions(), history: async () => [] });
});
