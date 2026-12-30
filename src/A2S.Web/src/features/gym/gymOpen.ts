/**
 * Which section of the gym screen is open. One at a time: the first one still to do. Finishing a lift opens
 * the next; a cardio card or the finisher stays open once logged, so its extra answers can still be given.
 */

import { isCardioDone } from './gymCardio';
import { isFinisherLogged, type GymSessionState, type LiftBlock } from './gymSession';

export type SectionKey = 'warm-up' | 'finisher' | `lift-${number}` | `cardio-${number}`;

export function isBlockDone(state: GymSessionState, block: LiftBlock): boolean {
  return block.lifts.every((l) => state.lifts[l].sets.every((s) => s.done) && state.lifts[l].extraSet?.done !== false);
}

export function currentSection(state: GymSessionState, blocks: LiftBlock[]): SectionKey | null {
  const lifting = state.lifts.some((l) => l.sets.some((s) => s.done || s.leftDone));
  if (!lifting && state.drills.some((d) => !d.done)) return 'warm-up';
  const lift = blocks.findIndex((b) => !isBlockDone(state, b));
  if (lift >= 0) return `lift-${blocks[lift].lifts[0]}`;
  const cardio = state.cardio.findIndex((c) => !c.skipped && !isCardioDone(c));
  if (cardio >= 0) return `cardio-${cardio}`;
  return state.finisher && !isFinisherLogged(state.finisher) ? 'finisher' : null;
}

/** Cardio and finisher cards are not closed from under the person. */
export const staysOpen = (key: SectionKey | null) => key === 'finisher' || (key?.startsWith('cardio-') ?? false);
