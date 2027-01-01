import { describe, expect, it } from 'vitest';
import { earlierPlanFixture, workoutHistoryFixture } from '@/mocks/fixtures/workoutHistory';
import { joinHistory } from './joinHistory';
import { liftSeries, liftSessions } from './strength';

describe('joinHistory', () => {
  const joined = joinHistory(workoutHistoryFixture, [earlierPlanFixture]);

  it('puts an earlier plan behind the same lift, by calendar week', () => {
    const squat = joined.find((e) => e.exerciseId === 'ex-squat')!;
    // Ten weeks apart, six weeks each.
    expect(liftSeries(squat).points.map((p) => p.week)).toEqual([-9, -8, -7, -6, -5, -4, 1, 2, 3, 4, 5, 6]);
    expect(liftSessions(squat)[0].sets).toContain('110 kg');
  });

  it('keeps lifts the new plan dropped, and leaves the others alone', () => {
    expect(joined.map((e) => e.name)).toEqual(['Bench Press', 'Squat', 'Stair Machine (Floors)', 'Pendlay Row']);
    expect(joined[0].weeklyHistory).toHaveLength(6);
  });

  it('works with no active plan and with nothing at all', () => {
    expect(joinHistory(null, [earlierPlanFixture]).map((e) => e.name)).toEqual(['Squat', 'Pendlay Row']);
    expect(joinHistory(null, [])).toEqual([]);
  });
});
