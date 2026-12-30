import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { HeartRateRows } from './HeartRateRows';
import { validateZones } from './heartRateZones';
import { cardioTracksApi } from '@/api/cardioTracks';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const zones = {
  maxHeartRate: 190,
  lowerPercents: [50, 60, 70, 80, 90],
  bands: [],
};

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('HeartRateRows', () => {
  beforeEach(() => {
    vi.spyOn(cardioTracksApi, 'getZones').mockResolvedValue(zones);
  });

  it('shows the bpm range of each zone and saves edited floors', async () => {
    const setZones = vi.spyOn(cardioTracksApi, 'setZones').mockResolvedValue({ ...zones, lowerPercents: [55, 65, 75, 85, 92] });
    wrap(<HeartRateRows />);

    fireEvent.click(await screen.findByRole('button', { name: /Heart-rate zones/ }));
    expect(await screen.findByText('114–133')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Z1'), { target: { value: '55' } });
    fireEvent.change(screen.getByLabelText('Z2'), { target: { value: '65' } });
    fireEvent.change(screen.getByLabelText('Z3'), { target: { value: '75' } });
    fireEvent.change(screen.getByLabelText('Z4'), { target: { value: '85' } });
    fireEvent.change(screen.getByLabelText('Z5'), { target: { value: '92' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(setZones).toHaveBeenCalledWith(190, [55, 65, 75, 85, 92]));
  });

  it('sends null zones for the WHOOP defaults, and refuses floors that do not rise', async () => {
    const setZones = vi.spyOn(cardioTracksApi, 'setZones').mockResolvedValue(zones);
    wrap(<HeartRateRows />);

    fireEvent.click(await screen.findByRole('button', { name: /Heart-rate zones/ }));
    fireEvent.change(await screen.findByLabelText('Z3'), { target: { value: '55' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toHaveTextContent('start above');

    fireEvent.click(screen.getByRole('button', { name: 'Use WHOOP zones' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(setZones).toHaveBeenCalledWith(190, null));
  });

  it('shows both current values, and saves a new max with the stored zones', async () => {
    const setZones = vi.spyOn(cardioTracksApi, 'setZones').mockResolvedValue({ ...zones, maxHeartRate: 185 });
    wrap(<HeartRateRows />);

    expect(await screen.findByRole('button', { name: /Heart-rate zones/ })).toHaveTextContent('WHOOP');
    const row = screen.getByRole('button', { name: /Max heart rate/ });
    expect(row).toHaveTextContent('190 bpm');
    fireEvent.click(row);
    fireEvent.change(screen.getByLabelText('Beats per minute'), { target: { value: '185' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(setZones).toHaveBeenCalledWith(185, null));
    expect(await screen.findByText('185 bpm')).toBeInTheDocument();
  });

  it('validates max HR', () => {
    expect(validateZones(250, [50, 60, 70, 80, 90])).toMatch(/100 to 240/);
    expect(validateZones(null, [50, 60, 70, 80, 90])).toBeNull();
  });
});
