import type { MainGoal } from '@/features/onboarding/types';
import type { Experience, Goal, WeightUnit } from '../types';
import type { DaylightIconName } from '@/design-system/daylight';
import type { ExerciseDraft, PlanDraft, SessionDraft } from './draft';
import { newKey } from './draft';
import { findExercise, startLoad, type Exercise, type Place } from './exercises';
import { FIRST_AMOUNTS, isOneGo } from './units';

export type Answers = { goal: Goal; days: 2 | 3 | 4 | 5; place: Place; experience: Experience };

type Question<K extends keyof Answers> = {
  key: K;
  title: string;
  options: readonly {
    value: Answers[K];
    label: string;
    line: string;
    /** The picture on the card. The days show their week instead. */
    icon?: DaylightIconName;
    tone?: 'accent' | 'dusk' | 'success' | 'quiet';
  }[];
};
/** One question on each screen. Nothing here is about health, age or weight. */
export const questions: readonly [
  Question<'goal'>,
  Question<'days'>,
  Question<'place'>,
  Question<'experience'>,
] = [
  {
    key: 'goal',
    title: 'What do you want most?',
    options: [
      {
        value: 'build_muscle',
        label: 'Build muscle',
        line: 'Grow bigger',
        icon: 'dumbbell',
        tone: 'dusk',
      },
      { value: 'get_stronger', label: 'Get stronger', line: 'Lift heavier', icon: 'up' },
      {
        value: 'lose_weight',
        label: 'Lose weight',
        line: 'Weights and a little cardio',
        icon: 'down',
        tone: 'quiet',
      },
      {
        value: 'stay_healthy',
        label: 'Stay healthy',
        line: 'Short and easy',
        icon: 'heart',
        tone: 'success',
      },
    ],
  },
  {
    key: 'days',
    title: 'How many days a week?',
    options: [
      { value: 2, label: '2 days', line: 'A good start' },
      { value: 3, label: '3 days', line: 'Works for most people' },
      { value: 4, label: '4 days', line: 'If you train often' },
      { value: 5, label: '5 days', line: 'If you are used to it' },
    ],
  },
  {
    key: 'place',
    title: 'Where do you train?',
    options: [
      {
        value: 'gym',
        label: 'In a gym',
        line: 'Machines and bars',
        icon: 'dumbbell',
        tone: 'dusk',
      },
      { value: 'home', label: 'At home', line: 'With dumbbells', icon: 'home' },
      {
        value: 'anywhere',
        label: 'Anywhere',
        line: 'No equipment',
        icon: 'leaf',
        tone: 'success',
      },
    ],
  },
  {
    key: 'experience',
    title: 'Have you trained before?',
    options: [
      {
        value: 'new',
        label: 'No, I am new',
        line: 'We start very light',
        icon: 'leaf',
        tone: 'success',
      },
      { value: 'some', label: 'A little', line: 'Or some time ago. We start light', icon: 'up' },
      {
        value: 'regular',
        label: 'Yes, every week',
        line: 'We start near your level',
        icon: 'bars',
        tone: 'dusk',
      },
    ],
  },
];

type Code = 'upper' | 'legs' | 'full' | 'push' | 'pull';
export const sessionNames: Record<Code, string> = {
  upper: 'Upper body',
  legs: 'Legs',
  full: 'Full body',
  push: 'Push',
  pull: 'Pull',
};
const sessions: Record<Place, Partial<Record<Code, readonly string[]>>> = {
  gym: {
    upper: ['bench_press', 'seated_row', 'shoulder_press', 'biceps_curl'],
    legs: ['squat', 'romanian_deadlift', 'leg_curl', 'plank'],
    full: ['leg_press', 'machine_chest_press', 'lat_pulldown', 'crunch'],
    push: ['bench_press', 'shoulder_press', 'side_raise', 'triceps_pushdown'],
    pull: ['seated_row', 'lat_pulldown', 'biceps_curl', 'floor_back_raise'],
  },
  home: {
    upper: ['dumbbell_press', 'dumbbell_row', 'dumbbell_shoulder_press', 'biceps_curl'],
    legs: ['goblet_squat', 'dumbbell_lunge', 'glute_bridge', 'plank'],
    full: ['goblet_squat', 'push_up', 'dumbbell_row', 'crunch'],
    push: ['dumbbell_press', 'dumbbell_shoulder_press', 'side_raise', 'chair_dip'],
    pull: ['dumbbell_row', 'biceps_curl', 'floor_back_raise'],
  },
  anywhere: {
    upper: ['push_up', 'floor_back_raise', 'pike_push_up', 'chair_dip'],
    legs: ['bodyweight_squat', 'lunge', 'glute_bridge', 'plank'],
    full: ['bodyweight_squat', 'push_up', 'floor_back_raise', 'crunch'],
  },
};
export const trainingDays: Record<Answers['days'], readonly number[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
};
const HEAVY = new Set(['squat', 'romanian_deadlift', 'leg_press']);

export function exerciseDraft(
  exercise: Exercise,
  options: {
    sets?: number;
    target?: number;
    experience?: Experience | null;
    unit: WeightUnit;
    body?: number;
  },
): ExerciseDraft {
  const { key, measure } = exercise;
  return {
    key,
    name: exercise.name,
    area: exercise.area,
    measure,
    sets: options.sets ?? (isOneGo(measure) ? 1 : 3),
    target: options.target ?? FIRST_AMOUNTS[measure],
    loadGrams: startLoad(key, options.experience ?? null, options.unit, options.body),
    isGuess: true,
  };
}

function session(code: Code, keys: readonly string[], build: (key: string) => ExerciseDraft) {
  return {
    key: newKey(),
    name: sessionNames[code],
    exercises: keys.map(build),
  } satisfies SessionDraft;
}

/** The goal from onboarding, as the first training question knows it. */
export const goalFrom = (goal: MainGoal | null | undefined): Answers['goal'] | undefined =>
  goal === 'lose_weight' || goal === 'build_muscle'
    ? goal
    : goal === 'stay_fit'
      ? 'stay_healthy'
      : undefined;

/** The coach's plan from four answers. Fixed rules, so the same answers give the same plan. */
export function makePlan(answers: Answers, unit: WeightUnit, body = 1): PlanDraft {
  const { goal, days, place, experience } = answers;
  const target = goal === 'get_stronger' ? 8 : 12;
  const sets = goal === 'stay_healthy' ? 2 : 3;
  const available = sessions[place];
  const codes: Code[] =
    days === 4
      ? ['upper', 'legs']
      : days === 5 && available.push && available.pull
        ? ['push', 'pull', 'legs']
        : ['upper', 'legs', 'full'];
  const build = (key: string) => {
    const { measure } = findExercise(key)!;
    return exerciseDraft(findExercise(key)!, {
      sets,
      target: measure === 'seconds' ? 30 : HEAVY.has(key) ? Math.min(target, 10) : target,
      experience,
      unit,
      body,
    });
  };
  const cardio =
    goal === 'lose_weight'
      ? [exerciseDraft(findExercise(place === 'gym' ? 'exercise_bike' : 'brisk_walk')!, { unit })]
      : [];
  return {
    mode: 'new',
    source: 'coach',
    goal,
    experience,
    unit,
    weekdays: [...trainingDays[days]],
    sessions: codes.map((code) => {
      const made = session(code, available[code]!, build);
      return { ...made, exercises: [...made.exercises, ...cardio] };
    }),
  };
}

export type CommonPlan = 'push_pull_legs' | 'upper_lower' | 'full_body' | 'empty';
export const commonPlans: readonly { code: CommonPlan; title: string; line: string }[] = [
  { code: 'push_pull_legs', title: 'Push, Pull, Legs', line: '3 days a week' },
  { code: 'upper_lower', title: 'Upper body and Legs', line: '4 days a week' },
  { code: 'full_body', title: 'Full body', line: '3 days a week' },
  { code: 'empty', title: 'Start empty', line: 'Add your own workouts' },
];

const shortNames = {
  push: { name: 'Push', look: 'dusk' },
  pull: { name: 'Pull', look: 'accent' },
  legs: { name: 'Legs', look: 'success' },
  upper: { name: 'Upper', look: 'dusk' },
  full: { name: 'Full', look: 'accent' },
} as const;
const commonCodes: Record<CommonPlan, readonly Code[]> = {
  push_pull_legs: ['push', 'pull', 'legs'],
  upper_lower: ['upper', 'legs'],
  full_body: ['full'],
  empty: [],
};
const commonDays = (code: CommonPlan) => trainingDays[code === 'upper_lower' ? 4 : 3];
/** The first week of a common plan, as it stands on its card. */
export const commonWeek = (code: CommonPlan) => {
  const codes = commonCodes[code];
  return codes.length
    ? commonDays(code).map((weekday, index) => ({
        weekday,
        ...shortNames[codes[index % codes.length]!],
      }))
    : [];
};

/** For someone who already trains: a common plan to change, or an empty one. */
export function ownPlan(code: CommonPlan, unit: WeightUnit): PlanDraft {
  const build = (key: string) => exerciseDraft(findExercise(key)!, { unit });
  return {
    mode: 'new',
    source: 'own',
    goal: null,
    experience: null,
    unit,
    weekdays: [...commonDays(code)],
    sessions: commonCodes[code].length
      ? commonCodes[code].map((item) => session(item, sessions.gym[item]!, build))
      : [{ key: newKey(), name: 'Workout A', exercises: [] }],
  };
}
