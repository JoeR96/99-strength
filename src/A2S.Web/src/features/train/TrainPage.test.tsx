import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { TrainPage } from './TrainPage';
import { SessionPage } from './SessionPage';
import { ExercisePage } from './ExercisePage';
import { workoutsApi } from '@/api/workouts';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { planExercises } from '@/mocks/fixtures/trainPlan';
import { MOBILITY_B_ID, planFixture } from '@/mocks/fixtures/plan';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { cardioTracksHandlers, installCardioTracksHandlers } from '@/mocks/handlers/cardioTracks';
import type { ScheduledSessionDto } from '@/types/plan';

vi.mock('@clerk/clerk-react', () => ({
  useUser: () => ({ user: { firstName: 'Joe' } }),
  useAuth: () => ({ isLoaded: true, isSignedIn: true, getToken: vi.fn() }),
  UserButton: () => <div data-testid="user-button" />,
  SignedIn: ({ children }: { children: ReactNode }) => <>{children}</>,
  SignedOut: () => null,
}));

const [bench, row] = planExercises;

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/train" element={<TrainPage />} />
          <Route path="/train/session/:day" element={<SessionPage />} />
          <Route path="/train/exercise/:id" element={<ExercisePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  installWorkoutsHandlers(workoutsHandlers.plan());
  installMobilityRoutinesHandlers(mobilityRoutinesHandlers.default());
});

describe('TrainPage', () => {
  it('lists this week with Start on the next session only, and moves between weeks', async () => {
    renderAt('/train');
    const week = await screen.findByTestId('week-sessions');
    expect(await within(week).findByRole('link', { name: /Upper A.*Done/ })).toHaveAttribute('href', '/train/session/1?week=3');
    expect(within(week).getAllByRole('link', { name: /^Start/ })).toHaveLength(1);
    expect(within(week).getByRole('link', { name: 'Start Lower A' })).toHaveAttribute('href', '/gym/2');

    await userEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('heading', { name: 'Week 4' })).toBeInTheDocument();
    expect(within(week).queryByText('Done')).not.toBeInTheDocument();
    expect(within(week).queryByRole('link', { name: /^Start/ })).not.toBeInTheDocument();
  });

  it('plans the week: adds a routine, moves a lift and saves the whole schedule', async () => {
    const save = vi.fn(async () => ({ plan: planFixture }));
    installPlansHandlers({ ...plansHandlers.default(), updateSchedule: save });
    installCardioTracksHandlers(cardioTracksHandlers.default());
    renderAt('/train');
    await userEvent.click(await screen.findByRole('button', { name: /Your week/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Sunday/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Mobility B' }));
    await userEvent.click(screen.getByRole('button', { name: /Upper A.*Now on Monday/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Back to the week' }));
    expect(screen.getByRole('button', { name: /Monday.*Rest/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [, schedule] = save.mock.calls[0] as unknown as [string, ScheduledSessionDto[]];
    expect(schedule.filter((s) => s.day === 0).map((s) => s.label)).toEqual(['Mobility B', 'Upper A']);
    expect(schedule).toHaveLength(planFixture.schedule.length);
  });

  it('plays a routine in one tap', async () => {
    renderAt('/train');
    expect(await screen.findByRole('link', { name: 'Play Mobility B' })).toHaveAttribute('href', `/routines/${MOBILITY_B_ID}/play`);
  });

  it('switches program from the list, and only deletes after asking', async () => {
    const setActive = vi.fn(async () => undefined);
    const remove = vi.fn(async () => undefined);
    installWorkoutsHandlers({ setActiveWorkout: setActive, deleteWorkout: remove } as unknown as Partial<typeof workoutsApi>);
    renderAt('/train?switch=1');
    await userEvent.click(await screen.findByRole('button', { name: 'More for Strength Phase' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete program' }));
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('w-2'));
    await userEvent.click(await screen.findByRole('button', { name: /^Peaking Program/ }));
    await waitFor(() => expect(setActive).toHaveBeenCalledWith('w-3'));
  });

  it('undoes the last workout after asking', async () => {
    const undo = vi.fn(async () => undefined);
    installWorkoutsHandlers({ undoLastCompletion: undo } as unknown as Partial<typeof workoutsApi>);
    renderAt('/train');
    await userEvent.click(await screen.findByRole('button', { name: 'Program options' }));
    await userEvent.click(screen.getByRole('button', { name: 'Undo last workout' }));
    expect(undo).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Undo workout' }));
    await waitFor(() => expect(undo).toHaveBeenCalledWith('w-1'));
  });

  it('offers to choose a plan when there is no program', async () => {
    installWorkoutsHandlers(workoutsHandlers.none());
    renderAt('/train');
    expect(await screen.findByRole('link', { name: 'Choose a plan' })).toHaveAttribute('href', '/plans/templates');
  });
});

describe('SessionPage', () => {
  it('shows one line per exercise and starts the next session', async () => {
    renderAt('/train/session/2');
    expect(await screen.findByRole('link', { name: /Squat.*4 × 5, 1 × 10\+.*100 kg/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start workout' })).toHaveAttribute('href', '/gym/2');
  });

  it('has no Start on a later session', async () => {
    renderAt('/train/session/3?week=4');
    expect(await screen.findByRole('link', { name: /Overhead Press/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Start workout' })).not.toBeInTheDocument();
  });

  it('adds an exercise at the end of the session', async () => {
    const add = vi.fn(async () => undefined);
    installWorkoutsHandlers({ addExercise: add } as unknown as Partial<typeof workoutsApi>);
    renderAt('/train/session/2');
    await userEvent.click(await screen.findByRole('button', { name: 'Add exercise' }));
    await userEvent.click(await screen.findByRole('button', { name: /Chest Press/ }));
    await waitFor(() => expect(add).toHaveBeenCalledWith('w-1', expect.objectContaining({ templateName: 'Chest Press (Machine)', assignedDay: 2, orderInDay: 3 })));
  });
});

describe('ExercisePage', () => {
  it('shows the trend, the training max, the last sessions and the rule that applied', async () => {
    renderAt(`/train/exercise/${bench.id}`);
    expect(await screen.findByTestId('strength-latest')).toHaveTextContent('98 kg');
    expect(screen.getByRole('button', { name: /Training max/ })).toHaveTextContent('100 kg');
    expect(screen.getByText('77.5 kg · 5, 5, 5, 5, 8')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'How this progresses' }));
    expect(screen.getByText('4 over', { exact: false })).toHaveTextContent('(last time)');
  });

  it('replaces the exercise in the plan', async () => {
    const swap = vi.fn(async () => undefined);
    installWorkoutsHandlers({ substituteExercise: swap } as unknown as Partial<typeof workoutsApi>);
    renderAt(`/train/exercise/${bench.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Replace exercise' }));
    await userEvent.click(await screen.findByRole('button', { name: /Incline Bench Press/ }));
    await waitFor(() => expect(swap).toHaveBeenCalledWith('w-1', { exerciseId: bench.id, newExerciseName: 'Incline Bench Press (Barbell)' }));
  });

  it('edits the weight', async () => {
    const update = vi.fn(async () => undefined);
    installWorkoutsHandlers({ updateExercises: update } as unknown as Partial<typeof workoutsApi>);
    renderAt(`/train/exercise/${row.id}`);
    await userEvent.click(await screen.findByRole('button', { name: /^Weight/ }));
    const field = screen.getByLabelText('Weight (kg)');
    await userEvent.clear(field);
    await userEvent.type(field, '52,5');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('w-1', { updates: [{ exerciseId: row.id, weightValue: 52.5, weightUnit: 1 }] }));
  });
});
