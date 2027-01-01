/** Muscle names used by the body map, and the helpers that turn worked muscles into words. */

export type Muscle =
  | 'chest' | 'abdominals' | 'biceps' | 'triceps' | 'neck' | 'traps' | 'shoulders' | 'adductors' | 'quadriceps'
  | 'calves' | 'forearms' | 'upper_back' | 'lats' | 'lower_back' | 'abductors' | 'glutes' | 'hamstrings';

export interface Worked {
  main: Muscle[];
  helps: Muscle[];
}

const NAMES: Partial<Record<Muscle, string>> = {
  quadriceps: 'quads',
  abdominals: 'core',
  upper_back: 'upper back',
  lower_back: 'lower back',
  abductors: 'outer hips',
  adductors: 'inner thighs',
};

export const muscleName = (m: Muscle): string => NAMES[m] ?? m;

/** "a, b and c". */
export function listing(words: string[]): string {
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : (words[0] ?? '');
}

export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Everything several moves work together; a muscle that is main anywhere is not listed as helping. */
export function combine(moves: Worked[]): Worked {
  const main = [...new Set(moves.flatMap((m) => m.main))];
  return { main, helps: [...new Set(moves.flatMap((m) => m.helps))].filter((m) => !main.includes(m)) };
}
