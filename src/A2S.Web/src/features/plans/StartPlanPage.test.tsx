import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { planTemplatesApi } from '@/api/planTemplates';
import { installPlanTemplatesHandlers, planTemplatesHandlers } from '@/mocks/handlers/planTemplates';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { StartPlanPage } from './StartPlanPage';

function renderAt(step = '') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/plans/templates/plan-v3/start${step}`]}>
        <Routes>
          <Route path="/plans/templates/:key/start" element={<StartPlanPage />} />
          <Route path="/today" element={<p>Today page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const click = async (name: string | RegExp) => {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
};

describe('StartPlanPage', () => {
  beforeEach(() => {
    installPlanTemplatesHandlers(planTemplatesHandlers.default());
    installWorkoutsHandlers(workoutsHandlers.none());
  });

  it('starts on the chosen Monday with Hevy and typed training maxes, the rest later', async () => {
    const apply = vi.spyOn(planTemplatesApi, 'apply');
    renderAt();

    fireEvent.click(await screen.findByLabelText(/Monday,? 30 Nov/));
    await click('Continue');
    await click(/Front squat/);
    fireEvent.change(screen.getByLabelText('Training max (kg)'), { target: { value: '5' } });
    await click('Save');
    expect(screen.getByRole('alert')).toHaveTextContent('Between 20 and 400 kg');
    fireEvent.change(screen.getByLabelText('Training max (kg)'), { target: { value: '90' } });
    await click('Save');
    await click('Continue');
    expect(screen.getByRole('button', { name: /Training maxes/ })).toHaveTextContent('2 set, Incline bench (Smith) later');
    await click('Start plan');

    expect(await screen.findByText('Today page')).toBeInTheDocument();
    expect(apply).toHaveBeenCalledWith('plan-v3', {
      startDate: '2026-11-30',
      trainingMaxes: { benchTm: 77.5, inclineSmithTm: null, frontSquatTm: 90 },
      startWeightKg: 95,
      confirmReplace: false,
    });
  });

  it('can leave every training max for later', async () => {
    renderAt('?step=lifts');

    await click('Set them all later');

    expect(await screen.findByRole('button', { name: /Training maxes/ })).toHaveTextContent('Set later');
  });

  it('says which plan stops, and replaces it', async () => {
    installWorkoutsHandlers(workoutsHandlers.default());
    installPlanTemplatesHandlers(planTemplatesHandlers.needsReplace());
    renderAt('?step=review');

    expect(await screen.findByTestId('replaces')).toHaveTextContent('Cut to 85 — A2S2 stops when this one starts');
    await click('Start plan');

    expect(await screen.findByText('Today page')).toBeInTheDocument();
  });

  it('asks first when the server knows of a running plan the page did not', async () => {
    installPlanTemplatesHandlers(planTemplatesHandlers.needsReplace());
    renderAt('?step=review');

    await click('Start plan');
    expect(await screen.findByTestId('replaces')).toHaveTextContent('Lumbridge Lard Shed stops');
    await click('Start plan');

    expect(await screen.findByText('Today page')).toBeInTheDocument();
  });

  it('offers a fresh copy when this is already the plan', async () => {
    installPlanTemplatesHandlers(planTemplatesHandlers.alreadyRunning());
    renderAt('?step=review');

    await click('Start plan');
    await click('Start a fresh copy');

    expect(await screen.findByText('Today page')).toBeInTheDocument();
  });
});
