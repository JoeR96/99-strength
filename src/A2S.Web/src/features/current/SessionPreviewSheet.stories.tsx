import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { SessionPreviewSheet } from './SessionPreviewSheet';
import { cycleFixture } from '@/mocks/fixtures/cycle';
import { phoneParameters } from '@/mocks/storyProviders';

const meta = {
  title: 'Features/Current/SessionPreviewSheet',
  component: SessionPreviewSheet,
  parameters: phoneParameters,
  args: { session: cycleFixture({ week: 3, day: 2 }).sessions[1], warmUp: null, before: 'Lower A', onClose: fn() },
} satisfies Meta<typeof SessionPreviewSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The session after the current one, opened from Today. */
export const Next: Story = {};
