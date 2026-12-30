import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { MatchHevySheet } from './MatchHevySheet';
import { withAppProviders, withApiMocks, phoneParameters } from '@/mocks/storyProviders';
import { inboxTwoItems } from '@/mocks/fixtures/hevyInbox';
import { installPlansHandlers, plansHandlers } from '@/mocks/handlers/plans';

const meta = {
  title: 'Features/Hevy/MatchHevySheet',
  component: MatchHevySheet,
  parameters: phoneParameters,
  args: { onClose: fn() },
  decorators: [withApiMocks(() => installPlansHandlers(plansHandlers.week())), withAppProviders('/today')],
} satisfies Meta<typeof MatchHevySheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One workout on a day with sessions to pick from, one on a rest day. */
export const TwoWorkouts: Story = { args: { items: inboxTwoItems('2026-11-09') } };

/** The last one was matched. */
export const NothingLeft: Story = { args: { items: [] } };
