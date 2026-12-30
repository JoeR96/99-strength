import { describe, it, expect } from 'vitest';
import { inboxTwoItems } from '@/mocks/fixtures/hevyInbox';
import { dayFromSchedule, planFixture } from '@/mocks/fixtures/plan';
import { SessionKind } from '@/types/plan';
import type { HevyInboxItemDto } from '@/types/hevySync';
import {
  assignRequestFor,
  exerciseCounts,
  exerciseNames,
  extraKindFor,
  extraRequestFor,
  likelyLiftDay,
  suggestedSession,
  workoutMinutes,
} from './inboxAssign';

// The week of Monday 9 November 2026: Sunday 15 (rest) and Wednesday 11 (4×4 + Mobility B).
const [sundayLower, wednesdayPush] = inboxTwoItems('2026-11-09');

const item = (overrides: Partial<HevyInboxItemDto>): HevyInboxItemDto => ({ ...wednesdayPush, ...overrides });

describe('inboxAssign', () => {
  it('assigning to a session sends its date, kind and lift day, and is not an extra', () => {
    const tuesday = dayFromSchedule('2026-11-10').sessions[0];
    expect(assignRequestFor(item({ localDate: '2026-11-10' }), tuesday)).toEqual({
      date: '2026-11-10',
      kind: SessionKind.Lift,
      liftDay: 2,
      extra: false,
    });

    const [fourByFour] = dayFromSchedule('2026-11-11').sessions;
    expect(assignRequestFor(wednesdayPush, fourByFour)).toEqual({
      date: '2026-11-11',
      kind: SessionKind.Cardio,
      liftDay: null,
      extra: false,
    });
  });

  it("reads the extra's kind from why the server could not match it", () => {
    expect(extraKindFor(item({ reason: 'cardio workout with no cardio session that day' }))).toBe(SessionKind.Cardio);
    expect(extraKindFor(item({ reason: 'mobility-only workout with no mobility session that day' }))).toBe(SessionKind.Mobility);
    expect(extraKindFor(item({ reason: 'rest day' }))).toBe(SessionKind.Lift);
    expect(extraKindFor(item({ reason: null }))).toBe(SessionKind.Lift);
  });

  it('an extra lift takes the lift day named in the title, else the first lift day of the plan', () => {
    expect(sundayLower.localDate).toBe('2026-11-15');
    expect(extraRequestFor(sundayLower, planFixture)).toEqual({ date: '2026-11-15', kind: SessionKind.Lift, liftDay: 2, extra: true });
    expect(extraRequestFor(wednesdayPush, planFixture)).toEqual({ date: '2026-11-11', kind: SessionKind.Lift, liftDay: 1, extra: true });
    expect(extraRequestFor(wednesdayPush, null).liftDay).toBe(1);
  });

  it('an extra cardio or mobility session has no lift day', () => {
    const run = item({ title: 'Evening run', reason: 'cardio workout with no cardio session that day' });
    expect(extraRequestFor(run, planFixture)).toEqual({ date: '2026-11-11', kind: SessionKind.Cardio, liftDay: null, extra: true });
  });

  it('offers the session with the same exercises first', () => {
    const plan = [
      { name: 'Bench Press (Barbell)', assignedDay: 1 },
      { name: 'Squat (Barbell)', assignedDay: 2 },
      { name: 'Leg Press', assignedDay: 2 },
      { name: 'Leg Press', assignedDay: 4 },
    ];
    expect(likelyLiftDay(sundayLower, plan)).toBe(2);
    expect(likelyLiftDay(sundayLower, [{ name: 'Bench Press', assignedDay: 1 }])).toBeNull();

    const lift = dayFromSchedule('2026-11-10').sessions[0];
    const upper = { ...lift, label: 'Upper X', liftDay: 1 as const };
    const lower = { ...lift, label: 'Lower X', liftDay: 2 as const };
    const squats = item({ title: 'Evening', reason: null });
    expect(suggestedSession(squats, [upper, lower], 2)).toBe(1);
    expect(suggestedSession(squats, [upper, lower], null)).toBe(0);
    // Squats on a day that only has the upper session.
    expect(suggestedSession(squats, [upper], 2)).toBe(-1);
    expect(suggestedSession(item({ title: 'lower x', reason: null }), [upper, lower], 1)).toBe(1);
    // Only a 4×4 and a mobility routine that day: neither is a lift.
    expect(suggestedSession(squats, dayFromSchedule('2026-11-11').sessions, 2)).toBe(-1);
    expect(extraRequestFor(squats, null, 2).liftDay).toBe(2);
  });

  it('summarises the exercises', () => {
    expect(exerciseCounts(sundayLower)).toBe('4 exercises, 16 sets');
    expect(exerciseNames(sundayLower)).toBe('Squat (Barbell), Romanian Deadlift (Barbell), Leg Press + 1 more');
    expect(exerciseNames(wednesdayPush)).toBe('Bench Press (Barbell), Overhead Press (Barbell)');
    expect(exerciseCounts(item({ exercises: [{ title: 'Plank', templateId: 'X', sets: 1 }] }))).toBe('1 exercise, 1 set');
    expect(exerciseCounts(item({ exercises: [] }))).toBe('No exercises recorded');
  });

  it('gives the length of the workout in minutes when the times make sense', () => {
    expect(workoutMinutes(sundayLower)).toBe(69);
    expect(workoutMinutes(item({ endUtc: 'not a date' }))).toBeNull();
    expect(workoutMinutes(item({ endUtc: wednesdayPush.startUtc }))).toBeNull();
  });
});
