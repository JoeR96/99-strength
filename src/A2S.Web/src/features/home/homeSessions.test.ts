import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { buildSteps, routineMinutes } from '@/features/routines/routinePlayer';
import { PELVIS_ID, POSTURE_ID, homeHistoryFixture, homeSessionsFixture } from '@/mocks/fixtures/homeSessions';
import { homeYogaFixture } from '@/mocks/fixtures/mobility';
import type { HomeSessionLogDto } from '@/types/mobility';
import { drillInfo } from './drills';
import { homeWeeks, plannedWork, suggestSession, withLength, workDone } from './homeSessions';
import { youTubeId } from './youtube';

const [pelvis, , whole] = homeSessionsFixture;
const TODAY = '2026-11-12'; // a Thursday

describe('session lengths', () => {
  it('short is one set of each, long one more of what counts', () => {
    expect(withLength(pelvis, 'short').drills.map((d) => d.sets)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(withLength(pelvis, 'long').drills.map((d) => d.sets)).toEqual([1, 3, 4, 3, 2, 3, 3, 2]);
    expect(withLength(whole, 'short').drills).toHaveLength(4);
  });

  it('gets longer each time', () => {
    const minutes = (['short', 'medium', 'long'] as const).map((l) => routineMinutes(withLength(pelvis, l)));
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(new Set(minutes).size).toBe(3);
  });

  it("leaves the person's own routines alone", () => {
    expect(withLength(homeYogaFixture, 'short')).toBe(homeYogaFixture);
  });
});

describe('workDone', () => {
  it('counts stretch time on one side and every set', () => {
    const work = plannedWork(pelvis);
    expect(work.find((w) => w.drill === 'Half-kneeling hip flexor')).toEqual({ drill: 'Half-kneeling hip flexor', area: 'Hip flexors', seconds: 120, sets: 4 });
    expect(work.find((w) => w.drill === 'Side plank')).toMatchObject({ area: 'Pelvis', sets: 5 });
    expect(work.find((w) => w.drill === '90/90 breathing')).toMatchObject({ area: null });
  });

  it('leaves out skipped steps', () => {
    const steps = buildSteps(pelvis);
    expect(workDone(steps, steps.map((_, i) => i === 1))).toEqual([{ drill: 'Half-kneeling hip flexor', area: 'Hip flexors', seconds: 60, sets: 1 }]);
  });
});

describe('homeWeeks', () => {
  it('totals each Monday-first week and keeps empty ones', () => {
    const log = (date: string, minutes: number): HomeSessionLogDto => ({ id: date, date, routineId: PELVIS_ID, routineName: '', minutes, work: [{ drill: 'x', area: 'Hip flexors', seconds: 90, sets: 2 }, { drill: 'y', area: 'Pelvis', seconds: 30, sets: 3 }] });
    const weeks = homeWeeks([log('2026-10-27', 10), log('2026-11-09', 14), log('2026-11-12', 12), { ...log('2026-11-10', 20), work: null }], TODAY, 3);
    expect(weeks.map((w) => [w.start, w.minutes, w.sessions])).toEqual([['2026-10-26', 10, 1], ['2026-11-02', 0, 0], ['2026-11-09', 46, 3]]);
    expect(weeks[2]).toMatchObject({ stretch: { 'Hip flexors': 3 }, posture: { Pelvis: 6 } });
  });
});

describe('suggestSession', () => {
  it("takes what the week plans, including a routine the session replaced", () => {
    expect(suggestSession([{ ...homeYogaFixture, name: 'Full-body flow' }], homeSessionsFixture, [], TODAY)).toBe('whole');
  });

  it('otherwise picks the posture session done least, then longest ago', () => {
    const log = (routineId: string, date: string): HomeSessionLogDto => ({ id: date, date, routineId, routineName: null, minutes: 10, work: null });
    expect(suggestSession([], homeSessionsFixture, [log(PELVIS_ID, '2026-11-11')], TODAY)).toBe('posture');
    expect(suggestSession([], homeSessionsFixture, [log(PELVIS_ID, '2026-11-09'), log(POSTURE_ID, '2026-11-11')], TODAY)).toBe('pelvis');
    expect(homeHistoryFixture(TODAY).every((l) => l.date < TODAY)).toBe(true);
  });
});

describe('the catalogue on the server', () => {
  it('uses only drill names the app has a picture, a video and muscles for', () => {
    const file = '../A2S.Application/Mobility/HomeSessionCatalog.cs';
    expect(existsSync(file)).toBe(true);
    const names = [...readFileSync(file, 'utf8').matchAll(/(?:Plain|Levelled)\("([^"]+)"/g)].map((m) => m[1]);
    expect(names).toHaveLength(15);
    expect(names.filter((n) => !drillInfo(n))).toEqual([]);
    const videos = names.map((n) => drillInfo(n)!.video);
    expect(videos.filter((v) => youTubeId(`https://youtu.be/${v}`) !== v)).toEqual([]);
    expect(new Set(videos).size).toBe(names.length);
  });
});

describe('youTubeId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3s', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'dQw4w9WgXcQ'],
    ['https://m.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://example.com/watch?v=dQw4w9WgXcQ', null],
    ['not a link', null],
  ])('%s', (link, id) => expect(youTubeId(link)).toBe(id));
});
