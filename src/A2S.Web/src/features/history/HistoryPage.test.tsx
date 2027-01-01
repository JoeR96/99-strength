import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { HistoryPage } from './HistoryPage';
import { historyCsv, pastSessions, wentUpText } from './sessions';
import { installWorkoutsHandlers, workoutsHandlers } from '@/mocks/handlers/workouts';
import { workoutHistoryFixture } from '@/mocks/fixtures/workoutHistory';

vi.mock('@/components/layout/Navbar', () => ({ Navbar: () => null }));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('HistoryPage', () => {
  beforeEach(() => installWorkoutsHandlers(workoutsHandlers.default()));

  it('lists sessions by week, newest first, and opens one with what was done', async () => {
    renderPage();
    const headings = await screen.findAllByRole('heading', { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual(['Week 6', 'Week 5', 'Week 4 · Deload', 'Week 3', 'Week 2', 'Week 1']);

    fireEvent.click(screen.getAllByRole('button', { name: /15 Dec/ })[0]);
    const sheet = screen.getByTestId('past-session');
    expect(within(sheet).getByText('110 kg · 5, 6')).toBeInTheDocument();
    expect(within(sheet).getByText('7 min @ level 6 · Easy')).toBeInTheDocument();
  });

  it('says so when nothing is logged', async () => {
    installWorkoutsHandlers(workoutsHandlers.noHistory());
    renderPage();
    expect(await screen.findByText('Finish a workout and it shows up here.')).toBeInTheDocument();
  });
});

describe('pastSessions', () => {
  it('marks a lift as up when the next session starts higher, never for a deload week', () => {
    const sessions = pastSessions(workoutHistoryFixture);
    const bench = (week: number) => sessions.find((s) => s.week === week && s.day === 1)!.wentUp;
    expect(bench(1)).toEqual(['Bench Press']);
    expect(bench(3)).toEqual([]);
    expect(bench(4)).toEqual([]);
    expect(bench(6)).toEqual([]);
    expect(wentUpText(['Bench Press'])).toBe('Bench Press up');
    expect(wentUpText(['A', 'B'])).toBe('2 lifts up');
  });

  it('exports every set with quotes escaped', () => {
    const csv = historyCsv([{ ...workoutHistoryFixture, exerciseHistories: [{ ...workoutHistoryFixture.exerciseHistories[0], name: 'The "big" one' }] }]);
    expect(csv.split('\n')).toHaveLength(13);
    expect(csv).toContain('"The ""big"" one"');
  });
});
