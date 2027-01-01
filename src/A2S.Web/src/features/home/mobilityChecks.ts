/** The five tests of the mobility check: how to do them, which way is better, and how results compare. */

import { daysBetween, type LocalDate } from '@/lib/localDate';
import type { MobilityCheckDto, MobilityMeasurements, SidePair } from '@/types/mobilityCheck';
import type { FigureName } from './figures';

export const CHECK_EVERY_DAYS = 28;

export interface CheckTest {
  key: keyof MobilityMeasurements;
  name: string;
  figure: FigureName;
  how: string;
  unit: 'cm' | 's';
  /** Measured on the left and the right. */
  sided: boolean;
  better: 'lower' | 'higher';
  max: number;
}

export const TESTS: CheckTest[] = [
  { key: 'earToWallCm', name: 'Ear to wall', figure: 'ear', unit: 'cm', sided: false, better: 'lower', max: 60, how: 'Heels, hips and upper back on the wall. Stand relaxed and look straight ahead. Measure from the small flap in front of your ear to the wall.' },
  { key: 'hipFlexorDropCm', name: 'Hip flexor drop', figure: 'hang', unit: 'cm', sided: true, better: 'lower', max: 60, how: 'Lie at the end of the bed, hug one knee and let the other leg hang. Measure how far the hanging knee sits above the mattress edge.' },
  { key: 'oneLegBridgeSeconds', name: 'One-leg bridge', figure: 'one', unit: 's', sided: true, better: 'higher', max: 60, how: 'Lift on one leg with the pelvis level and tucked. Time it until the hips dip or the lower back takes over. Stop at 60.' },
  { key: 'kneeToWallCm', name: 'Knee to wall', figure: 'wall', unit: 'cm', sided: true, better: 'higher', max: 60, how: 'Foot flat, knee touching the wall. Slide the foot back until the heel is about to lift, then measure from toe to wall.' },
  { key: 'deepSquatSeconds', name: 'Deep squat hold', figure: 'squat', unit: 's', sided: false, better: 'higher', max: 120, how: 'Sit as low as you can with both heels down. Time it until they lift or you need to stand. Stop at 120.' },
];

/** A test's values: left then right, or the one result. */
export function valuesOf(test: CheckTest, results: MobilityMeasurements | undefined): (number | null)[] {
  const value = results?.[test.key] ?? null;
  if (!test.sided) return [value as number | null];
  const pair = value as SidePair | null;
  return [pair?.left ?? null, pair?.right ?? null];
}

/** The measurements to save from each test's values; null when every test was skipped. */
export function toMeasurements(values: (number | null)[][]): MobilityMeasurements | null {
  if (values.flat().every((v) => v === null)) return null;
  const entries = TESTS.map((t, i) => [t.key, t.sided ? { left: values[i][0], right: values[i][1] } : values[i][0]]);
  return Object.fromEntries(entries) as unknown as MobilityMeasurements;
}

/** Due when there has never been one, or the last was four weeks ago. */
export function checkIsDue(checks: MobilityCheckDto[], today: LocalDate): boolean {
  const last = checks.at(-1);
  return !last || daysBetween(last.date, today) >= CHECK_EVERY_DAYS;
}

export interface TestResult {
  test: CheckTest;
  /** "L 30, R 35 s", "13 cm". */
  now: string;
  /** "Left better by 10, right same"; null with nothing to compare to. */
  change: string | null;
  improved: boolean;
}

const fmt = (v: number | null) => (v === null ? '–' : String(v));

/** Each test's newest result against the one before it (skipped tests look further back). */
export function latestResults(checks: MobilityCheckDto[]): TestResult[] {
  return TESTS.flatMap((test) => {
    const taken = checks.map((c) => valuesOf(test, c.results)).filter((v) => v.some((x) => x !== null));
    const now = taken.at(-1);
    if (!now) return [];
    const before = taken.at(-2);
    const gains = now.map((v, i) => (v === null || before?.[i] == null ? null : (v - before[i]!) * (test.better === 'higher' ? 1 : -1)));
    const word = (g: number | null) => (g === null ? 'no earlier result' : g > 0 ? `better by ${g}` : g < 0 ? `down ${-g}` : 'same');
    const change = gains.every((g) => g === null) ? null : test.sided ? `Left ${word(gains[0])}, right ${word(gains[1])}` : word(gains[0]).replace(/^./, (c) => c.toUpperCase());
    return [{ test, now: test.sided ? `L ${fmt(now[0])}, R ${fmt(now[1])} ${test.unit}` : `${fmt(now[0])} ${test.unit}`, change, improved: gains.some((g) => g !== null && g > 0) }];
  });
}
