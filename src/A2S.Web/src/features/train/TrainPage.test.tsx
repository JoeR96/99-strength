import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { TrainPage } from './TrainPage';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { MOBILITY_B_ID } from '@/mocks/fixtures/plan';

vi.mock('@clerk/clerk-react', () => ({
  useUser: () => ({ user: { firstName: 'Joe' } }),
  useAuth: () => ({ isLoaded: true, isSignedIn: true, getToken: vi.fn() }),
  UserButton: () => <div data-testid="user-button" />,
  SignedIn: ({ children }: { children: ReactNode }) => <>{children}</>,
  SignedOut: () => null,
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/train']}>
        <TrainPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TrainPage', () => {
  it('shows the current program linking to the plan, and routines one tap from playing', async () => {
    installWorkoutsHandlers(workoutsHandlers.default());
    installMobilityRoutinesHandlers(mobilityRoutinesHandlers.default());
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Train' })).toBeInTheDocument();
    const program = await screen.findByRole('link', { name: /Current program/ });
    expect(program).toHaveAttribute('href', '/workout');
    expect(screen.getByRole('progressbar', { name: 'Weeks done' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Mobility B/ })).toHaveAttribute('href', `/routines/${MOBILITY_B_ID}/play`);
    expect(screen.getByRole('link', { name: /Manage routines/ })).toHaveAttribute('href', '/routines');
    expect(screen.getByRole('link', { name: /All programs/ })).toHaveAttribute('href', '/programs');
  });

  it('offers to choose a plan when there is no program', async () => {
    installWorkoutsHandlers(workoutsHandlers.none());
    installMobilityRoutinesHandlers(mobilityRoutinesHandlers.empty());
    renderPage();
    expect(await screen.findByRole('link', { name: 'Choose a plan' })).toHaveAttribute('href', '/plans/templates');
  });
});
