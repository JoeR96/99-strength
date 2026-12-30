import { describe, expect, it } from 'vitest';
import type { GymLift, GymSet } from './gymSession';
import { liftSummary } from './gymText';

const set = (setNumber: number, reps: number, isAmrap = false): GymSet => ({ setNumber, plannedWeight: 67.5, plannedReps: reps, weight: 67.5, reps, isAmrap, done: false });
const lift = (sets: GymSet[], extra: Partial<GymLift> = {}): GymLift => ({ exerciseId: 'a', name: 'Bench', restSeconds: 90, unit: 'kg', sets, ...extra });

describe('liftSummary', () => {
  it('writes sets the way Today does', () => {
    expect(liftSummary(lift([set(1, 4), set(2, 4), set(3, 4), set(4, 4), set(5, 8, true)]))).toBe('4 × 4, 1 × 8+ · 67.5 kg');
    expect(liftSummary(lift([set(1, 12), set(2, 12), set(3, 12)], { repRange: '10–12' }))).toBe('3 × 10–12 · 67.5 kg');
  });
});
