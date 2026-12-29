import { localDate } from '@/features/today/time';
import type { DayChoice, PlanSession, Workout, WorkoutOverview, WorkoutPlan } from '../types';
import { addDays, isoWeekday, weekStart } from './dates';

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

type Facts = Pick<WorkoutOverview, 'plan' | 'recent_workouts' | 'day_choices'>;
export type Schedule = {
  today: string;
  zone: string;
  plan: WorkoutPlan | null;
  workoutsOn: (date: string) => Workout[];
  choiceOn: (date: string) => DayChoice | undefined;
  stateOf: (date: string) => DayState;
  /** The planned session of today or a later day. Nothing when it is a rest day or already done. */
  sessionOn: (date: string) => PlanSession | undefined;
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

  const workoutsOn = (date: string) => workouts.get(date) ?? [];
  const weekdaysOn = (date: string) =>
    plan?.schedules.filter((item) => item.from_date <= date).at(-1)?.weekdays;
  /** Decided on a later day than the day itself: an answer to "Friday didn't happen". */
  const isAnswer = (choice: DayChoice) =>
    localDate(new Date(choice.decided_at), zone) > choice.local_date;
  const isTrainingDay = (date: string) => {
    const choice = choices.get(date);
    if (choice?.choice === 'added') return Boolean(plan);
    if (choice && !isAnswer(choice)) return false;
    return Boolean(weekdaysOn(date)?.includes(isoWeekday(date)));
  };

  const stateOf = (date: string): DayState => {
    if (workoutsOn(date).length > 0) return 'done';
    if (choices.get(date)?.choice === 'skipped') return 'skipped';
    if (isTrainingDay(date)) return date < today ? 'missed' : 'planned';
    return weekdaysOn(date) ? 'rest' : 'before';
  };

  const doneToday = workoutsOn(today).some(isFromPlan);
  const coming = plan ? comingSessions(plan, facts) : () => 0;
  const isOpen = (date: string) => isTrainingDay(date) && !(date === today && doneToday);
  const sessionOn = (date: string) => {
    if (!plan || date < today || !isOpen(date)) return undefined;
    let place = 0;
    for (let day = today; day < date; day = addDays(day, 1)) if (isOpen(day)) place += 1;
    return plan.sessions[coming(place)];
  };
  return {
    today,
    zone,
    plan,
    workoutsOn,
    choiceOn: (date) => choices.get(date),
    stateOf,
    sessionOn,
    turn: plan?.sessions[coming(0)],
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
 * Which session comes first, second and so on from now. A session that was done before its turn is
 * left out once: after Pull on a Push day comes Push, and then Legs, not Pull again.
 */
function comingSessions(plan: WorkoutPlan, facts: Facts): (place: number) => number {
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
  for (const event of events) {
    const position = indexOf(event.plan_session_id ?? null);
    if (event.turn || position === index) {
      early.delete(position);
      // A session that was removed from the plan: the one that took its place is next.
      index = settle(position >= 0 ? position + 1 : (event.plan_session_position ?? 0), early);
    } else if (position >= 0) early.add(position);
  }
  return (place) => {
    const left = new Set(early);
    let at = settle(index, left);
    for (let step = 0; step < place; step += 1) at = settle(at + 1, left);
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
