import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ProgressPage } from './ProgressPage';
import { LiftPage } from './LiftPage';
import { WeightTrendChart } from './WeightTrendChart';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { installBodyWeightHandlers, bodyWeightHandlers } from '@/mocks/handlers/bodyWeight';
import { installBudgetHandlers, budgetHandlers } from '@/mocks/handlers/budget';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';

vi.mock('@clerk/clerk-react', () => ({
  useUser: () => ({ user: { firstName: 'Joe' } }),
  useAuth: () => ({ isLoaded: true, isSignedIn: true, getToken: vi.fn() }),
  UserButton: () => <div data-testid="user-button" />,
  SignedIn: ({ children }: { children: ReactNode }) => <>{children}</>,
  SignedOut: () => null,
  ClerkProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/lib/localDate', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/localDate')>();
  return { ...actual, todayLocal: vi.fn(() => '2026-12-10') };
});

function renderPage(view = '') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/progress${view && `?view=${view}`}`]}>
        <Routes>
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/progress/lift/:id" element={<LiftPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ProgressPage', () => {
  beforeEach(() => {
    installPlansHandlers(plansHandlers.default());
    installBodyWeightHandlers(bodyWeightHandlers.onPace());
    installBudgetHandlers(budgetHandlers.default());
    installWorkoutsHandlers(workoutsHandlers.default());
  });

  it('opens on strength: each lift with its estimated 1RM and change, hard sets and the last sessions', async () => {
    renderPage();
    const bench = await screen.findByRole('link', { name: /^Bench Press/ });
    expect(bench).toHaveTextContent('+9.5 kg in 5 weeks');
    expect(bench).toHaveTextContent('98 kg');
    expect(await screen.findByText('Back is over its cap: 16 of 14')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/history');
    fireEvent.click(screen.getByRole('button', { name: /^Hard sets this week/ }));
    expect(screen.getByTestId('volume-Back')).toHaveTextContent('16/14');
  });

  it('a lift opens its chart, range, best sets and sessions', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('link', { name: /^Squat/ }));

    expect(await screen.findByTestId('strength-latest')).toHaveTextContent('132 kg');
    fireEvent.click(screen.getByRole('radio', { name: '4 weeks' }));
    expect(screen.getByTestId('strength-change')).toHaveTextContent('+6 kg');
    expect(screen.getByText('6 reps')).toBeInTheDocument();
    expect(screen.getByText('110 kg · 5, 6')).toBeInTheDocument();
  });

  it('Body shows the pace, and checkpoints and weigh-ins behind a tap', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('radio', { name: 'Body' }));
    const pace = await screen.findByTestId('pace-label');
    expect(within(pace).getByText('On pace')).toHaveAttribute('data-tone', 'success');
    fireEvent.click(await screen.findByRole('button', { name: /^Checkpoints/ }));
    expect(screen.getByTestId('checkpoint-2026-12-07')).toHaveTextContent('92 kg');
  });

  it('asks for a finished workout when nothing is logged', async () => {
    installWorkoutsHandlers(workoutsHandlers.noHistory());
    renderPage();
    expect(await screen.findByTestId('strength-empty')).toBeInTheDocument();
  });

  it('Behind is amber with the delta, Ahead is primary', async () => {
    installBodyWeightHandlers(bodyWeightHandlers.behind());
    const { unmount } = renderPage('body');
    let pace = await screen.findByTestId('pace-label');
    expect(within(pace).getByText('Behind')).toHaveAttribute('data-tone', 'warning');
    expect(pace).toHaveTextContent(/\+0\.9 kg vs target/);
    unmount();

    installBodyWeightHandlers(bodyWeightHandlers.ahead());
    renderPage('body');
    pace = await screen.findByTestId('pace-label');
    expect(within(pace).getByText('Ahead')).toHaveAttribute('data-tone', 'primary');
  });

  it('with no plan shows No target and no checkpoints, but still the trend', async () => {
    installPlansHandlers(plansHandlers.noPlan());
    installBodyWeightHandlers(bodyWeightHandlers.noTarget());
    installWorkoutsHandlers(workoutsHandlers.none());
    renderPage('body');
    const pace = await screen.findByTestId('pace-label');
    expect(within(pace).getByText('No target')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Checkpoints/ })).not.toBeInTheDocument();
  });

  it('renders the empty state with zero points without crashing', async () => {
    installBodyWeightHandlers(bodyWeightHandlers.empty());
    renderPage('body');
    expect(await screen.findByTestId('trend-empty')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Log today’s weight' }));
    expect(await screen.findByLabelText('Weight today (kg)')).toBeInTheDocument();
  });
});

describe('WeightTrendChart', () => {
  it('renders with no trend at all', () => {
    render(<WeightTrendChart trend={undefined} />);
    expect(screen.getByTestId('trend-empty')).toBeInTheDocument();
    expect(screen.queryByText('No target')).not.toBeInTheDocument();
  });

  it('renders the chart container with points', () => {
    render(
      <WeightTrendChart
        trend={{ points: [{ date: '2026-11-09', kg: 95, movingAverage7: null, ewma: 95 }], pace: null }}
        checkpoints={[{ date: '2026-12-07', targetKg: 92, note: null }]}
        startDate="2026-11-09"
        startKg={95}
      />
    );
    expect(screen.getByTestId('trend-chart')).toBeInTheDocument();
    expect(screen.queryByText(/7-day average/)).not.toBeInTheDocument();
  });
});
