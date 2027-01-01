import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { mobilityChecksApi } from '@/api/mobilityChecks';
import { checksFixture, installMobilityChecksHandlers } from '@/mocks/handlers/mobilityChecks';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { todayLocal } from '@/lib/localDate';
import { MobilityCheckPage } from './MobilityCheckPage';
import { MobilityView } from './MobilityView';
import { checkIsDue, latestResults } from './mobilityChecks';

const TODAY = '2026-11-12';

describe('mobility check rules', () => {
  it('is due with none yet, and four weeks after the last', () => {
    expect(checkIsDue([], TODAY)).toBe(true);
    expect(checkIsDue(checksFixture(27, TODAY), TODAY)).toBe(false);
    expect(checkIsDue(checksFixture(28, TODAY), TODAY)).toBe(true);
  });

  it('knows which way is better, and looks past a skipped test', () => {
    const byName = Object.fromEntries(latestResults(checksFixture(5, TODAY)).map((r) => [r.test.name, r]));
    expect(byName['Ear to wall']).toMatchObject({ now: '13 cm', change: 'Better by 1', improved: true });
    expect(byName['Hip flexor drop']).toMatchObject({ now: 'L 3, R 3 cm', change: 'Left better by 2, right same' });
    expect(byName['One-leg bridge']).toMatchObject({ change: 'Left better by 10, right better by 5' });
    expect(byName['Deep squat hold']).toMatchObject({ now: '35 s', change: null });
  });
});

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/mobility-check" element={<MobilityCheckPage />} />
          <Route path="/progress" element={<MobilityView />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('mobility screens', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    installMobilityChecksHandlers();
    installMobilityRoutinesHandlers(mobilityRoutinesHandlers.homeSessions());
  });

  it('measures, skips, saves and shows the result', async () => {
    const save = vi.spyOn(mobilityChecksApi, 'save');
    renderAt('/mobility-check');

    expect(await screen.findByText('Last time 13 cm')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Result/, { selector: 'input' }), { target: { value: '12.5' } });
    fireEvent.click(screen.getByTestId('check-next'));
    expect(screen.getByTestId('check-next')).toHaveTextContent('Skip');
    fireEvent.click(screen.getByRole('button', { name: 'More, Left' })); // starts at last time
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByTestId('check-next'));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0]).toEqual([
      todayLocal(),
      { earToWallCm: 12.5, hipFlexorDropCm: { left: 3, right: null }, oneLegBridgeSeconds: { left: null, right: null }, kneeToWallCm: { left: null, right: null }, deepSquatSeconds: null },
    ]);
    expect(await screen.findByText('Better by 0.5')).toBeInTheDocument();
  });

  it('steps back through the weeks', async () => {
    renderAt('/progress');

    expect(await screen.findByText('This week')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Week before' }));
    expect(screen.getByText('Last week')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Week after' })).toBeEnabled();
  });
});
