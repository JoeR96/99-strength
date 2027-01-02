import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { mobilityRoutinesApi } from '@/api/mobilityRoutines';
import { plansApi } from '@/api/plans';
import { RoutinePlayerPage } from '@/features/routines/RoutinePlayerPage';
import { PELVIS_ID, homeSessionsFixture } from '@/mocks/fixtures/homeSessions';
import { followAlongFixture } from '@/mocks/fixtures/mobility';
import { installMobilityRoutinesHandlers, mobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { DrillOutcome } from '@/types/mobility';
import { HomeSessionPage } from './HomeSessionPage';
import { HomeTodayCard } from './HomeTodayCard';

vi.mock('@clerk/clerk-react', () => ({
  useUser: () => ({ user: { firstName: 'Joe' } }),
  UserButton: () => null,
  SignedIn: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/home-session" element={<HomeSessionPage />} />
          <Route path="/routines/:id/play" element={<RoutinePlayerPage />} />
          <Route path="/today" element={<HomeTodayCard scheduled={[]} />} />
          <Route path="/train" element={<p>Train page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
  installMobilityRoutinesHandlers(mobilityRoutinesHandlers.homeSessions());
  installPlansHandlers(plansHandlers.default());
});

describe('HomeSessionPage', () => {
  it('shows a focus with its moves, and Start opens the chosen length', async () => {
    renderAt('/home-session?focus=pelvis');

    expect(await screen.findByText('Core, hip flexors and glutes')).toBeInTheDocument();
    expect(screen.getByText('2 × 20 s each side, 1 more left')).toBeInTheDocument();
    const start = screen.getByTestId('start-home-session');
    expect(start).toHaveAttribute('href', `/routines/${PELVIS_ID}/play`);

    fireEvent.click(screen.getAllByRole('radio', { name: /^\d+ min$/ })[0]);
    expect(start).toHaveAttribute('href', `/routines/${PELVIS_ID}/play?len=short`);
  });

  it("plays a move's video", async () => {
    renderAt('/home-session?focus=pelvis');

    fireEvent.click(await screen.findByRole('button', { name: 'Watch Dead bug' }));
    expect(screen.getByTitle('Dead bug video')).toHaveAttribute('src', expect.stringContaining('/embed/xtTIb6dC-vI?'));
    expect(screen.getByRole('link', { name: 'Open in YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=xtTIb6dC-vI');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByTitle('Dead bug video')).not.toBeInTheDocument());
  });

  it('says a video needs internet when offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderAt('/home-session?focus=pelvis');

    fireEvent.click(await screen.findByRole('button', { name: 'Watch Dead bug' }));
    expect(screen.getByText('The video needs internet.')).toBeInTheDocument();
    expect(screen.queryByTitle('Dead bug video')).not.toBeInTheDocument();
  });

  it('adds the built-in sessions when they are missing', async () => {
    installMobilityRoutinesHandlers(mobilityRoutinesHandlers.default());
    const add = vi.spyOn(mobilityRoutinesApi, 'addHomeSessions');
    renderAt('/home-session?focus=posture');

    expect(await screen.findByText('Chin nods')).toBeInTheDocument();
    expect(add).toHaveBeenCalledTimes(1);
  });

  it('adds a YouTube video', async () => {
    const create = vi.spyOn(mobilityRoutinesApi, 'create');
    renderAt('/home-session?focus=video');

    fireEvent.click(await screen.findByRole('button', { name: 'Add a YouTube link' }));
    fireEvent.change(screen.getByLabelText('YouTube link'), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hip flow' } });
    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '24' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add video' }));

    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0]).toMatchObject({ name: 'Hip flow', targetMinutes: 24, followAlongUrl: 'https://youtu.be/dQw4w9WgXcQ' });
  });
});

describe('playing a built-in session', () => {
  it('holds the clock while the video is open', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderAt(`/routines/${PELVIS_ID}/play`);
      const clock = await screen.findByTestId('player-clock');
      fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
      fireEvent.click(screen.getByRole('button', { name: 'Watch Half-kneeling hip flexor' }));
      const before = clock.textContent;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(clock.textContent).toBe(before);
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2_000);
      });
      expect(clock.textContent).not.toBe(before);
    } finally {
      vi.useRealTimers();
    }
  });

  it('saves what each drill added, and a strained drill as strained', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const complete = vi.spyOn(plansApi, 'completeSession');
      const feedback = vi.spyOn(mobilityRoutinesApi, 'recordFeedback');
      renderAt(`/routines/${PELVIS_ID}/play?len=short`);
      await screen.findByTestId('player-clock');
      fireEvent.click(screen.getByRole('button', { name: 'Next step' })); // breathing skipped
      await act(async () => {
        await vi.advanceTimersByTimeAsync(69_000); // left hip flexor
      });
      for (let i = 0; i < 10 && screen.queryByTestId('player-clock'); i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }));

      await waitFor(() => expect(complete).toHaveBeenCalled());
      expect(complete.mock.calls[0][1]).toMatchObject({
        durationMinutes: 2,
        work: [{ drill: 'Half-kneeling hip flexor', area: 'Hip flexors', seconds: 60, sets: 1 }],
        drillTicks: [false, true, false, false, false, false, false, false],
      });
      expect(screen.getByText('Stretching this week, a side')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Half-kneeling hip flexor' }));
      fireEvent.click(screen.getByTestId('save-feedback'));
      await waitFor(() => expect(feedback).toHaveBeenCalled());
      expect(feedback.mock.calls[0][1].feedback[1]).toEqual({ drillName: 'Half-kneeling hip flexor', outcome: DrillOutcome.Strained });
      expect(await screen.findByText('Train page')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a YouTube video', () => {
  it('logs itself when it ends, with its real length', async () => {
    const video = { ...followAlongFixture, followAlongUrl: 'https://youtu.be/dQw4w9WgXcQ' };
    installMobilityRoutinesHandlers({ ...mobilityRoutinesHandlers.homeSessions(), list: async () => [video, ...homeSessionsFixture] });
    const complete = vi.spyOn(plansApi, 'completeSession');
    renderAt(`/routines/${video.id}/play`);

    const frame = (await screen.findByTitle(video.name)) as HTMLIFrameElement;
    await waitFor(() => expect(screen.getByTestId('log-video')).toBeEnabled());
    const ended = (origin: string) =>
      act(() => {
        window.dispatchEvent(new MessageEvent('message', { origin, source: frame.contentWindow, data: JSON.stringify({ event: 'infoDelivery', info: { playerState: 0, duration: 1860 } }) }));
      });
    ended('https://example.com');
    expect(complete).not.toHaveBeenCalled();
    ended('https://www.youtube-nocookie.com');

    await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
    expect(complete.mock.calls[0][1]).toMatchObject({ durationMinutes: 31 });
  });
});

describe('HomeTodayCard', () => {
  it('suggests a session, or says today is done', async () => {
    const { unmount } = renderAt('/today');
    expect(await screen.findByTestId('home-today')).toHaveTextContent('Tonight at home');
    unmount();

    const handlers = mobilityRoutinesHandlers.homeSessions();
    const { todayLocal } = await import('@/lib/localDate');
    installMobilityRoutinesHandlers({ ...handlers, history: async () => [{ id: 'x', date: todayLocal(), routineId: PELVIS_ID, routineName: 'Pelvis and hips', minutes: 14, work: null }] });
    renderAt('/today');
    expect(await screen.findByTestId('home-done')).toHaveTextContent('14 min at home today');
  });
});
