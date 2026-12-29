import type {
  DaySession,
  DaySetup,
  Experience,
  Measure,
  SetupExercise,
  SetupValues,
  WeightUnit,
  WorkoutOverview,
  WorkoutPlan,
} from '../types';
import { minutesOf, timeOf } from './clock';
import { nextStep } from './coach';
import { addDays, capital, dayName, daysBetween } from './dates';
import { MOST_TODAY, putExercises, valuesOf, withSetup } from './daySetup';
import { MAX_SETS } from './draft';
import { ownExercise, type Exercise } from './exercises';
import { understand, type DayPart, type Numbers, type SaidExercise } from './say';
import { paceOf, withPace } from './pace';
import { isFromPlan, type Schedule } from './schedule';
import {
  MOST_EXERCISES,
  MOST_SETS,
  addExercise,
  asPlanned,
  hasExerciseKey,
  type Training,
} from './training';
import { AMOUNT_LIMITS, toGrams } from './units';

/**
 * What was said to the coach until now, before anything is added. In memory only: closing the sheet
 * forgets it. Saying more adds to it.
 */
export type TalkRow = {
  id: string;
  said: SaidExercise;
  /** The answer to "which one?", or what was sure from the start. */
  exercise?: Exercise;
  /** Changed by hand. Counts more than what was heard. */
  numbers?: { sets: number; amount: number; loadGrams: number | null };
};
export type Talk = {
  heard: string;
  /** The day it is about, when one was said. */
  day?: string;
  time?: string;
  /** "At 6" on another day: the two times it can be. */
  times?: string[];
  part?: DayPart;
  sessionId?: string;
  same?: boolean;
  rows: TalkRow[];
  cannot?: 'otherDay' | 'shorter';
};
export const silence: Talk = { heard: '', rows: [] };

export type TalkFacts = {
  overview: Pick<WorkoutOverview, 'recent_workouts' | 'next_targets'>;
  plan: WorkoutPlan | null;
  schedule?: Schedule;
  /** The workout that is going on. Then exercises go straight into it. */
  training: Training | null;
  /** Without a plan there is no day to prepare: adding starts `training`, which is still empty. */
  starts?: boolean;
  unit: WeightUnit;
  experience: Experience | null;
  mine: readonly Exercise[];
  today: string;
  /** Minutes since midnight. */
  now: number;
  newId: () => string;
};

/** As far as the server lets a day be prepared. */
export const DAYS_AHEAD = 7;
/**
 * The day without a word about it: today, and once today's workout is done the next training day.
 * So there is always something to prepare.
 */
export function usualDay(schedule: Schedule | undefined, today: string): string {
  if (!schedule?.workoutsOn(today).some(isFromPlan)) return today;
  const next = schedule.nextTrainingDay(today);
  return next && daysBetween(today, next) <= DAYS_AHEAD ? next : addDays(today, 1);
}
export const dayOf = (talk: Talk, facts: TalkFacts) =>
  talk.day ?? usualDay(facts.schedule, facts.today);
/** Minutes that have passed on the day it is about. Another day has not begun yet. */
export const nowOn = (talk: Talk, facts: TalkFacts) =>
  dayOf(talk, facts) === facts.today ? facts.now : -1;
/** "today", "tomorrow" or "Wednesday". */
export const dayWord = (talk: Talk, facts: TalkFacts) => dayName(dayOf(talk, facts), facts.today);

const setupThen = (talk: Talk, facts: TalkFacts): DaySetup | undefined =>
  facts.schedule?.setupOn(dayOf(talk, facts));
/** "Gym at 6" on a rest day: the workout whose turn it is comes with it. A walk brings nothing. */
const bringsTurn = (talk: Talk, facts: TalkFacts) =>
  talk.rows.length === 0 &&
  Boolean(talk.time || talk.times || talk.part) &&
  valuesOf(setupThen(talk, facts)).exercises.every((item) => item.change !== 'added') &&
  !facts.schedule?.workoutsOn(dayOf(talk, facts)).some(isFromPlan);

/** The day's session as it will be: the one that was just said, or the one that is there. */
export function sessionFor(talk: Talk, facts: TalkFacts): DaySession | undefined {
  const { plan, schedule } = facts;
  const chosen = plan?.sessions.find((session) => session.id === talk.sessionId);
  if (chosen) return withSetup(chosen, setupThen(talk, facts));
  return (
    schedule?.sessionOn(dayOf(talk, facts)) ??
    (bringsTurn(talk, facts) ? schedule?.turn : undefined)
  );
}
const keysHere = (talk: Talk, facts: TalkFacts) =>
  facts.training
    ? facts.training.exercises.map((item) => item.key)
    : (sessionFor(talk, facts)?.exercises ?? []).map((item) => item.exercise_key);

/** Words become rows. Also used while someone is still speaking. */
export function hear(talk: Talk, words: string, facts: TalkFacts): Talk {
  const { plan, mine, now, training, newId } = facts;
  const said = understand(words, {
    sessions: training ? [] : (plan?.sessions ?? []),
    mine,
    here: keysHere(talk, facts),
    now,
    isToday: dayOf(talk, facts) === facts.today,
  });
  const fresh = said.exercises.map((one): TalkRow => ({
    id: newId(),
    said: one,
    // A name without a relative in POS is simply new. One with a relative is a question.
    ...(one.choices.length === 0 && one.name
      ? { exercise: ownExercise(one.name, newId(), measureOf(one)) }
      : one.choices.length === 1 && !one.name && { exercise: one.choices[0] }),
  }));
  // The same exercise said again: the newest numbers count.
  const again = new Set(fresh.flatMap((row) => row.exercise?.key ?? []));
  const rows = [
    ...talk.rows.filter((row) => !row.exercise || !again.has(row.exercise.key)),
    ...fresh.filter(
      (row, index) =>
        !row.exercise ||
        fresh.findLastIndex((other) => other.exercise?.key === row.exercise?.key) === index,
    ),
  ];
  const spoken = !training && (said.time || said.times || said.part);
  const { today, schedule } = facts;
  const day = said.day === 'tomorrow' ? addDays(today, 1) : said.day === 'today' ? today : talk.day;
  // Today's workout is done. Only an exercise can still be added to today, not another workout.
  const isOver =
    day === today &&
    schedule?.workoutsOn(today).some(isFromPlan) &&
    (said.sessionId || talk.rows.length + said.exercises.length === 0);
  return {
    heard: [talk.heard, words.trim()].filter(Boolean).join('. '),
    day: training || isOver ? undefined : day,
    time: spoken ? said.time : talk.time,
    times: spoken ? said.times : talk.times,
    part: spoken ? said.part : talk.part,
    sessionId: said.sessionId ?? talk.sessionId,
    same: training ? undefined : said.same || talk.same,
    rows,
    cannot: training ? undefined : said.cannot,
  };
}

/* ---------- questions ---------- */

/** "This evening": three usual hours. Hours that have passed are not offered. */
const hours: Record<DayPart, number[]> = {
  morning: [6, 7, 8, 9, 10],
  afternoon: [12, 13, 14, 15, 16],
  evening: [17, 18, 19, 20, 21],
};
export type TimeQuestion = { title: string; line?: string; times: string[] };
export function timeQuestion(
  talk: Talk,
  /** Minutes that have passed on that day. */
  now: number,
  usual?: string,
): TimeQuestion | undefined {
  if (talk.times) return { title: 'In the morning or in the evening?', times: talk.times };
  const ahead = (times: string[]) =>
    [...new Set(times)].filter((time) => minutesOf(time) > now).slice(0, 3);
  if (talk.time && minutesOf(talk.time) <= now) {
    const next = Math.ceil((now + 1) / 60);
    const later = [0, 1, 2].map((more) => next + more).filter((hour) => hour < 24);
    return {
      title: 'What time today?',
      line: 'That time has already passed.',
      times: later.map((hour) => timeOf(hour * 60)),
    };
  }
  if (!talk.part) return undefined;
  const { part } = talk;
  const isUsual = usual && hours[part].includes(Number(usual.slice(0, 2)));
  return {
    title: now < 0 ? `What time in the ${part}?` : `What time this ${part}?`,
    times: ahead([...(isUsual ? [usual] : []), ...hours[part].map((hour) => timeOf(hour * 60))]),
  };
}
/** Without an answer the day has no time. That is fine, and never a guess. */
export const answerTime = (talk: Talk, time: string | undefined): Talk => ({
  ...talk,
  time,
  times: undefined,
  part: undefined,
});

/** The person's own name is a new exercise. Nothing at all takes the row away. */
export function answerRow(
  talk: Talk,
  id: string,
  answer: Exercise | 'own' | 'none',
  newId: string,
) {
  const change = (row: TalkRow): TalkRow[] => {
    if (row.id !== id) {
      const isTwice = typeof answer === 'object' && row.exercise?.key === answer.key;
      return isTwice ? [] : [row];
    }
    if (answer === 'none') return [];
    return [
      {
        ...row,
        exercise:
          answer === 'own' ? ownExercise(row.said.name ?? '', newId, measureOf(row.said)) : answer,
      },
    ];
  };
  return { ...talk, rows: talk.rows.flatMap(change) };
}
const measureOf = ({ counted }: Numbers): Measure => counted ?? 'load_reps';

export const isAnswered = (talk: Talk, now: number) =>
  talk.rows.every((row) => row.exercise) && !timeQuestion(talk, now);
export const isTalkEmpty = (talk: Talk) =>
  !talk.time && !talk.times && !talk.sessionId && !talk.same && talk.rows.length === 0;

/* ---------- numbers ---------- */

export type Planned = SetupExercise & {
  /** What happens with it. */
  what: 'new' | 'changed' | 'same';
  /** The weight nobody said. */
  noWeight: boolean;
  /** Said in the other unit, so it is shown as it was said too. */
  saidLoad?: string;
};

/**
 * One row with every number filled in: what was said first, then what the plan or the last time
 * says. A weight nobody knows stays empty.
 */
export function plannedFor(row: TalkRow, talk: Talk, facts: TalkFacts): Planned | undefined {
  const { exercise, said, numbers } = row;
  if (!exercise) return undefined;
  const { overview, today, unit, experience, training } = facts;
  const { key, measure } = exercise;
  const here = training
    ? undefined
    : sessionFor(talk, facts)?.exercises.find((item) => item.exercise_key === key);
  const going = training?.exercises.find((item) => item.key === key);
  const base = here ?? {
    ...asPlanned(exercise, { unit, experience }),
    start_load_grams: null,
  };
  const step = nextStep(base, overview, today, unit);
  const open = going?.sets.find((set) => !set.done) ?? going?.sets.at(-1);
  // "Bench press for 30 seconds" is not how it is counted: the usual number stays.
  const fits = said.counted ? said.counted === measure : measure !== 'minutes';
  const limit = AMOUNT_LIMITS[measure];
  const heardAmount = fits && said.amount && said.amount <= limit ? said.amount : undefined;
  const amounts = fits && !numbers ? said.amounts : undefined;
  const loaded = measure === 'load_reps';
  const saidGrams =
    loaded && said.load ? toGrams(said.load.value, said.load.unit ?? unit) : undefined;
  const known = going ? (open?.loadGrams ?? null) : step.loadGrams;
  const load = !loaded ? null : numbers ? numbers.loadGrams : (saidGrams ?? known);
  const sets = numbers?.sets ?? said.sets ?? going?.sets.length ?? base.set_count;
  const amount = numbers?.amount ?? heardAmount ?? open?.amount ?? step.amount;
  const added = !here || Boolean(here.today?.added);
  const same =
    (here || going) &&
    sets === (going?.sets.length ?? here?.set_count) &&
    amount === (open?.amount ?? step.amount) &&
    load === known &&
    !amounts;
  return {
    exercise_key: key,
    exercise_name: exercise.name,
    measure,
    area: exercise.area,
    change: added ? 'added' : 'changed',
    set_count: Math.min(sets, MAX_SETS),
    target_amount: amount,
    load_grams: load,
    set_amounts: amounts ?? null,
    what: same ? 'same' : here || going ? 'changed' : 'new',
    noWeight: loaded && load === null,
    ...(saidGrams !== undefined &&
      !numbers &&
      said.load?.unit &&
      said.load.unit !== unit && { saidLoad: `${said.load.value} ${said.load.unit}` }),
  };
}

/* ---------- adding ---------- */

const plain = ({ what: _what, noWeight: _no, saidLoad: _said, ...item }: Planned): SetupExercise =>
  item;
const allPlanned = (talk: Talk, facts: TalkFacts) =>
  talk.rows.flatMap((row) => plannedFor(row, talk, facts) ?? []);

/** "Same as last time" has a meaning only when something would go up. */
export function canStaySame(talk: Talk, facts: TalkFacts): boolean {
  const session = talk.same && !facts.training ? sessionFor(talk, facts) : undefined;
  return Boolean(session && paceOf(session, facts.overview, facts.today, facts.unit) === 'more');
}

/** The day with everything that was said. The plan stays as it is. */
export function talkSetup(talk: Talk, facts: TalkFacts): SetupValues {
  const before = valuesOf(setupThen(talk, facts));
  const items = allPlanned(talk, facts).filter((item) => item.what !== 'same');
  const session = sessionFor(talk, facts);
  // On a rest day the workout is named, so a walk that is added later never takes its place.
  const turn = facts.schedule?.sessionOn(dayOf(talk, facts)) ? null : (session?.id ?? null);
  const setup = {
    ...before,
    plan_session_id: talk.sessionId ?? before.plan_session_id ?? turn,
    start_time: talk.time ?? before.start_time,
  };
  return putExercises(
    session && canStaySame(talk, facts)
      ? withPace(setup, 'same', session, facts.overview, facts.today, facts.unit)
      : setup,
    items.map(plain),
  );
}
/** Into the workout that is going on. Nothing is ever marked as done. */
export function talkTraining(training: Training, talk: Talk, facts: TalkFacts): Training {
  return allPlanned(talk, facts).reduce((now, item) => {
    const size = {
      amount: item.target_amount,
      loadGrams: item.load_grams ?? null,
      distanceMeters: null,
    };
    const fresh = (index: number) => ({
      ...size,
      amount: item.set_amounts?.[index] ?? size.amount,
      done: false,
      own: item.load_grams !== null,
    });
    const change = (sets: Training['exercises'][number]['sets']) => {
      const done = sets.filter((set) => set.done);
      // All done already: said again means that many more.
      const left =
        done.length === sets.length
          ? Math.min(item.set_count, MOST_SETS - done.length)
          : Math.max(item.set_count - done.length, 1);
      return [...done, ...Array.from({ length: left }, (_, i) => fresh(done.length + i))];
    };
    const { exercise_key: key } = item;
    if (item.what === 'same') return now;
    const next = hasExerciseKey(now, key)
      ? now
      : addExercise(
          now,
          {
            key,
            name: item.exercise_name,
            measure: item.measure,
            area: item.area,
            needs: 'anywhere',
          },
          { facts: facts.overview, today: facts.today, unit: facts.unit },
        );
    return {
      ...next,
      exercises: next.exercises.map((one) =>
        one.key === key
          ? {
              ...one,
              skipped: false,
              target: one.plannedSets ? one.target : item.target_amount,
              targetLoad: one.plannedSets ? one.targetLoad : (item.load_grams ?? null),
              why: one.plannedSets ? one.why : 'You added this for today.',
              sets: change(one.sets),
            }
          : one,
      ),
    };
  }, training);
}

/** Why it can't be added, or nothing. */
export function talkProblem(talk: Talk, facts: TalkFacts): string | undefined {
  const added = allPlanned(talk, facts).filter((item) => item.what === 'new').length;
  const { training } = facts;
  const most = training ? MOST_EXERCISES : MOST_TODAY;
  const here = training
    ? training.exercises.length
    : Math.max(
        sessionFor(talk, facts)?.exercises.length ?? 0,
        valuesOf(setupThen(talk, facts)).exercises.length,
      );
  return here + added > most ? `${most} exercises is the most for one workout.` : undefined;
}

/** What is said afterwards, next to Undo. */
export function talkDone(talk: Talk, facts: TalkFacts): string {
  const items = allPlanned(talk, facts).filter((item) => item.what !== 'same');
  const day = dayWord(talk, facts);
  const when = facts.training || day === 'today' ? '' : ` for ${day}`;
  if (items.length === 1 && !talk.time && !talk.sessionId && !talk.same)
    return `${items[0]!.exercise_name} ${items[0]!.what === 'new' ? 'added' : 'changed'}${when}`;
  if (facts.training) return `${items.length} exercises ready`;
  if (talk.same && items.length === 0 && !talk.time && !talk.sessionId)
    return `Same as last time${when}`;
  return `${capital(day)} is ready`;
}
/** While training, a sentence without an exercise has nothing to change. */
export const changesNothing = (talk: Talk, facts: TalkFacts) =>
  !talk.time &&
  !talk.sessionId &&
  !canStaySame(talk, facts) &&
  allPlanned(talk, facts).every((item) => item.what === 'same') &&
  talk.rows.every((row) => row.exercise);
