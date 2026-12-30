import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { workoutTemplates } from '@/data/workoutTemplates';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { BuildPlanPage } from './BuildPlanPage';
import { draftFromProgram, moveDraft, toCreateExercises } from './buildDraft';

vi.mock('@clerk/clerk-react', () => ({ useUser: () => ({ user: null }), UserButton: () => null }));

describe('BuildPlanPage', () => {
  it('adds exercises to a day, then creates the plan in place of the running one', async () => {
    const createWorkout = vi.fn(async () => ({ id: 'new' }));
    installWorkoutsHandlers({ ...workoutsHandlers.plan(), createWorkout });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/setup']}>
          <Routes>
            <Route path="/setup" element={<BuildPlanPage />} />
            <Route path="/today" element={<p>Today page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Bench Press \(Barbell\)/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Day 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Lat Pulldown/ }));
    fireEvent.click(screen.getByRole('button', { name: /Lat Pulldown/ }));
    const sheet = await screen.findByTestId('draft-exercise');
    fireEvent.change(within(sheet).getByLabelText('Weight (kg)'), { target: { value: '50' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText(/stops when this one starts/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start plan' }));

    expect(await screen.findByText('Today page')).toBeInTheDocument();
    expect(createWorkout).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'My plan',
        variant: 4,
        totalWeeks: 21,
        replaceActive: true,
        exercises: [
          expect.objectContaining({ templateName: 'Bench Press (Barbell)', progressionType: 'Linear', trainingMaxPending: true, assignedDay: 1, orderInDay: 1 }),
          expect.objectContaining({ templateName: 'Lat Pulldown', progressionType: 'RepsPerSet', startingWeight: 50, assignedDay: 2, orderInDay: 1 }),
        ],
      })
    );
  });
});

describe('build draft', () => {
  it('keeps every number of the app’s own programs', () => {
    for (const program of workoutTemplates) {
      const created = toCreateExercises(draftFromProgram(program), program.variant);
      expect(created).toHaveLength(program.exercises.length);
      for (const e of program.exercises) {
        const same = created.find((c) => c.templateName === e.templateName && c.assignedDay === e.assignedDay && c.externalTemplateId === e.externalTemplateId)!;
        expect(same).toMatchObject({ progressionType: e.progressionType, ...(e.trainingMaxValue ? { trainingMaxValue: e.trainingMaxValue } : { repRangeMinimum: e.repRangeMinimum, repRangeMaximum: e.repRangeMaximum }) });
      }
    }
  });

  it('moves inside a day only, and drops days past the week', () => {
    const [a, b, c] = draftFromProgram(workoutTemplates[0]).slice(0, 3);
    const list = [{ ...a, id: 'a', day: 1 as const }, { ...b, id: 'b', day: 5 as const }, { ...c, id: 'c', day: 1 as const }];

    expect(moveDraft(list, 'c', -1).map((e) => e.id)).toEqual(['c', 'b', 'a']);
    expect(moveDraft(list, 'a', -1).map((e) => e.id)).toEqual(['a', 'b', 'c']);
    expect(toCreateExercises(list, 4).map((e) => e.orderInDay)).toEqual([1, 2]);
  });
});
