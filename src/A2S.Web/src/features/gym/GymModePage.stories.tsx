import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { withApiMocks, withAppProviders, phoneParameters } from '@/mocks/storyProviders';
import { workoutsApi } from '@/api/workouts';
import { CompletionSummary } from '@/features/workout/CompletionSummary';
import type { CompleteDayResult, WorkoutDto } from '@/features/workout/workoutSessionTypes';
import { GymChecklist } from './GymChecklist';
import { GymHevyStatus } from './GymSections';
import { GymPreview } from './GymPreview';
import { stairCardioItem } from '@/mocks/fixtures/cycle';
import { freshGymSession, midGymSession, mobilityA, planV3GymSession, trackFinisherGymSession } from './gymFixtures';
import {
  allDrillsDone,
  editSet,
  tickDrill,
  toggleExtraSet,
  toggleFixedFinisher,
  toggleSet,
  toggleSide,
  updateFinisher,
  type GymSessionState,
} from './gymSession';
import { keepReplacement, replaceLift, setLiftNote, undoReplace } from './gymSwap';
import { SetTrainingMaxDialog } from './SetTrainingMaxDialog';

const lastTime = new Map([
  ['ex-bench', [5, 5, 5, 5, 8].map((reps, i) => ({ weight: 72.5, reps, wasAmrap: i === 4 }))],
  ['ex-row', [10, 10, 9].map((reps) => ({ weight: 40, reps, wasAmrap: false }))],
]);

/** The checklist with working taps (state kept in the story), so each state can be poked at. */
function Checklist({
  initial,
  online = true,
  initialReplace = null,
  rest = { remaining: 0, total: 0 },
  initialPrompt = null,
  initialConfirmEarly = false,
}: {
  initial: GymSessionState;
  online?: boolean;
  initialReplace?: number | null;
  rest?: { remaining: number; total: number };
  initialPrompt?: { lift: number; set: number } | null;
  initialConfirmEarly?: boolean;
}) {
  const [state, setState] = useState(initial);
  return (
    <div className="min-h-dvh bg-background">
      <GymChecklist
        state={state}
        rest={{ ...rest, running: rest.remaining > 0, onAdjust: () => {}, onSkip: () => {} }}
        online={online}
        finishing={false}
        onTickDrill={(i) => setState((s) => tickDrill(s, i))}
        onAllDrillsDone={() => setState(allDrillsDone)}
        onToggleSet={(l, s, reps) => setState((st) => toggleSet(st, l, s, reps))}
        onEditSet={(l, s, c) => setState((st) => editSet(st, l, s, c))}
        onFinisherChange={(c) => setState((s) => updateFinisher(s, c))}
        onFinish={() => {}}
        onToggleExtraSet={(l, c) => setState((st) => toggleExtraSet(st, l, c))}
        onToggleFixedFinisher={() => setState(toggleFixedFinisher)}
        onToggleLeft={(l, s) => setState((st) => toggleSide(st, l, s, 'Left'))}
        onSetTrainingMax={() => {}}
        lastTime={lastTime}
        onReplace={(l, t) => setState((st) => replaceLift(st, l, t))}
        onUndoReplace={(l) => setState((st) => undoReplace(st, l))}
        onKeepReplacement={(l) => setState((st) => keepReplacement(st, l, true))}
        onNote={(l, note) => setState((st) => setLiftNote(st, l, note))}
        initialReplace={initialReplace}
        initialPrompt={initialPrompt}
        initialConfirmEarly={initialConfirmEarly}
      />
    </div>
  );
}

function allLiftsDone(): GymSessionState {
  let state = allDrillsDone(freshGymSession());
  state.lifts.forEach((lift, li) => lift.sets.forEach((_, si) => (state = toggleSet(state, li, si, lift.sets[si].isAmrap ? 9 : undefined))));
  return state;
}

const meta = {
  title: 'Features/Gym/GymModePage',
  component: Checklist,
  parameters: phoneParameters,
  decorators: [withAppProviders('/gym/1')],
  args: { initial: freshGymSession() },
} satisfies Meta<typeof Checklist>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The start: the warm-up is open, the lifts and the finisher are one line each. */
export const Start: Story = {};

/** Warm-up done, two bench sets ticked: only the bench is open, with last time beside today. */
export const MidSession: Story = { args: { initial: midGymSession() } };

/** Tapping the AMRAP set asks how many reps were done. */
export const AmrapPrompt: Story = { args: { initial: midGymSession(), initialPrompt: { lift: 0, set: 4 } } };

/** The rest timer runs at the bottom after a confirmed set (1:35 of 3:00 left). */
export const RestTimer: Story = { args: { initial: midGymSession(), rest: { remaining: 95, total: 180 } } };

/** Every lift done; the stair finisher logged with level, floors and effort, so Finish is ready. */
export const Finisher: Story = {
  args: { initial: updateFinisher(allLiftsDone(), { minutes: 10, level: 8, floors: 42, effort: 'Solid' }) },
};

/** The finisher is the stair track: today's prescription, how far to the next step, and a pain flag. */
export const TrackFinisher: Story = { args: { initial: trackFinisherGymSession() } };

/** ⋯ → Replace exercise: the same muscles first. */
export const Replace: Story = {
  args: { initial: allDrillsDone(freshGymSession()), initialReplace: 0 },
  decorators: [
    withApiMocks(() => {
      workoutsApi.getExerciseLibrary = async () => ({ templates: [
        { name: 'Bench Press (Barbell)', equipment: 1, description: '', muscleGroup: 'chest' },
        { name: 'Bench Press (Dumbbell)', equipment: 2, description: '', muscleGroup: 'chest' },
        { name: 'Incline Bench Press (Barbell)', equipment: 1, description: '', muscleGroup: 'chest' },
        { name: 'Chest Press (Machine)', equipment: 4, description: '', muscleGroup: 'chest' },
        { name: 'Push Up', equipment: 5, description: '', muscleGroup: 'chest' },
      ] });
    }),
  ],
};

/** Replaced for today: undo it, or keep it for good. The first set asks for a weight. */
export const Replaced: Story = {
  args: { initial: replaceLift(allDrillsDone(freshGymSession()), 0, { name: 'Bench Press (Dumbbell)', equipment: 2 }) },
};

/** No signal at the gym: sets keep saving on the phone and Finish waits for the connection. */
export const Offline: Story = { args: { initial: midGymSession(), online: false } };

/** Finish early asks first and lists the lifts that will be left out. */
export const FinishEarly: Story = { args: { initial: midGymSession(), initialConfirmEarly: true } };

const workout = { id: 'w-1', name: 'Cut to 85', currentWeek: 3, totalWeeks: 21, daysPerWeek: 4, exercises: [] } as unknown as WorkoutDto;
const result = {
  workoutId: 'w-1',
  day: 1,
  weekNumber: 3,
  blockNumber: 1,
  exercisesCompleted: 2,
  progressionChanges: [
    { exerciseId: 'ex-bench', exerciseName: 'Bench Press (Barbell)', change: 'TM increased by 1% (+4 reps)' },
    { exerciseId: 'ex-row', exerciseName: 'Seal Row (Barbell)', change: 'Maintained' },
  ],
  newCurrentWeek: 3,
  newCurrentDay: 2,
  weekProgressed: false,
  programComplete: false,
  isDeloadWeek: false,
  exercisesPendingWeightConfirmation: [],
  nextSessionExercises: [
    { exerciseId: 'ex-bench', exerciseName: 'Bench Press (Barbell)', setCount: 5, targetReps: 5, weight: 77.5, weightUnit: 'Kilograms', hasAmrap: true },
    { exerciseId: 'ex-row', exerciseName: 'Seal Row (Barbell)', setCount: 3, targetReps: 10, weight: 40, weightUnit: 'Kilograms', hasAmrap: false },
  ],
} as unknown as CompleteDayResult;

const summary = {
  result,
  workout,
  sessionName: 'Upper A',
  lifted: [{ exerciseId: 'ex-bench', weight: 75 }, { exerciseId: 'ex-row', weight: 40 }],
  onContinue: () => {},
  stats: { minutes: 58, setsDone: 8, best: { headline: 'Bench Press goes up.', detail: '9 reps, 4 over target.' } },
};

/** After Finish: what changed, next time's weights, and the mobility routine that goes with the session. */
export const Finished: StoryObj = {
  render: () => <CompletionSummary {...summary} pairedRoutine={{ id: 'mob-b', name: 'Mobility B', targetMinutes: 4, drills: mobilityA.drills }} />,
};

/** After Finish with Hevy unreachable: progression changes as usual, plus "Not in Hevy yet" and Retry. */
export const FinishedNotInHevy: StoryObj = {
  render: () => (
    <CompletionSummary
      {...summary}
      hevyNotice={<GymHevyStatus status="Pending" onRetry={() => {}} />}
    />
  ),
};

/** Finished with no signal: saved on the phone, to finish and post when back online. */
export const FinishedOffline: StoryObj = {
  render: () => (
    <div className="min-h-dvh bg-background">
      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-semibold text-foreground">Session saved</h1>
        <GymHevyStatus status={null} queued />
      </main>
    </div>
  ),
};

/** Preview of an upcoming lift (`/gym/1?preview=1&date=…`): every planned set, the AMRAP target, the finisher; nothing to tick. */
export const Preview: StoryObj = {
  render: () => (
    <div className="min-h-dvh bg-background">
      <GymPreview state={trackFinisherGymSession()} dayLabel="Tomorrow · Tue 24 Nov" startHref={null} />
    </div>
  ),
};

/** Preview of a cycle position (`/gym/1?preview=1&week=4`): week 4 Upper A with the stair finisher as a planned item. */
export const PreviewByWeek: StoryObj = {
  render: () => (
    <div className="min-h-dvh bg-background">
      <GymPreview state={freshGymSession(false)} dayLabel="Week 4 · Session 1 of 4" startHref={null} cardio={stairCardioItem} />
    </div>
  ),
};

/** Preview of today's lift: the same sheet with Start. */
export const PreviewToday: StoryObj = {
  render: () => (
    <div className="min-h-dvh bg-background">
      <GymPreview state={freshGymSession()} dayLabel="Today · Mon 23 Nov" startHref="/gym/1" />
    </div>
  ),
};

/** Plan v3 Upper A: bench without a training max (reps and % only), supersets 2a/2b and 3a/3b, unilateral sets left first, an extra set, the treadmill cool-down. */
export const PlanV3Supersets: Story = { args: { initial: planV3GymSession() } };

/** A set logged on the bench before its training max is set: Finish is blocked with a prompt. */
export const PlanV3NeedsTrainingMax: Story = {
  args: { initial: toggleFixedFinisher(toggleExtraSet(toggleSet(toggleSet(planV3GymSession(), 0, 0), 1, 0), 3)) },
};

/** "Set your training max": a recent set (weight × reps) or the TM itself. */
export const SetTrainingMax: StoryObj = {
  render: () => (
    <div className="min-h-dvh bg-background">
      <SetTrainingMaxDialog open workoutId="w-v3" exerciseId="v3-bench" exerciseName="Bench Press (Barbell)" onClose={() => {}} />
    </div>
  ),
};
