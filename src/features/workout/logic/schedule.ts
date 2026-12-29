import { localDate } from '@/features/today/time';
import type {
  DayChoice,
  DayExercise,
  DaySession,
  DaySetup,
  PlanSession,
  Workout,
  WorkoutOverview,
  WorkoutPlan,
} from '../types';
import { addDays, isoWeekday, weekStart } from './dates';
import { asExtras, hasExtras, withSetup } from './daySetup';

/**
 * Whose turn it is, worked out from facts only: finished workouts, skipped days and the plan's
 * training days. Nothing is counted up in storage, so a workout that arrives late or is deleted
 * can never leave the plan on the wrong session.
 */
export type DayState =
  /** A finished workout. */
  | 'done'
  /** A training day still to come, or today and not done yet. */
  | 'planned'
  /** A training day that passed without a workout. Unknown why, so never called a failure. */
  | 'missed'
  | 'skipped'
  | 'rest'
  /** Before the plan began. */
  | 'before';

type Facts = Pick<WorkoutOverview, 'plan' | 'recent_workouts' | 'day_choices' | 'day_setups'>;
export type Schedule = {
  today: string;
  zone: string;
  plan: WorkoutPlan | null;
  workoutsOn: (date: string) => Workout[];
  choiceOn: (date: string) => DayChoice | undefined;
  /** What was prepared for this day, unless a later "not today" took its place. */
  setupOn: (date: string) => DaySetup | undefined;
  stateOf: (date: string) => DayState;
  /** The planned session of today or a later day. Nothing when it is a rest day or already done. */
  sessionOn: (date: string) => DaySession | undefined;
  /**
   * What the person added to a day without an open workout of the plan: a rest day, or after today's
   * workout. It never takes the plan's turn. What was done that day is not here any more.
   */
  extrasOn: (date: string) => DayExercise[];
  /** The session whose turn it is, whatever the day. */
  turn: PlanSession | undefined;
  /** The next training day after `date` that still has a session. */
  nextTrainingDay: (after: string) => string | undefined;
};

const LOOK_AHEAD_DAYS = 28;

export function buildSchedule(facts: Facts, today: string, zone: string): Schedule {
  const { plan } = facts;
  const workouts = new Map<string, Workout[]>();
  for (const workout of facts.recent_workouts)
    workouts.set(workout.local_date, [...(workouts.get(workout.local_date) ?? []), workout]);
  const choices = new Map(facts.day_choices.map((choice) => [choice.local_date, choice]));

  const setups = new Map(
    (plan ? (facts.day_setups ?? []) : []).map((one) => [one.local_date, one]),
  );

  const setupOn = (date: string) => {
    const setup = setups.get(date);
    const choice = choices.get(date);
    // Preparing a day after "not today" is a change of mind, and the other way round.
    return choice && setup && Date.parse(choice.decided_at) > Date.parse(setup.set_at)
      ? undefined
      : setup;
  };
  const workoutsOn = (date: string) => workouts.get(date) ?? [];
  const weekdaysOn = (date: string) =>
    plan?.schedules.filter((item) => item.from_date <= date).at(-1)?.weekdays;
  /** Decided on a later day than the day itself: an answer to "Friday didn't happen". */
  const isAnswer = (choice: DayChoice) =>
    localDate(new Date(choice.decided_at), zone) > choice.local_date;
  /** A training day of the plan, also when nothing was prepared for it. */
  const isPlanDay = (date: string) => {
    const choice = choices.get(date);
    if (choice?.choice === 'added') return Boolean(plan);
    if (choice && !isAnswer(choice)) return false;
    return Boolean(weekdaysOn(date)?.includes(isoWeekday(date)));
  };
  /** A walk on a rest day stays a rest day. Choosing a workout or only a time brings the plan. */
  const bringsPlan = (date: string) => {
    const setup = setupOn(date);
    return Boolean(setup && (setup.plan_session_id || !hasExtras(setup)));
  };
  const isTrainingDay = (date: string) => bringsPlan(date) || isPlanDay(date);

  const stateOf = (date: string): DayState => {
    if (workoutsOn(date).length > 0) return 'done';
    if (choices.get(date)?.choice === 'skipped' && !bringsPlan(date)) return 'skipped';
    if (isTrainingDay(date)) return date < today ? 'missed' : 'planned';
    return weekdaysOn(date) ? 'rest' : 'before';
  };

  const doneToday = workoutsOn(today).some(isFromPlan);
  const turns = plan && comingSessions(plan, facts);
  const isOpen = (date: string) => isTrainingDay(date) && !(date === today && doneToday);
  const sessionOn = (date: string) => {
    if (!plan || !turns || date < today || !isOpen(date)) return undefined;
    /** Another session than the one whose turn it is, chosen for this day only. */
    const chosen = (day: string) => {
      const id = setupOn(day)?.plan_session_id;
      const index = id ? plan.sessions.findIndex((session) => session.id === id) : -1;
      return index < 0 ? undefined : index;
    };
    const before: number[] = [];
    for (let day = today; day < date; day = addDays(day, 1))
      if (isOpen(day)) before.push(chosen(day) ?? turns(before));
    const session = plan.sessions[chosen(date) ?? turns(before)];
    return session && withSetup(session, setupOn(date));
  };
  const extrasOn = (date: string) => {
    const setup = setupOn(date);
    if (!setup || date < today || isOpen(date)) return [];
    const done = new Set(
      workoutsOn(date).flatMap((workout) =>
        workout.entries
          .filter((entry) => entry.sets.some((set) => set.amount !== null))
          .map((entry) => entry.exercise_key),
      ),
    );
    return asExtras(setup).filter((exercise) => !done.has(exercise.exercise_key));
  };
  return {
    today,
    zone,
    plan,
    extrasOn,
    workoutsOn,
    choiceOn: (date) => choices.get(date),
    setupOn,
    stateOf,
    sessionOn,
    turn: turns ? plan.sessions[turns([])] : undefined,
    nextTrainingDay: (after) => {
      for (let step = 1; step <= LOOK_AHEAD_DAYS; step += 1) {
        const day = addDays(after, step);
        if (day >= today && isOpen(day)) return day;
      }
      return undefined;
    },
  };
}

/**
 * Any workout of the plan finishes the day, also when it was not the one whose turn it was. One
 * with free exercises does not: the planned one is still open.
 */
export const isFromPlan = (workout: Pick<Workout, 'takes_plan_turn' | 'plan_session_id'>) =>
  workout.takes_plan_turn || workout.plan_session_id !== null;

/**
 * Which session comes next, once `before` were done one after another from now. A session that was done before its turn is
 * left out once: after Pull on a Push day comes Push, and then Legs, not Pull again.
 */
function comingSessions(plan: WorkoutPlan, facts: Facts): (before: readonly number[]) => number {
  const count = plan.sessions.length;
  const indexOf = (id: string | null) => plan.sessions.findIndex((session) => session.id === id);
  const events = [
    ...facts.recent_workouts
      .filter(isFromPlan)
      .map((workout) => ({ at: workout.finished_at, turn: workout.takes_plan_turn, ...workout })),
    ...facts.day_choices
      .filter((choice) => choice.choice === 'skipped')
      .map((choice) => ({ at: choice.decided_at, turn: true, ...choice })),
  ]
    .filter((event) => Date.parse(event.at) >= Date.parse(plan.rotation_from))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  let index = 0;
  const early = new Set<number>();
  /** Goes past the sessions that were done early, each of them once. */
  const settle = (from: number, done: Set<number>) => {
    let at = from % count;
    while (done.delete(at)) at = (at + 1) % count;
    return at;
  };
  /** One of them was done: the plan goes on, or remembers it for its turn. */
  const go = (at: number, position: number, done: Set<number>) => {
    if (position !== at) {
      done.add(position);
      return at;
    }
    done.delete(position);
    return settle(position + 1, done);
  };
  for (const event of events) {
    const position = indexOf(event.plan_session_id ?? null);
    if (event.turn || position === index) {
      early.delete(position);
      // A session that was removed from the plan: the one that took its place is next.
      index = settle(position >= 0 ? position + 1 : (event.plan_session_position ?? 0), early);
    } else if (position >= 0) early.add(position);
  }
  return (before) => {
    const left = new Set(early);
    let at = settle(index, left);
    for (const position of before) at = go(at, position, left);
    return at;
  };
}

export type Week = {
  days: { date: string; state: DayState }[];
  done: number;
  /** Workouts this week was meant to have, or more when more were done. */
  goal: number;
};
export function weekOf(schedule: Schedule, date: string): Week {
  const start = weekStart(date);
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(start, index);
    return { date: day, state: schedule.stateOf(day) };
  });
  const count = (...states: DayState[]) => days.filter((day) => states.includes(day.state)).length;
  const done = count('done');
  // Friday's workout done on Saturday is still one workout, not two.
  const chosen = (choice: DayChoice['choice'], state?: DayState) =>
    days.filter(
      (day) => schedule.choiceOn(day.date)?.choice === choice && (!state || day.state === state),
    ).length;
  const twice = Math.min(chosen('moved', 'missed'), chosen('added'));
  const meant = count('done', 'planned', 'missed', 'skipped') - twice;
  return { days, done, goal: Math.max(done, meant) };
}
