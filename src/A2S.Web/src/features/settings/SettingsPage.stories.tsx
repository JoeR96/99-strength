import type { Decorator, Meta, StoryObj } from '@storybook/react';
import { userEvent, within } from 'storybook/test';
import { cardioTracksApi } from '@/api/cardioTracks';
import { trainingDataApi } from '@/api/trainingData';
import { usersApi } from '@/api/users';
import { apiTokenHandlers, installApiTokenHandlers } from '@/mocks/handlers/apiTokens';
import { habitsHandlers, installHabitsHandlers } from '@/mocks/handlers/habits';
import { hevySyncHandlers, installHevySyncHandlers } from '@/mocks/handlers/hevySync';
import { installHandlers } from '@/mocks/handlers/install';
import { installMobilityRoutinesHandlers } from '@/mocks/handlers/mobilityRoutines';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';
import { fakePushClient, installPushHandlers, pushHandlers } from '@/mocks/handlers/push';
import { phoneParameters, withApiMocks, withAppProviders, withHevyStatus } from '@/mocks/storyProviders';
import { SettingsPage } from './SettingsPage';

const chrome = { hasPushManager: true, hasServiceWorker: true, hasNotification: true, isIos: false, standalone: false };

const meta = {
  title: 'Pages/Settings/You',
  component: SettingsPage,
  parameters: phoneParameters,
  args: { push: { env: chrome, client: fakePushClient({ permission: 'granted', subscribed: true }) } },
  decorators: [withAppProviders('/settings')],
} satisfies Meta<typeof SettingsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const mocks: Decorator = withApiMocks(() => {
  installHabitsHandlers(habitsHandlers.default());
  installPlansHandlers(plansHandlers.default());
  installMobilityRoutinesHandlers();
  installPushHandlers(pushHandlers.subscribed());
  installHevySyncHandlers(hevySyncHandlers.empty());
  installApiTokenHandlers(apiTokenHandlers.empty());
  installHandlers(cardioTracksApi, { getZones: async () => ({ maxHeartRate: 190, lowerPercents: [50, 60, 70, 80, 90], bands: [] }) });
  installHandlers(trainingDataApi, { backups: async () => [{ id: 'b1', createdAtUtc: '2026-12-30T18:00:00Z', plans: ['Falador Fat Furnace'], sessions: 21 }] });
  installHandlers(usersApi, { getPreferences: async () => ({ pushRoutinesToHevy: true }), setPreferences: async (p) => p });
});

function open(name: RegExp): Story['play'] {
  return async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole('button', { name }));
  };
}

const connected = [withHevyStatus(true), mocks];

export const Default: Story = { decorators: connected };

/** No Hevy key and notifications off. */
export const NothingConnected: Story = {
  args: { push: { env: chrome, client: fakePushClient() } },
  decorators: [withHevyStatus(false), mocks],
};

export const WarmUps: Story = { decorators: connected, play: open(/Warm-ups and finishers/) };
export const Zones: Story = { decorators: connected, play: open(/Heart-rate zones/) };
export const HevyAccount: Story = { decorators: connected, play: open(/Account/) };
/** After Sync now: what was pulled and sent, and the one session that could not be. */
export const Synced: Story = {
  decorators: connected,
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole('button', { name: /Sync now.*sends this week/ }));
  },
};
export const Tokens: Story = { decorators: connected, play: open(/Desktop widget tokens/) };
export const StartFresh: Story = { decorators: connected, play: open(/Start fresh/) };
