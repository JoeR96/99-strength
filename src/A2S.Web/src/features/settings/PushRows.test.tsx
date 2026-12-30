import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { pushApi } from '@/api/push';
import { fakePushClient, installPushHandlers, pushHandlers, STORY_ENDPOINT } from '@/mocks/handlers/push';
import { PushRows } from './PushRows';
import { toTimeInput } from './pushKeys';
import { detectPushSupport, readSupportEnv, urlBase64ToUint8Array, type SupportEnv } from './pushSupport';

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const desktopChrome: SupportEnv = { hasPushManager: true, hasServiceWorker: true, hasNotification: true, isIos: false, standalone: false };
const iosSafariTab: SupportEnv = { hasPushManager: false, hasServiceWorker: true, hasNotification: false, isIos: true, standalone: false };
const iosStandalone: SupportEnv = { hasPushManager: true, hasServiceWorker: true, hasNotification: true, isIos: true, standalone: true };
const oldBrowser: SupportEnv = { hasPushManager: false, hasServiceWorker: false, hasNotification: false, isIos: false, standalone: false };

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('push support matrix', () => {
  it('desktop Chrome: supported', () => expect(detectPushSupport(desktopChrome)).toBe('supported'));
  it('iOS Safari in a tab: needs installing first', () => expect(detectPushSupport(iosSafariTab)).toBe('ios-needs-install'));
  it('iOS Safari installed to the Home Screen: supported', () => expect(detectPushSupport(iosStandalone)).toBe('supported'));
  it('a browser without PushManager: unsupported', () => expect(detectPushSupport(oldBrowser)).toBe('unsupported'));

  it('readSupportEnv reads iOS from the user agent and standalone from navigator.standalone', () => {
    const win = {
      navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1', standalone: true, serviceWorker: {} },
      matchMedia: () => ({ matches: false }),
      PushManager: function PushManager() {},
      Notification: function Notification() {},
    } as unknown as Window;
    expect(readSupportEnv(win)).toEqual({ hasPushManager: true, hasServiceWorker: true, hasNotification: true, isIos: true, standalone: true });
  });

  it('readSupportEnv treats a touch MacIntel as iPadOS and a plain desktop as not iOS', () => {
    const ipad = { navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari', platform: 'MacIntel', maxTouchPoints: 5 }, matchMedia: () => ({ matches: false }) } as unknown as Window;
    const mac = { navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome', platform: 'MacIntel', maxTouchPoints: 0 }, matchMedia: () => ({ matches: false }) } as unknown as Window;
    expect(readSupportEnv(ipad).isIos).toBe(true);
    expect(readSupportEnv(mac).isIos).toBe(false);
  });

  it('decodes a base64url key to bytes', () => {
    expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3]);
    expect(Array.from(urlBase64ToUint8Array('_-8'))).toEqual([255, 239]);
  });

  it('toTimeInput trims seconds and defaults to 17:30', () => {
    expect(toTimeInput('06:45:00')).toBe('06:45');
    expect(toTimeInput(null)).toBe('17:30');
  });
});

const session = () => screen.findByRole('switch', { name: 'Session reminder' });
const habits = () => screen.getByRole('switch', { name: 'Habit nudge at 20:00' });

describe('PushRows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    installPushHandlers(pushHandlers.default());
  });

  it('iOS Safari in a tab opens the install steps and has no switches', () => {
    render(<PushRows env={iosSafariTab} client={fakePushClient()} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: /Notifications/ }));
    expect(screen.getByTestId('push-install-steps')).toHaveTextContent(/add to home screen/i);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('an unsupported browser says so', () => {
    render(<PushRows env={oldBrowser} client={fakePushClient()} />, { wrapper });
    expect(screen.getByText('Not in this browser')).toBeInTheDocument();
  });

  it('turning one on asks permission, subscribes with the server key and leaves the other off', async () => {
    const subscribeSpy = vi.spyOn(pushApi, 'subscribe');
    render(<PushRows env={desktopChrome} client={fakePushClient()} />, { wrapper });

    const toggle = await session();
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);

    await waitFor(() => expect(subscribeSpy).toHaveBeenCalledTimes(1));
    expect(subscribeSpy.mock.calls[0][0]).toMatchObject({
      endpoint: STORY_ENDPOINT,
      p256dh: 'story-p256dh',
      auth: 'story-auth',
      sessionStartTime: '17:30',
      sessionNudgeEnabled: true,
      habitNudgeEnabled: false,
    });
    await waitFor(() => expect(habits()).toBeEnabled());
    expect(await session()).toBeChecked();
    expect(habits()).not.toBeChecked();
    expect(screen.getByRole('button', { name: /Reminder time/ })).toHaveTextContent('17:30');
  });

  it('permission refused: nothing is stored and the row says it is blocked', async () => {
    const subscribeSpy = vi.spyOn(pushApi, 'subscribe');
    render(<PushRows env={desktopChrome} client={fakePushClient({ grant: 'denied' })} />, { wrapper });

    const toggle = await session();
    await waitFor(() => expect(toggle).toBeEnabled());
    fireEvent.click(toggle);

    expect(await screen.findByText('Blocked')).toBeInTheDocument();
    expect(subscribeSpy).not.toHaveBeenCalled();
  });

  it('already on: saves a new time, and turning both off unsubscribes the device', async () => {
    installPushHandlers(pushHandlers.subscribed());
    const client = fakePushClient({ permission: 'granted', subscribed: true });
    const subscribeSpy = vi.spyOn(pushApi, 'subscribe');
    const unsubscribeSpy = vi.spyOn(pushApi, 'unsubscribe');
    render(<PushRows env={iosStandalone} client={client} />, { wrapper });

    fireEvent.click(await screen.findByRole('button', { name: /Reminder time/ }));
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '06:45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(subscribeSpy).toHaveBeenCalledWith(expect.objectContaining({ sessionStartTime: '06:45', sessionNudgeEnabled: true, habitNudgeEnabled: true })));
    await waitFor(() => expect(screen.queryByLabelText('Time')).not.toBeInTheDocument());

    await waitFor(() => expect(habits()).toBeEnabled());
    fireEvent.click(habits());
    await waitFor(() => expect(subscribeSpy).toHaveBeenLastCalledWith(expect.objectContaining({ sessionStartTime: '06:45', sessionNudgeEnabled: true, habitNudgeEnabled: false })));
    expect(unsubscribeSpy).not.toHaveBeenCalled();

    await waitFor(() => expect(habits()).toBeEnabled());
    fireEvent.click(await session());
    await waitFor(() => expect(unsubscribeSpy).toHaveBeenCalledWith(STORY_ENDPOINT));
    await waitFor(() => expect(client.subscription).toBeNull());
  });

  it('a server without VAPID keys says notifications are not set up', async () => {
    installPushHandlers(pushHandlers.unconfigured());
    render(<PushRows env={desktopChrome} client={fakePushClient()} />, { wrapper });
    expect(await screen.findByText('Not set up')).toBeInTheDocument();
  });
});
