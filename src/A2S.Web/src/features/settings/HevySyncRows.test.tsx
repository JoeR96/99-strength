import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { HevySyncRows } from './HevySyncRows';
import { hevySyncApi } from '@/api/hevySync';
import { usersApi } from '@/api/users';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { hevySyncHandlers, installHevySyncHandlers } from '@/mocks/handlers/hevySync';
import { pullSummaryFixture } from '@/mocks/fixtures/hevyInbox';
import { PLAN_ID } from '@/mocks/fixtures/plan';
import { HevyStatusStub } from '@/mocks/HevyStatusStub';

vi.mock('@/lib/localDate', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/localDate')>();
  return { ...actual, todayLocal: vi.fn(() => '2026-11-09') };
});

vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

function renderSettings({ hevyKey = true }: { hevyKey?: boolean } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <HevyStatusStub isConfigured={hevyKey}>
        <MemoryRouter initialEntries={['/settings']}>
          <HevySyncRows />
        </MemoryRouter>
      </HevyStatusStub>
    </QueryClientProvider>
  );
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

describe('HevySyncRows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    installPlansHandlers(plansHandlers.default());
    installHevySyncHandlers(hevySyncHandlers.empty());
    vi.spyOn(usersApi, 'getPreferences').mockResolvedValue({ pushRoutinesToHevy: true });
  });

  afterEach(() => {
    // Back to the real value, and tell TanStack Query's online manager (which listens for the event).
    delete (navigator as { onLine?: boolean }).onLine;
    window.dispatchEvent(new Event('online'));
  });

  it('is not shown without a Hevy key', () => {
    const { container } = renderSettings({ hevyKey: false });
    expect(container).toBeEmptyDOMElement();
  });

  const syncRow = () => screen.getByRole('button', { name: /Sync now/ });
  const readyToSend = () => waitFor(() => expect(syncRow()).toHaveTextContent('Pulls workouts and sends this week'));

  it('Sync now pulls, sends this week, and lists what could not be sent', async () => {
    installHevySyncHandlers({ ...hevySyncHandlers.empty(), pull: async () => pullSummaryFixture({ pulled: 3, matched: 2, unmatched: 1 }) });
    const pull = vi.spyOn(hevySyncApi, 'pull');
    const pushWeek = vi.spyOn(hevySyncApi, 'pushWeek');
    renderSettings();
    await readyToSend();

    fireEvent.click(syncRow());

    await waitFor(() => expect(syncRow()).toHaveTextContent('Matched 2 workouts from Hevy · Sent 6 sessions'));
    expect(pull).toHaveBeenCalledWith(false);
    expect(pushWeek).toHaveBeenCalledWith(PLAN_ID, undefined);
    expect(screen.getByTestId('hevy-not-sent')).toHaveTextContent('C25K run, Sat 14 Nov: not sent');
    expect(screen.getByRole('link', { name: '1 workout to match' })).toHaveAttribute('href', '/today?match=1');
  });

  it('with planned routines off it only pulls', async () => {
    vi.spyOn(usersApi, 'getPreferences').mockResolvedValue({ pushRoutinesToHevy: false });
    const pushWeek = vi.spyOn(hevySyncApi, 'pushWeek');
    renderSettings();
    expect(await screen.findByRole('switch', { name: 'Send planned routines' })).not.toBeChecked();

    fireEvent.click(syncRow());

    await waitFor(() => expect(syncRow()).toHaveTextContent('Nothing new from Hevy'));
    expect(pushWeek).not.toHaveBeenCalled();
  });

  it('turns planned routines off', async () => {
    const set = vi.spyOn(usersApi, 'setPreferences').mockResolvedValue({ pushRoutinesToHevy: false });
    renderSettings();
    const toggle = await screen.findByRole('switch', { name: 'Send planned routines' });
    fireEvent.click(toggle);
    await waitFor(() => expect(set).toHaveBeenCalledWith({ pushRoutinesToHevy: false }));
    await waitFor(() => expect(toggle).not.toBeChecked());
  });

  it('without a plan it only pulls', async () => {
    installPlansHandlers(plansHandlers.noPlan());
    const pushWeek = vi.spyOn(hevySyncApi, 'pushWeek');
    renderSettings();
    fireEvent.click(syncRow());
    await waitFor(() => expect(syncRow()).toHaveTextContent(/Nothing/));
    expect(pushWeek).not.toHaveBeenCalled();
  });

  it('says why once when Hevy is down', async () => {
    installHevySyncHandlers(hevySyncHandlers.writesFail());
    renderSettings();
    await readyToSend();
    fireEvent.click(syncRow());
    expect(await screen.findByRole('alert')).toHaveTextContent('Hevy is unavailable');
  });

  it('does nothing offline and says so', async () => {
    const pull = vi.spyOn(hevySyncApi, 'pull');
    renderSettings();
    setOnline(false);
    expect(syncRow()).toHaveTextContent("You're offline");
    fireEvent.click(syncRow());
    expect(pull).not.toHaveBeenCalled();
  });
});
