/**
 * What the app knows about each drill of the built-in home sessions, by the drill's name in `HomeSessionCatalog`:
 * its picture, a short YouTube demo, the muscles it works and the area it counts towards. A drill the person added has none of these.
 * Pictures: RepDB free edition (`@repdb/exercises`), which asks for the credit in `PictureCredit`.
 */

import bridge from '@repdb/exercises/images/flat/glute-bridge-hold-main.webp';
import calf from '@repdb/exercises/images/flat/standing-calf-stretch-main.webp';
import catCow from '@repdb/exercises/images/flat/cat-cow-main.webp';
import bugPeak from '@repdb/exercises/images/flat/dead-bug-peak.webp';
import bugStart from '@repdb/exercises/images/flat/dead-bug-start.webp';
import figureFour from '@repdb/exercises/images/flat/bench-figure-4-glute-stretch-main.webp';
import fold from '@repdb/exercises/images/flat/head-to-knee-pose-main.webp';
import hipFlexor from '@repdb/exercises/images/flat/kneeling-hip-flexor-stretch-main.webp';
import longPlank from '@repdb/exercises/images/flat/plank-main.webp';
import plank from '@repdb/exercises/images/flat/side-plank-main.webp';
import puppy from '@repdb/exercises/images/flat/puppy-pose-main.webp';
import crunchPeak from '@repdb/exercises/images/flat/reverse-crunches-peak.webp';
import crunchStart from '@repdb/exercises/images/flat/reverse-crunches-start.webp';
import type { FigureName } from './figures';
import type { Worked } from './muscles';

/** Areas counted in minutes of stretch a side. */
export const STRETCH_AREAS = ['Hip flexors', 'Chest', 'Upper back', 'Glutes', 'Hamstrings', 'Calves'] as const;
/** Areas counted in sets: strength and control work. */
export const POSTURE_AREAS = ['Pelvis', 'Head and neck'] as const;
export type Area = (typeof STRETCH_AREAS)[number] | (typeof POSTURE_AREAS)[number];

export interface DrillInfo extends Worked {
  /** One picture, or the two ends of a movement. */
  pictures?: string[];
  figure?: FigureName;
  /** YouTube id of a short demo whose owner allows embedding. */
  video: string;
  area: Area | null;
}

const DRILLS: Record<string, DrillInfo> = {
  '90/90 breathing': { video: 'ey3xqjlWPlI', figure: 'rest', main: ['abdominals'], helps: [], area: null },
  'Half-kneeling hip flexor': { video: 'F55tzqJggAY', pictures: [hipFlexor], main: ['quadriceps'], helps: [], area: 'Hip flexors' },
  'Bridge hold': { video: 'S2ExzZhXCBE', pictures: [bridge], main: ['glutes'], helps: ['hamstrings'], area: 'Pelvis' },
  'Dead bug': { video: 'xtTIb6dC-vI', pictures: [bugStart, bugPeak], main: ['abdominals'], helps: [], area: 'Pelvis' },
  'Reverse crunch': { video: 'YJaYjrwy-ck', pictures: [crunchStart, crunchPeak], main: ['abdominals'], helps: [], area: 'Pelvis' },
  'Long-lever plank': { video: 'X4V0zLaiAhQ', pictures: [longPlank], main: ['abdominals'], helps: ['glutes', 'shoulders'], area: 'Pelvis' },
  'Side plank': { video: 'bZoR_VhMaUs', pictures: [plank], main: ['abdominals'], helps: ['abductors'], area: 'Pelvis' },
  'Seated figure-4': { video: 'MNwLaQ-jgHs', pictures: [figureFour], main: ['glutes'], helps: ['abductors'], area: 'Glutes' },
  'Cat-cow': { video: 'fm_dQExJ5i8', pictures: [catCow], main: ['lower_back'], helps: ['abdominals'], area: null },
  'Chin nods': { video: 'RQbDQgfKhBE', figure: 'tuck', main: ['neck'], helps: [], area: 'Head and neck' },
  'Wall slides': { video: 'KNrydlUEFl4', figure: 'slide', main: ['upper_back'], helps: ['shoulders', 'traps'], area: 'Head and neck' },
  'Doorway chest stretch': { video: 'Qa4LPRjj0Yw', figure: 'door', main: ['chest'], helps: ['shoulders'], area: 'Chest' },
  'Puppy pose': { video: 'ACLr7ylh8qQ', pictures: [puppy], main: ['lats'], helps: ['upper_back'], area: 'Upper back' },
  'One-leg hamstring fold': { video: 'WFa3ksyTuNk', pictures: [fold], main: ['hamstrings'], helps: ['calves'], area: 'Hamstrings' },
  'Standing calf stretch': { video: 'a_R_wUS4qac', pictures: [calf], main: ['calves'], helps: [], area: 'Calves' },
};

export const drillInfo = (name: string): DrillInfo | null => DRILLS[name] ?? null;
