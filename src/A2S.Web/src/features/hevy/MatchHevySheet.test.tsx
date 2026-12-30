import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MatchHevySheet } from './MatchHevySheet';
import { useHevyInbox } from '@/hooks/useHevySync';
import { hevySyncApi } from '@/api/hevySync';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { hevySyncHandlers, installHevySyncHandlers } from '@/mocks/handlers/hevySync';
import { INBOX_SUNDAY_LOWER_ID, INBOX_WEDNESDAY_UPPER_ID } from '@/mocks/fixtures/hevyInbox';
import { SessionKind } from '@/types/plan';

// Monday 9 November 2026: the fixtures put the workouts on Sunday 15 (rest) and Wednesday 11 (4×4 + Mobility B).
vi.mock('@/lib/localDate', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/localDate')>();
  return { ...actual, todayLocal: vi.fn(() => '2026-11-09') };
});

function Host() {
  const inbox = useHevyInbox(true);
  return inbox.data ? <MatchHevySheet items={inbox.data} onClose={() => {}} /> : null;
}

function renderSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Host />
    </QueryClientProvider>
  );
}

const card = (id: string) => screen.findByTestId(`inbox-item-${id}`);

describe('MatchHevySheet', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    installPlansHandlers(plansHandlers.week());
    installHevySyncHandlers(hevySyncHandlers.twoItems());
  });
  afterEach(() => {
    delete (navigator as { onLine?: boolean }).onLine;
    window.dispatchEvent(new Event('online'));
  });

  it("matches a workout to one of that day's sessions", async () => {
    const assign = vi.spyOn(hevySyncApi, 'assign');
    renderSheet();
    const wednesday = await card(INBOX_WEDNESDAY_UPPER_ID);
    expect(await within(wednesday).findByRole('option', { name: 'Norwegian 4×4' })).toBeInTheDocument();
    expect(within(wednesday).getByRole('option', { name: 'Mobility B' })).toBeInTheDocument();

    // A lifting workout is not offered as the day's cardio, but it can be picked.
    const select = within(wednesday).getByRole('combobox');
    expect(select).toHaveValue('extra');
    fireEvent.change(select, { target: { value: '0' } });
    fireEvent.click(within(wednesday).getByRole('button', { name: 'Match Push day' }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith(INBOX_WEDNESDAY_UPPER_ID, { date: '2026-11-11', kind: SessionKind.Cardio, liftDay: null, extra: false }));
    await waitFor(() => expect(screen.queryByTestId(`inbox-item-${INBOX_WEDNESDAY_UPPER_ID}`)).not.toBeInTheDocument());
  });

  it('a workout on a rest day can only be an extra', async () => {
    const assign = vi.spyOn(hevySyncApi, 'assign');
    renderSheet();
    const sunday = await card(INBOX_SUNDAY_LOWER_ID);
    const match = within(sunday).getByRole('button', { name: 'Match Lower A' });
    await waitFor(() => expect(match).toBeEnabled());
    expect(within(sunday).getAllByRole('option').map((o) => o.textContent)).toEqual(['Extra lift (your plan stays as it is)']);

    fireEvent.click(match);

    await waitFor(() => expect(assign).toHaveBeenCalledWith(INBOX_SUNDAY_LOWER_ID, { date: '2026-11-15', kind: SessionKind.Lift, liftDay: 2, extra: true }));
  });

  it('Ignore takes it off the list', async () => {
    const ignore = vi.spyOn(hevySyncApi, 'ignore');
    renderSheet();
    fireEvent.click(within(await card(INBOX_SUNDAY_LOWER_ID)).getByRole('button', { name: 'Ignore Lower A' }));

    await waitFor(() => expect(ignore).toHaveBeenCalledWith(INBOX_SUNDAY_LOWER_ID));
    await waitFor(() => expect(screen.queryByTestId(`inbox-item-${INBOX_SUNDAY_LOWER_ID}`)).not.toBeInTheDocument());
  });

  it("a failed match keeps the workout and shows the server's reason", async () => {
    installHevySyncHandlers(hevySyncHandlers.writesFail());
    renderSheet();
    const wednesday = await card(INBOX_WEDNESDAY_UPPER_ID);
    await within(wednesday).findByRole('option', { name: 'Norwegian 4×4' });
    fireEvent.click(within(wednesday).getByRole('button', { name: 'Match Push day' }));

    expect(await within(wednesday).findByRole('alert')).toHaveTextContent('Hevy is unavailable');
  });

  it('offline it is read-only', async () => {
    renderSheet();
    const sunday = await card(INBOX_SUNDAY_LOWER_ID);
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    act(() => void window.dispatchEvent(new Event('offline')));

    expect(within(sunday).getByRole('button', { name: 'Match Lower A' })).toBeDisabled();
    expect(within(sunday).getByRole('button', { name: 'Ignore Lower A' })).toBeDisabled();
  });
});
