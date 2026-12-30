import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { trainingDataApi } from '@/api/trainingData';
import { GYM_SESSION_PREFIX } from '@/features/gym/gymSession';
import { StartFreshRow } from './StartFreshRow';

const pending = vi.hoisted(() => ({ count: 0 }));
vi.mock('@/offline/context', () => ({ usePendingSyncCount: () => pending.count }));

const backup = { id: 'b1', createdAtUtc: '2026-12-30T12:00:00Z', plans: ['Old plan'], sessions: 4 };

async function openSheet() {
  const onDone = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StartFreshRow onDone={onDone} />
    </QueryClientProvider>
  );
  await userEvent.click(screen.getByRole('button', { name: 'Start fresh' }));
  return onDone;
}

describe('StartFreshRow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pending.count = 0;
    vi.spyOn(trainingDataApi, 'backups').mockResolvedValue([backup]);
  });

  it('wipes only after confirming, and forgets the half-done session on this phone', async () => {
    const wipe = vi.spyOn(trainingDataApi, 'wipe').mockResolvedValue();
    localStorage.setItem(`${GYM_SESSION_PREFIX}w:1:1`, '{}');
    const onDone = await openSheet();

    await userEvent.click(screen.getByRole('button', { name: /Wipe training data/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(wipe).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /Wipe training data/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Wipe it' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(wipe).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(`${GYM_SESSION_PREFIX}w:1:1`)).toBeNull();
  });

  it('ends the plan without wiping', async () => {
    const endPlan = vi.spyOn(trainingDataApi, 'endPlan').mockResolvedValue();
    const onDone = await openSheet();
    await userEvent.click(screen.getByRole('button', { name: /End current plan/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'End plan' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(endPlan).toHaveBeenCalledTimes(1);
  });

  it('puts a backup back', async () => {
    const restore = vi.spyOn(trainingDataApi, 'restore').mockResolvedValue();
    await openSheet();
    await userEvent.click(await screen.findByRole('button', { name: /30 Dec 2026.*Old plan · 4 sessions/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Put it back' }));
    await waitFor(() => expect(restore).toHaveBeenCalledWith('b1'));
  });

  it('waits while logs are still queued on this phone', async () => {
    pending.count = 2;
    await openSheet();
    expect(screen.getByText(/still waiting to sync/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Wipe/ })).not.toBeInTheDocument();
  });
});
