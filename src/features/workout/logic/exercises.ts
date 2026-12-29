import type { Area, Measure, WeightUnit } from '../types';
import { roundToStep, toGrams } from './units';

export type Place = 'gym' | 'home' | 'anywhere';
export type Exercise = {
  key: string;
  name: string;
  area: Area;
  measure: Measure;
  /** What it needs: machines and bars, dumbbells, or nothing at all. */
  needs: Place;
  /** A careful first load for someone who trained a little. Always a guess, always changeable. */
  startKg?: number;
  stepKg?: number;
};

const list = (area: Area, ...items: Omit<Exercise, 'area'>[]) =>
  items.map((item) => ({ ...item, area }));
const bar = (key: string, name: string, startKg: number, stepKg = 2.5) => ({
  key,
  name,
  measure: 'load_reps' as const,
  needs: 'gym' as const,
  startKg,
  stepKg,
});
const dumbbell = (key: string, name: string, startKg: number, stepKg = 2) => ({
  ...bar(key, name, startKg, stepKg),
  needs: 'home' as const,
});
const free = (key: string, name: string, measure: Measure = 'reps') => ({
  key,
  name,
  measure,
  needs: 'anywhere' as const,
});

/**
 * The exercises people can pick from. Keys are stored with every workout: never rename or reuse
 * one. The name is stored too, so an older record still reads the same after a change here.
 */
export const exercises: readonly Exercise[] = [
  ...list(
    'chest',
    bar('bench_press', 'Bench press', 40),
    bar('machine_chest_press', 'Machine chest press', 30, 5),
    dumbbell('dumbbell_press', 'Dumbbell press', 12),
    free('push_up', 'Push-up'),
  ),
  ...list(
    'back',
    bar('seated_row', 'Seated row', 35),
    bar('lat_pulldown', 'Lat pulldown', 35),
    dumbbell('dumbbell_row', 'Dumbbell row', 14),
    free('floor_back_raise', 'Back raise on the floor'),
  ),
  ...list(
    'legs',
    bar('squat', 'Squat', 50),
    bar('leg_press', 'Leg press', 80, 5),
    bar('romanian_deadlift', 'Romanian deadlift', 40),
    bar('leg_curl', 'Leg curl', 25),
    dumbbell('goblet_squat', 'Goblet squat', 14),
    dumbbell('dumbbell_lunge', 'Dumbbell lunge', 8),
    free('bodyweight_squat', 'Bodyweight squat'),
    free('lunge', 'Lunge'),
    free('glute_bridge', 'Glute bridge'),
  ),
  ...list(
    'shoulders',
    bar('shoulder_press', 'Shoulder press', 20),
    dumbbell('dumbbell_shoulder_press', 'Dumbbell shoulder press', 10),
    dumbbell('side_raise', 'Side raise', 6, 1),
    free('pike_push_up', 'Pike push-up'),
  ),
  ...list(
    'arms',
    dumbbell('biceps_curl', 'Biceps curl', 8, 1),
    bar('triceps_pushdown', 'Triceps pushdown', 20),
    free('chair_dip', 'Chair dip'),
  ),
  ...list('core', free('plank', 'Plank', 'seconds'), free('crunch', 'Crunch')),
  ...list(
    'cardio',
    { key: 'exercise_bike', name: 'Exercise bike', measure: 'minutes', needs: 'gym' },
    free('brisk_walk', 'Brisk walk', 'minutes'),
    free('easy_run', 'Easy run', 'minutes'),
    free('walk_steps', 'Walk', 'steps'),
  ),
];
const byKey = new Map(exercises.map((exercise) => [exercise.key, exercise]));
export const findExercise = (key: string) => byKey.get(key);

export const areaNames: Record<Area, string> = {
  chest: 'Chest',
  back: 'Back',
  legs: 'Legs',
  shoulders: 'Shoulders',
  arms: 'Arms',
  core: 'Core',
  cardio: 'Cardio',
  other: 'My own',
};

export const OWN_PREFIX = 'own_';
export const isOwn = ({ key }: Pick<Exercise, 'key'>) => key.startsWith(OWN_PREFIX);
/** A person's own exercise. It lives only in their plan and history. */
export function ownExercise(name: string, id: string, measure: Measure = 'load_reps'): Exercise {
  return {
    key: `${OWN_PREFIX}${id.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    name: name.trim(),
    area: 'other',
    measure,
    needs: 'anywhere',
  };
}

/** The smallest useful change of load, in the person's own unit. */
export function loadStep(key: string, unit: WeightUnit): number {
  const step = byKey.get(key)?.stepKg ?? 2.5;
  return unit === 'kg' ? step : step < 2 ? 2.5 : 5;
}

const share = { new: 0.5, some: 1, regular: 1.25 } as const;
export function startLoad(
  key: string,
  experience: keyof typeof share | null,
  unit: WeightUnit,
): number | null {
  const start = byKey.get(key)?.startKg;
  if (!start) return null;
  return roundToStep(toGrams(start * share[experience ?? 'some'], 'kg'), loadStep(key, unit), unit);
}

/** Is there already an exercise with this name? Then nobody needs to write it again. */
export const hasExercise = (name: string, own: readonly Exercise[] = []) =>
  [...own, ...exercises].some((exercise) => plain(exercise.name) === plain(name));

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
type Named = { key: string; name: string; measure: Measure };
/** The person's own exercises from any plan or workout, each once. */
export function collectOwn(used: readonly Named[]): Exercise[] {
  const own = new Map<string, Exercise>();
  for (const { key, name, measure } of used)
    if (key.startsWith(OWN_PREFIX) && !own.has(key))
      own.set(key, { key, name, measure, area: 'other', needs: 'anywhere' });
  return [...own.values()];
}

/** Every word typed must be in the name or its area: "press chest" finds "Bench press". */
export function searchExercises(
  text: string,
  area?: Area,
  own: readonly Exercise[] = [],
): Exercise[] {
  const words = plain(text).split(' ').filter(Boolean);
  return [...own, ...exercises].filter((exercise) => {
    if (area && exercise.area !== area) return false;
    const target = plain(`${exercise.name} ${areaNames[exercise.area]}`);
    return words.every((word) => target.includes(word));
  });
}
