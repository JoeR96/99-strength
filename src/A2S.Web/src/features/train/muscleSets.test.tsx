import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import type { LiftMusclesDto } from '@/types/musclesWorked';
import { MusclesCard } from './MusclesCard';
import { SessionPage } from './SessionPage';
import { dayWorks, muscleWeeks, plannedSets, ranked, shades } from './muscleSets';

vi.mock('@/components/layout/Navbar', () => ({ Navbar: () => null }));

const lift = (over: Partial<LiftMusclesDto>): LiftMusclesDto => ({ exerciseId: 'a', name: 'Bench', day: 1, sets: 5, main: 'chest', helps: ['triceps'], ...over });

describe('muscle sets', () => {
  const lifts = [lift({}), lift({ exerciseId: 'b', main: 'triceps', helps: [], sets: 3 }), lift({ exerciseId: 'c', day: 2, main: 'full_body', helps: ['glutes'] })];

  it('counts a set once for the main muscle and half for helpers, and drops groups that are not on the body', () => {
    expect(plannedSets(lifts)).toEqual({ chest: 5, triceps: 5.5, glutes: 2.5 });
    expect(ranked(plannedSets(lifts)).map(([m]) => m)).toEqual(['triceps', 'chest', 'glutes']);
  });

  it('shades by under 5, 5 to 9 and 10 or more', () => {
    expect(shades({ glutes: 2.5, chest: 5, calves: 9.5, quadriceps: 10 })).toEqual([['glutes'], ['chest', 'calves'], ['quadriceps']]);
  });

  it('says what a day works, or nothing when no lift is known', () => {
    expect(dayWorks({ lifts, sessions: [] }, 1)).toEqual({ main: ['chest', 'triceps'], helps: [] });
    expect(dayWorks({ lifts, sessions: [] }, 2)).toBeNull();
    expect(dayWorks(undefined, 1)).toBeNull();
  });

  it('groups sessions into Monday-first London weeks', () => {
    const at = (completedAt: string) => ({ completedAt, sets: { chest: 4, cardio: 1 } });
    const weeks = muscleWeeks({ lifts: [], sessions: [at('2026-10-31T10:00:00Z'), at('2026-11-09T00:30:00Z'), at('2026-11-15T23:30:00Z')] }, '2026-11-12', 3);
    expect(weeks.map((w) => [w.start, w.sessions, w.sets.chest])).toEqual([['2026-10-26', 1, 4], ['2026-11-02', 0, undefined], ['2026-11-09', 2, 8]]);
  });
});

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/train" element={<MusclesCard />} />
          <Route path="/train/session/:day" element={<SessionPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('muscle map on the pages', () => {
  beforeEach(() => {
    installWorkoutsHandlers(workoutsHandlers.plan());
    installMobilityRoutinesHandlers(mobilityRoutinesHandlers.home());
  });

  it('starts on the planned week and steps back through trained ones', async () => {
    renderAt('/train');
    expect(await screen.findByText('This week, as planned')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Week after' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Week before' }));
    expect(screen.getByText('Last week')).toBeInTheDocument();
    expect(screen.getByText('3 sessions done')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Week before' }));
    fireEvent.click(screen.getByRole('button', { name: 'Week before' }));
    expect(screen.getByText('No sets logged that week.')).toBeInTheDocument();
  });

  it('shows one lift alone after a tap on its picture, and the session again after another', async () => {
    renderAt('/train/session/1');
    const map = await screen.findByRole('region', { name: 'Muscles worked' });
    expect(within(map).getByText('Whole session')).toBeInTheDocument();
    const bench = screen.getByRole('button', { name: 'Muscles for Bench Press (Barbell)' });
    fireEvent.click(bench);
    expect(within(map).getByText('Bench Press')).toBeInTheDocument();
    expect(within(map).getByText('Chest')).toBeInTheDocument();
    fireEvent.click(bench);
    expect(within(map).getByText('Whole session')).toBeInTheDocument();
  });
});
