import { addDays, todayLocal } from '@/lib/localDate';
import { DoseUnit, MobilityRoutineKind, SideBias, type HomeSessionLogDto, type MobilityDrillDto, type MobilityRoutineDto } from '@/types/mobility';

export const PELVIS_ID = 'home-pelvis';
export const POSTURE_ID = 'home-posture';
export const WHOLE_ID = 'home-whole';

function drill(name: string, sets: number, seconds: number, cues: string, options: { perSide?: boolean; easier?: string; extraLeft?: boolean } = {}): MobilityDrillDto {
  const dose = { unit: DoseUnit.Seconds, amount: seconds };
  const level = (levelName: string, description: string | null) => ({ name: levelName, description, sets, dose, range: { min: 20, max: 60, step: 10 }, cues });
  return {
    name,
    sets,
    dose,
    cues,
    extraSetSide: options.extraLeft ? SideBias.Left : SideBias.None,
    standingAlternative: null,
    perSide: options.perSide ?? false,
    levels: options.easier ? [level('Easier', options.easier), level('Standard', null), level('Harder', 'A little further')] : [],
    currentLevel: options.easier ? 1 : 0,
  };
}

const hipFlexor = (sets: number) => drill('Half-kneeling hip flexor', sets, 60, 'Tuck your tail under, squeeze the back glute, then ease forward.', { perSide: true, easier: 'Cushion under the knee, smaller shift forward' });
const bridge = (sets: number) => drill('Bridge hold', sets, 30, 'Tuck the pelvis first, then lift. Glutes work, not the lower back.', { easier: 'Smaller lift' });
const chinNods = (sets: number) => drill('Chin nods', sets, 60, 'On your back. Nod as if making a small double chin. Hold 5 seconds, relax, ten times.', { easier: 'Folded towel under the head' });
const doorway = (sets: number) => drill('Doorway chest stretch', sets, 60, 'Step through gently. Shoulder stays down and back.', { perSide: true, easier: 'Smaller step' });
const puppy = (sets: number) => drill('Puppy pose', sets, 60, 'Hips over knees. Melt the chest down, ribs in.', { easier: 'Forearms on the floor' });

/** The three sessions as `HomeSessionCatalog` makes them. */
export const homeSessionsFixture: MobilityRoutineDto[] = [
  {
    id: PELVIS_ID,
    name: 'Pelvis and hips',
    targetMinutes: 17,
    kind: MobilityRoutineKind.Corrective,
    homeSession: 'pelvis',
    drills: [
      drill('90/90 breathing', 1, 60, 'On your back, calves on a sofa. Long breath out until the ribs drop. Lower back heavy.'),
      hipFlexor(2),
      bridge(3),
      drill('Dead bug', 2, 40, 'Lower back stays down. Breathe out as the arm and leg reach, then swap sides.', { easier: 'Move only the legs, heels tapping' }),
      drill('Reverse crunch', 1, 40, 'On your back, knees bent. Curl the pelvis up off the floor, lower slowly. About ten reps.', { easier: 'Smaller curl, feet touch down between reps' }),
      drill('Long-lever plank', 2, 30, 'Elbows a little ahead of the shoulders. Tuck the pelvis, squeeze the glutes.', { easier: 'Elbows under the shoulders' }),
      drill('Side plank', 2, 20, 'One straight line, hips forward. The left side gets one more set.', { perSide: true, extraLeft: true, easier: 'Knees bent and down' }),
      drill('Seated figure-4', 1, 60, 'Sit on a chair, ankle on the other knee. Hinge forward with a long back.', { perSide: true, easier: 'Stay upright' }),
    ],
  },
  {
    id: POSTURE_ID,
    name: 'Head, neck and upper back',
    targetMinutes: 12,
    kind: MobilityRoutineKind.Corrective,
    homeSession: 'posture',
    drills: [
      drill('Cat-cow', 1, 60, 'Slowly round, then lift the chest, one breath each way.'),
      chinNods(2),
      drill('Wall slides', 2, 45, 'Back to the wall, ribs down, chin in. Slide the arms up without arching.', { easier: 'Stop where the hands leave the wall' }),
      doorway(2),
      puppy(2),
    ],
  },
  {
    id: WHOLE_ID,
    name: 'Whole body',
    targetMinutes: 18,
    kind: MobilityRoutineKind.Stretch,
    homeSession: 'whole',
    drills: [
      chinNods(2),
      hipFlexor(1),
      bridge(1),
      doorway(1),
      puppy(1),
      drill('One-leg hamstring fold', 2, 60, 'Hinge from the hips with a long back. A soft knee is fine.', { perSide: true, easier: 'Sit on a cushion, knee bent' }),
      drill('Standing calf stretch', 2, 60, 'Hands on a wall, back leg long. The heel stays down.', { perSide: true, easier: 'Shorter step back' }),
    ],
  },
];

/** Two or three sessions a week for eight weeks, none of them today. */
export function homeHistoryFixture(today: string = todayLocal()): HomeSessionLogDto[] {
  const pelvis = { routineId: PELVIS_ID, routineName: 'Pelvis and hips', minutes: 14, work: [
    { drill: 'Half-kneeling hip flexor', area: 'Hip flexors', seconds: 120, sets: 4 },
    { drill: 'Bridge hold', area: 'Pelvis', seconds: 90, sets: 3 },
    { drill: 'Side plank', area: 'Pelvis', seconds: 60, sets: 5 },
    { drill: 'Seated figure-4', area: 'Glutes', seconds: 60, sets: 2 },
  ] };
  const posture = { routineId: POSTURE_ID, routineName: 'Head, neck and upper back', minutes: 12, work: [
    { drill: 'Chin nods', area: 'Head and neck', seconds: 90, sets: 3 },
    { drill: 'Doorway chest stretch', area: 'Chest', seconds: 120, sets: 4 },
    { drill: 'Puppy pose', area: 'Upper back', seconds: 120, sets: 2 },
  ] };
  const daysAgo = [52, 45, 43, 38, 31, 29, 27, 24, 17, 15, 13, 10, 6, 3, 1];
  return daysAgo.map((n, i) => ({ id: `log-${n}`, date: addDays(today, -n), ...(i % 2 ? posture : pelvis) }));
}
