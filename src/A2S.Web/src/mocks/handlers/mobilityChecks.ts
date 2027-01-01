/** Story/test handlers for `mobilityChecksApi`. */

import { mobilityChecksApi } from '@/api/mobilityChecks';
import { addDays, todayLocal } from '@/lib/localDate';
import type { MobilityCheckDto } from '@/types/mobilityCheck';
import { installHandlers, rejectWith } from './install';

type Handlers = Partial<typeof mobilityChecksApi>;

/** Two checks four weeks apart; the newer one `daysAgo` days ago. */
export function checksFixture(daysAgo = 5, today = todayLocal()): MobilityCheckDto[] {
  return [
    { date: addDays(today, -daysAgo - 28), results: { earToWallCm: 14, hipFlexorDropCm: { left: 5, right: 3 }, oneLegBridgeSeconds: { left: 20, right: 30 }, kneeToWallCm: { left: 7, right: 9 }, deepSquatSeconds: 35 } },
    { date: addDays(today, -daysAgo), results: { earToWallCm: 13, hipFlexorDropCm: { left: 3, right: 3 }, oneLegBridgeSeconds: { left: 30, right: 35 }, kneeToWallCm: { left: 8, right: 9 }, deepSquatSeconds: null } },
  ];
}

export const mobilityChecksHandlers = {
  default: (): Handlers => ({ list: async () => checksFixture(), save: async (date, results) => ({ date, results }) }),
  empty: (): Handlers => ({ list: async () => [], save: async (date, results) => ({ date, results }) }),
  error: (): Handlers => ({ list: rejectWith(500) }),
};

export function installMobilityChecksHandlers(handlers: Handlers = mobilityChecksHandlers.default()): void {
  installHandlers(mobilityChecksApi, handlers);
}
