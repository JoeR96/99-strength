/** "Bench Press (Barbell)" → "Bench Press": the short name used in headings and sentences. */
export function shortExerciseName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name;
}

/** 75 → "75 kg", 77.5 → "77.5 kg", 40.25 → "40.25 kg". */
export function formatWeight(weight: number, unit: string): string {
  return `${Math.round(weight * 100) / 100} ${/pound|lb/i.test(unit) ? 'lbs' : 'kg'}`;
}
