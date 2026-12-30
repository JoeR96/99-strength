import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CompletionSummary } from './CompletionSummary';
import type { CompleteDayResult, WorkoutDto } from './workoutSessionTypes';

const workout = {
  id: 'w-1',
  totalWeeks: 21,
  daysPerWeek: 4,
  exercises: [],
} as unknown as WorkoutDto;

function makeResult(overrides: Partial<CompleteDayResult> = {}): CompleteDayResult {
  return {
    workoutId: 'w-1',
    day: 1,
    weekNumber: 1,
    blockNumber: 1,
    exercisesCompleted: 1,
    progressionChanges: [
      { exerciseId: 'ex-1', exerciseName: 'Lateral Raise (Cable)', change: 'Weight increased to 22.5 kg' },
    ],
    newCurrentWeek: 1,
    newCurrentDay: 2,
    weekProgressed: false,
    programComplete: false,
    isDeloadWeek: false,
    exercisesPendingWeightConfirmation: [],
    nextSessionExercises: [
      {
        exerciseId: 'ex-1',
        exerciseName: 'Lateral Raise (Cable)',
        setCount: 5,
        targetReps: 12,
        weight: 22.5,
        weightUnit: 'Kilograms',
        hasAmrap: false,
      },
    ],
    ...overrides,
  } as CompleteDayResult;
}

function renderSummary(result: CompleteDayResult, props: Partial<ComponentProps<typeof CompletionSummary>> = {}) {
  return render(
    <CompletionSummary result={result} workout={workout} sessionName="Upper A" lifted={[{ exerciseId: 'ex-1', weight: 20 }]} onContinue={vi.fn()} {...props} />,
    { wrapper: MemoryRouter }
  );
}

describe('CompletionSummary', () => {
  it('shows the step from today to the server-computed next session', () => {
    renderSummary(makeResult());

    expect(screen.getByRole('heading', { name: 'Next Upper A' })).toBeInTheDocument();
    expect(screen.getByTestId('next-weight-0')).toHaveTextContent('20 kg →22.5 kg');
    expect(screen.getByText('5 × 12')).toBeInTheDocument();
  });

  it('leads with the best result', () => {
    renderSummary(makeResult(), { stats: { minutes: 58, setsDone: 8, best: { headline: 'Bench Press goes up.', detail: '9 reps, 4 over target.' } } });

    expect(screen.getByTestId('completion-title')).toHaveTextContent('Bench Press goes up.');
    expect(screen.getByText('9 reps, 4 over target.')).toBeInTheDocument();
  });

  it('says a weight stays the same', () => {
    renderSummary(makeResult({ progressionChanges: [] }), { lifted: [{ exerciseId: 'ex-1', weight: 22.5 }] });

    expect(screen.getByTestId('next-weight-0')).toHaveTextContent('22.5 kg, same');
  });

  it('offers the routine paired with the session', () => {
    renderSummary(makeResult(), { pairedRoutine: { id: 'mob-b', name: 'Mobility B', targetMinutes: 4, drills: [] } });

    expect(screen.getByRole('link', { name: 'Play' })).toHaveAttribute('href', '/routines/mob-b/play');
  });

  it('hides the next session when there is none', () => {
    renderSummary(makeResult({ nextSessionExercises: [] }));

    expect(screen.queryByTestId('next-session')).not.toBeInTheDocument();
  });

  it('says so when the program is complete', () => {
    renderSummary(makeResult({ programComplete: true, nextSessionExercises: [] }));

    expect(screen.getByTestId('completion-title')).toHaveTextContent('Program complete.');
    expect(screen.getByText('All 21 weeks done.')).toBeInTheDocument();
  });
});
