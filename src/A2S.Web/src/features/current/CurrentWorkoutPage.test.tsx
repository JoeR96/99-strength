import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { CurrentWorkoutPage } from './CurrentWorkoutPage';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { planFixture } from '@/mocks/fixtures/plan';
import { WALK_TRACK_ID } from '@/mocks/fixtures/cardioTracks';
import { addTrack } from '@/features/train/weekSchedule';
import type { DayOfWeek } from '@/types/plan';
import { installHabitsHandlers, habitsHandlers } from '@/mocks/handlers/habits';
import { installBodyWeightHandlers, bodyWeightHandlers } from '@/mocks/handlers/bodyWeight';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { cardioTracksHandlers, installCardioTracksHandlers } from '@/mocks/handlers/cardioTracks';
import { cardioTracksApi } from '@/api/cardioTracks';
import { installMobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { HevyStatusStub } from '@/mocks/HevyStatusStub';
import { todayDoneNotInHevy } from '@/mocks/fixtures/plan';
import { BENCH_ID, startingNumbers } from '@/mocks/fixtures/startingNumbers';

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
  return { ...actual, todayLocal: vi.fn(() => '2026-11-09') };
});

function renderPage(hevyKey = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HevyStatusStub isConfigured={hevyKey}>
        <MemoryRouter initialEntries={['/today']}>
          <CurrentWorkoutPage />
        </MemoryRouter>
      </HevyStatusStub>
    </QueryClientProvider>
  );
}

describe('CurrentWorkoutPage', () => {
  beforeEach(() => {
    installPlansHandlers(plansHandlers.default());
    installHabitsHandlers(habitsHandlers.default());
    installBodyWeightHandlers(bodyWeightHandlers.empty());
    installWorkoutsHandlers(workoutsHandlers.cycle());
    installMobilityRoutinesHandlers();
    installCardioTracksHandlers(cardioTracksHandlers.default());
  });

  it('shows the current session of the cycle with its exercises, the cardio finisher and Start', async () => {
    renderPage();

    const hero = await screen.findByTestId('current-session');
    expect(screen.getByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
    expect(within(hero).getByTestId('cycle-position')).toHaveTextContent('Week 1 · Session 1 of 4');
    expect(within(hero).getByRole('heading', { name: 'Upper A' })).toBeInTheDocument();
    expect(hero).toHaveTextContent('Bench Press (Barbell)');
    expect(hero).toHaveTextContent('4 × 5, 1 × 10+ · 75 kg');
    expect(within(hero).getByTestId('planned-cardio')).toHaveTextContent('Stair finisher3 min easy (L3) → 5 min continuous @ level 6 → 3 min easy (L3) · 11 min');
    expect(hero).toHaveTextContent('2 more sessions to step up');
    expect(screen.getByTestId('start-workout')).toHaveAttribute('href', '/gym/1');
    expect(screen.queryByText(/rest day/i)).not.toBeInTheDocument();
  });

  it('leaves out a cardio track the week puts on another day', async () => {
    const now = new Date();
    const tomorrow = ((now.getDay() + 1) % 7) as DayOfWeek;
    installPlansHandlers({
      ...plansHandlers.default(),
      getActive: async () => ({ ...planFixture, schedule: addTrack(planFixture.schedule, tomorrow, { id: WALK_TRACK_ID, name: 'Walk builder' }) }),
    });
    renderPage();
    expect(await screen.findByTestId('current-session')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Log Walk builder' })).not.toBeInTheDocument());
  });

  it('mid-cycle: the current session is the next one to do, and the one after it opens as a preview', async () => {
    installWorkoutsHandlers(workoutsHandlers.cycle({ week: 3, day: 2 }));
    renderPage();

    expect(await screen.findByTestId('cycle-position')).toHaveTextContent('Week 3 · Session 2 of 4');
    expect(screen.getByRole('heading', { name: 'Lower A' })).toBeInTheDocument();
    expect(screen.getByTestId('start-workout')).toHaveAttribute('href', '/gym/2');

    fireEvent.click(screen.getByTestId('next-session'));

    const sheet = screen.getByTestId('session-preview');
    expect(within(sheet).getByRole('heading', { name: 'Upper B' })).toBeInTheDocument();
    expect(sheet).toHaveTextContent('Weights can still change when you finish Lower A.');
    fireEvent.click(within(sheet).getAllByRole('button', { name: 'Close' })[0]);
    await waitFor(() => expect(screen.queryByTestId('session-preview')).not.toBeInTheDocument());
  });

  it('logs a walk in two taps and says what it did', async () => {
    const logSession = vi.spyOn(cardioTracksApi, 'logSession');
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Log Walk builder' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Easy/ }));

    expect(await screen.findByTestId('track-logged')).toHaveTextContent('Walk builder logged.');
    expect(logSession).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('log-track')).not.toBeInTheDocument();
  });

  it('marks a deload week', async () => {
    installWorkoutsHandlers(workoutsHandlers.cycle({ week: 7, day: 1, deload: true }));
    renderPage();

    expect(await screen.findByTestId('cycle-position')).toHaveTextContent('Week 7 · Session 1 of 4Deload');
    expect(screen.getByTestId('current-session')).toHaveTextContent('4 × 5 · 75 kg');
  });

  it('a lift with no training max offers Set TM inline instead of weights', async () => {
    installWorkoutsHandlers(workoutsHandlers.cycle({ pendingTm: true }));
    renderPage();

    expect(await screen.findByRole('button', { name: 'Set TM for Bench Press (Barbell)' })).toBeInTheDocument();
    expect(screen.getByTestId('current-session')).not.toHaveTextContent('75 kg');
  });

  it('shows the Hevy suggestion for a pending lift and Use all suggestions sets it after review', async () => {
    const setTrainingMax = vi.fn(async (_w: string, exerciseId: string) => ({ exerciseId, trainingMax: 77.5, unit: 'Kilograms', estimated: false }));
    installWorkoutsHandlers({ ...workoutsHandlers.cycle({ pendingTm: true, suggestions: startingNumbers.fresh() }), setTrainingMax });
    renderPage();

    expect(await screen.findByTestId('tm-suggestion')).toHaveTextContent('Suggested 77.5 kg — from 75 kg × 5 on 14 Nov');
    fireEvent.click(screen.getByTestId('use-all-suggestions'));
    expect(screen.getByTestId('suggestions-review')).toHaveTextContent('Bench Press (Barbell)77.5 kg');
    expect(setTrainingMax).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('confirm-all-suggestions'));

    await waitFor(() => expect(setTrainingMax).toHaveBeenCalledWith('w-1', BENCH_ID, { trainingMax: 77.5, unit: 'Kilograms' }));
  });

  it('no suggestion: no Use all suggestions', async () => {
    installWorkoutsHandlers(workoutsHandlers.cycle({ pendingTm: true }));
    renderPage();

    expect(await screen.findByRole('button', { name: 'Set TM for Bench Press (Barbell)' })).toBeInTheDocument();
    expect(screen.queryByTestId('use-all-suggestions')).not.toBeInTheDocument();
  });

  it('just finished: the last session says Not in Hevy yet with Retry, and the next session is already shown', async () => {
    installPlansHandlers({ ...plansHandlers.default(), getToday: async (date) => todayDoneNotInHevy(date ?? '2026-11-09') });
    installWorkoutsHandlers(workoutsHandlers.cycle({ day: 2 }));
    renderPage(true);

    expect(await screen.findByTestId('not-in-hevy')).toBeInTheDocument();
    expect(screen.getByTestId('retry-hevy')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lower A' })).toBeInTheDocument();
  });

  it('links the paired home routine with Play', async () => {
    renderPage();

    const play = await screen.findByRole('link', { name: 'Play Mobility B' });
    expect(screen.getByTestId('warm-up-count')).toHaveTextContent('Warm-up: 2 drills');
    expect(play).toHaveAttribute('href', expect.stringMatching(/^\/routines\/.+\/play$/));
  });

  it('with no active workout shows the plan picker', async () => {
    installWorkoutsHandlers(workoutsHandlers.none());
    renderPage();

    expect(await screen.findByRole('link', { name: 'Choose a plan' })).toHaveAttribute('href', '/plans/templates');
    expect(screen.queryByTestId('current-session')).not.toBeInTheDocument();
  });
});
