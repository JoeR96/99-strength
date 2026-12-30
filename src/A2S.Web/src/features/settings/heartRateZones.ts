export const WHOOP_ZONES = [50, 60, 70, 80, 90];

export function isWhoopZones(lowers: number[]): boolean {
  return lowers.every((floor, i) => floor === WHOOP_ZONES[i]);
}

/** Five rising floors between 30 and 99, or a message saying what is wrong. */
export function validateZones(max: number | null, floors: number[]): string | null {
  if (max !== null && !(max >= 100 && max <= 240)) return 'Max heart rate is 100 to 240';
  if (floors.some((f) => !Number.isFinite(f) || f < 30 || f > 99)) return 'Zones start between 30 and 99%';
  if (floors.some((f, i) => i > 0 && f <= floors[i - 1])) return 'Each zone must start above the one before';
  return null;
}
