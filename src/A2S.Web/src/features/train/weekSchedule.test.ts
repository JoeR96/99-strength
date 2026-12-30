import { describe, expect, it } from 'vitest';
import { planFixture } from '@/mocks/fixtures/plan';
import { SessionKind } from '@/types/plan';
import { addRoutine, addTrack, moveSession, removeSession, sessionsOn, trackIsForDay, weekCounts } from './weekSchedule';

const week = planFixture.schedule;
const track = { id: 't-1', name: 'Walk builder' };

describe('your week', () => {
  it('adds a session, and the day stops being a rest day', () => {
    const next = addRoutine(week, 0, { id: 'r-1', name: 'Home core' });
    expect(next.filter((s) => s.day === 0)).toEqual([expect.objectContaining({ kind: SessionKind.Mobility, mobilityRoutineId: 'r-1', label: 'Home core', cardioProtocolId: null })]);
    expect(weekCounts(next)).toBe('4 gym · 2 cardio · 2 at home');
  });

  it('moves a lift with everything set on it', () => {
    const lift = { ...week[0], warmUpRoutineId: 'warm' };
    const next = moveSession([lift, ...week.slice(1)], lift, 6);
    expect(sessionsOn(next, 1)).toHaveLength(0);
    expect(sessionsOn(next, 6)).toContainEqual({ ...lift, day: 6 });
  });

  it('removes only the session picked', () => {
    const [cardio, mobility] = sessionsOn(week, 3);
    expect(sessionsOn(removeSession(week, cardio), 3)).toEqual([mobility]);
  });

  it('shows a track every day until it has days', () => {
    expect(trackIsForDay(undefined, 't-1', 2)).toBe(true);
    expect(trackIsForDay(week, 't-1', 2)).toBe(true);
    const next = addTrack(week, 2, track);
    expect(trackIsForDay(next, 't-1', 2)).toBe(true);
    expect(trackIsForDay(next, 't-1', 3)).toBe(false);
  });
});
