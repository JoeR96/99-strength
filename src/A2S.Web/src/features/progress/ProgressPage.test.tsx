import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ProgressPage } from './ProgressPage';
import { LiftPage } from './LiftPage';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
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

  it('asks for a finished workout when nothing is logged', async () => {
    installWorkoutsHandlers(workoutsHandlers.noHistory());
    renderPage();
    expect(await screen.findByTestId('strength-empty')).toBeInTheDocument();
  });
});
