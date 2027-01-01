/**
 * Front and back body outline with the worked muscles filled in. `levels` go from dimmest to brightest.
 * Outline paths: react-muscle-highlighter (MIT), lats, upper back, glutes and outer hips split by us.
 */

import paths from './bodyPaths.json';
import { capitalise, listing, muscleName, type Muscle, type Worked } from './muscles';

/** Dim, middle, bright: helper, and main, or few to many weekly sets. */
export const MAP_COLOURS = ['#7a4220', '#c9601a', '#ff9a4d'] as const;

const parts = paths.parts as Record<Muscle, string>;
const join = (muscles: Muscle[]) => muscles.map((m) => parts[m] ?? '').join('');

interface BodyMapProps {
  levels: [Muscle[], Muscle[], Muscle[]];
  /** Read out instead of the picture; leave out when the text beside it says the same. */
  label?: string;
  className?: string;
}

export function BodyMap({ levels, label, className }: BodyMapProps) {
  return (
    <svg viewBox="40 95 1370 1265" className={className} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <path d={paths.base} fill="#3a3a40" />
      {levels.map((muscles, i) => muscles.length > 0 && <path key={MAP_COLOURS[i]} d={join(muscles)} fill={MAP_COLOURS[i]} />)}
    </svg>
  );
}

/** The map for one move or session: main muscles bright, helpers dim. */
export function WorkedMap({ worked, className, decorative }: { worked: Worked; className?: string; decorative?: boolean }) {
  const main = `Main: ${listing(worked.main.map(muscleName))}.`;
  const helps = worked.helps.length ? ` Helps: ${listing(worked.helps.map(muscleName))}.` : '';
  return <BodyMap levels={[worked.helps, [], worked.main]} label={decorative ? undefined : capitalise(`body map. ${main}${helps}`)} className={className} />;
}
