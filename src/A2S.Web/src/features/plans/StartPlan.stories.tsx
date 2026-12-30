/** Starting a plan: choose, details, first Monday, lifts and review. */

import type { Meta, StoryObj } from '@storybook/react';
import { Route, Routes } from 'react-router-dom';
import { phoneParameters, withApiMocks, withAppProviders } from '@/mocks/storyProviders';
import { installPlanTemplatesHandlers, planTemplatesHandlers } from '@/mocks/handlers/planTemplates';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { ChoosePlanPage } from './ChoosePlanPage';
import { PlanDetailsPage } from './PlanDetailsPage';
import { StartPlanPage } from './StartPlanPage';

function Routed() {
  return (
    <Routes>
      <Route path="/plans/templates" element={<ChoosePlanPage />} />
      <Route path="/plans/templates/:key" element={<PlanDetailsPage />} />
      <Route path="/plans/templates/:key/start" element={<StartPlanPage />} />
    </Routes>
  );
}

const meta = { title: 'Features/Plans/StartPlan', component: Routed, parameters: phoneParameters } satisfies Meta<typeof Routed>;
export default meta;
type Story = StoryObj<typeof meta>;

const at = (path: string, templates = planTemplatesHandlers.default(), workouts = workoutsHandlers.default()): Story => ({
  decorators: [
    withApiMocks(() => {
      installPlanTemplatesHandlers(templates);
      installWorkoutsHandlers(workouts);
    }),
    withAppProviders(path),
  ],
});

export const Choose = at('/plans/templates');
export const ChooseError = at('/plans/templates', planTemplatesHandlers.error());
export const Details = at('/plans/templates/plan-v3');
export const FirstMonday = at('/plans/templates/plan-v3/start');
export const Lifts = at('/plans/templates/plan-v3/start?step=lifts');
/** Another plan is running: the page says it stops. */
export const Review = at('/plans/templates/plan-v3/start?step=review');
export const ReviewFirstPlan = at('/plans/templates/plan-v3/start?step=review', planTemplatesHandlers.default(), workoutsHandlers.none());
