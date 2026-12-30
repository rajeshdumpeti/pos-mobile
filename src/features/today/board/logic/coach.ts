import type { AppPart } from '@/features/onboarding/types';
import type { DaylightIconName } from '@/design-system/daylight';
import type { FoodToday } from '@/features/food/logic/today';
import { glassesDue } from '@/features/water/logic/words';
import type { TrainingToday } from '@/features/workout/logic/today';
import { friendlyTime } from '../../presentation';
import type { PlanItem } from '../../types';
import { momentOf, nextAhead, openInOrder } from './day';

/** What a coach button does. The screen carries it out. */
export type CoachAction =
  | { type: 'done'; id: string }
  | { type: 'notNow'; id: string }
  | { type: 'tomorrow'; id: string }
  | { type: 'drink' }
  /** Opens Food, ready to say or search what was eaten. */
  | { type: 'eat'; meal?: 'lunch' }
  | { type: 'say' }
  | { type: 'write' }
  | { type: 'planTraining' }
  | { type: 'seeTraining' }
  | { type: 'startTraining' }
  | { type: 'goOnTraining' }
  /** Friday's workout, today. */
  | { type: 'trainMissed'; date: string }
  /** Move it or skip it: a planned workout of today, or a missed one. */
  | { type: 'trainOtherDay'; date: string }
  | { type: 'seeWorkout'; id: string }
  | { type: 'feel' }
  | { type: 'seeTomorrow' };
export type CoachButton = { label: string; action: CoachAction };
export type CoachWords = {
  /** The row this is about: a task id, `water`, `food` or `training`. */
  about?: string;
  label: string;
  icon: DaylightIconName;
  title: string;
  text: string;
  /** Said after "Why this?". Always a real reason, never a guess. */
  why: string;
  buttons: CoachButton[];
  /** Nothing is waiting: the card turns green. */
  calm?: boolean;
};

export type CoachFacts = {
  now: Date;
  /** Minutes after midnight on the phone's clock. */
  minutes: number;
  items: readonly PlanItem[];
  /** Glasses today. Left out when Water is off or hidden. */
  water?: { count: number; goal: number };
  /** Left out without goals, or when Food is off or hidden. */
  food?: Pick<FoodToday, 'isLunchOpen' | 'left'>;
  /** What Workout knows about today. Left out without a plan, or when Training is hidden. */
  training?: TrainingToday;
  /** When the person usually trains: the time of the training reminder, when it is on. */
  trainingAt?: { minutes: number; label: string };
  /** Nothing was ever planned or logged. */
  firstDay: boolean;
  /** What was picked in onboarding. Nothing when it was skipped or is not known. */
  chosen?: readonly AppPart[] | null;
  canPlanTraining: boolean;
  /** "Not now" was tapped and the hour is not over. */
  waiting: (about: string) => boolean;
  /** Finished and total, the same numbers as in the sun. */
  done: number;
  total: number;
  can: { create: boolean; update: boolean; complete: boolean; say: boolean };
};

const EVENING = 20 * 60;
const LATE_AFTERNOON = 17 * 60;
/** Before this, protein that is left is only a normal day. */
const FOOD_FROM = 16 * 60;
/** Without a time of their own, nobody is sent to the gym after 9 PM. */
const TOO_LATE = 21 * 60;
/** A chosen time leads the day this long. Then training only waits in the list. */
const TRAINING_LEADS = 2 * 60;
/** A finished workout is good news for this long. */
const DONE_IS_NEWS_MS = 2 * 60 * 60_000;

/**
 * One coach, fixed rules, the same answer for the same facts. The first rule that fits wins:
 * a workout that is going on, something with a time now, a priority, something whose time has
 * passed, the other tasks, food, water, training, the end of the day, and only then "you're free". When
 * the person chose a time to train, training counts as something with a time. Without one it comes
 * before the other tasks from 5 PM on. It never fills free time.
 */
export function coach(facts: CoachFacts): CoachWords {
  const { items, can, training, water, food, minutes } = facts;
  const now = facts.now.getTime();
  const open = openInOrder(items);
  const ready = open.filter((item) => !facts.waiting(item.id));
  const next = nextAhead(items, now);
  const at = (item: PlanItem) => friendlyTime(item.scheduled_start_at!, item.timezone);
  const planned = training?.kind === 'planned' ? training : undefined;
  const { trainingAt } = facts;
  const isTrainingTime = Boolean(trainingAt && minutes >= trainingAt.minutes - 10);
  const canTrain =
    planned &&
    !facts.waiting('training') &&
    (trainingAt
      ? isTrainingTime && minutes < trainingAt.minutes + TRAINING_LEADS
      : minutes < TOO_LATE);
  const add: CoachButton[] = can.create
    ? [{ label: 'Add something', action: { type: 'write' } }]
    : [];
  const forTask = (item: PlanItem, second: 'notNow' | 'tomorrow' = 'notNow'): CoachButton[] => [
    ...(can.complete ? [{ label: 'Done', action: { type: 'done' as const, id: item.id } }] : []),
    second === 'tomorrow' && can.update
      ? { label: 'Tomorrow', action: { type: 'tomorrow', id: item.id } }
      : { label: 'Not now', action: { type: 'notNow', id: item.id } },
  ];

  if (facts.firstDay && facts.canPlanTraining && facts.chosen?.includes('workout'))
    return {
      label: 'Welcome',
      icon: 'dumbbell',
      title: 'Shall we make your training plan?',
      text: 'Four short questions. It takes a minute.',
      why: 'You said you want to use Workout, and there is no plan yet.',
      buttons: [
        { label: 'Make my plan', action: { type: 'planTraining' } },
        ...(can.create ? [{ label: 'Just my day', action: { type: 'write' as const } }] : []),
      ],
    };
  // Whoever already said what they want is not asked again.
  if (facts.firstDay && facts.canPlanTraining && can.create && !facts.chosen?.length)
    return {
      label: 'Welcome',
      icon: 'sun',
      title: 'What do you want help with first?',
      text: 'Pick one. You can change everything later.',
      why: 'You are new here, so I know nothing about you yet. I never guess. Pick what matters to you and I start there.',
      buttons: [
        { label: 'My training', action: { type: 'planTraining' } },
        { label: 'Just my day', action: { type: 'write' } },
      ],
    };

  if (training?.kind === 'going' && !facts.waiting('training'))
    return {
      about: 'going',
      label: 'Going on',
      icon: 'dumbbell',
      title: training.name,
      text: `${training.line}. Your numbers are saved, go on when you like.`,
      why: 'You started this workout and it is not finished yet.',
      buttons: [
        { label: 'Go on', action: { type: 'goOnTraining' } },
        { label: 'Not now', action: { type: 'notNow', id: 'training' } },
      ],
    };

  const current = ready.filter((item) => momentOf(item, now) === 'now').at(-1);
  if (current)
    return {
      about: current.id,
      label: 'Now',
      icon: 'clock',
      title: current.title,
      text: `You planned it for ${at(current)}.`,
      why: `You gave it a time: ${at(current)}. Things with a time come first.`,
      buttons: forTask(current),
    };

  const trainingWords = (one: NonNullable<typeof planned>, why: string): CoachWords => ({
    about: 'training',
    label: 'Today',
    icon: 'dumbbell',
    title: one.name,
    text: `${one.line}. ${one.note}`,
    why,
    buttons: [
      { label: 'Start', action: { type: 'startTraining' } },
      { label: 'Not today', action: { type: 'trainOtherDay', date: one.date } },
    ],
  });
  if (canTrain && isTrainingTime)
    return trainingWords(
      planned,
      `It is a training day in your plan, and you chose ${trainingAt!.label} for it.`,
    );

  const priorities = open.filter((item) => item.is_priority);
  const priority = ready.find((item) => item.is_priority && momentOf(item, now) !== 'ahead');
  if (priority && minutes >= LATE_AFTERNOON)
    return {
      about: priority.id,
      label: 'Still open',
      icon: 'clock',
      title: priority.title,
      text: 'You marked it as a priority. Do it now, or let it wait for tomorrow.',
      why: 'It is a priority and it is not done yet. The day is almost over, so I ask.',
      buttons: forTask(priority, 'tomorrow'),
    };
  if (priority)
    return {
      about: priority.id,
      label: 'Now',
      icon: 'sun',
      title: `${priority.title} first`,
      text: `${priorities.length === 1 ? 'It is your only priority.' : `It is one of your ${priorities.length} priorities.`}${
        next && next.id !== priority.id ? ` After that, nothing has a time until ${at(next)}.` : ''
      }`,
      why: 'You marked it as a priority and nothing with a time is waiting. Doing it early keeps the rest of the day light.',
      buttons: forTask(priority),
    };

  const passed = ready.find((item) => momentOf(item, now) === 'passed');
  if (passed)
    return {
      about: passed.id,
      label: 'Still open',
      icon: 'clock',
      title: passed.title,
      text: `You planned it for ${at(passed)}. That’s okay, there is still time today.`,
      why: `Its time was ${at(passed)} and it is not marked as done. If you did it, just tap Done.`,
      buttons: forTask(passed, minutes >= LATE_AFTERNOON ? 'tomorrow' : 'notNow'),
    };

  if (canTrain && minutes >= LATE_AFTERNOON)
    return trainingWords(
      planned,
      'It is a training day in your plan, and the day has a few hours left. Your other tasks have no time.',
    );

  if (training?.kind === 'missed' && !facts.waiting('missed') && minutes < EVENING)
    return {
      label: 'Workout',
      icon: 'clock',
      title: `${training.day} didn’t happen`,
      text: `${training.name} is still open. That’s okay, pick what fits.`,
      why: `${training.day} was a training day and I have no workout for it. I don’t know why, so I ask once. It does not count against you.`,
      buttons: [
        { label: 'Do it today', action: { type: 'trainMissed', date: training.date } },
        { label: 'Not today', action: { type: 'trainOtherDay', date: training.date } },
      ],
    };

  const task = ready.find((item) => momentOf(item, now) === 'anytime');
  if (task)
    return {
      about: task.id,
      label: 'Now',
      icon: 'sun',
      title: task.title,
      text: next ? `You have time until ${at(next)}.` : 'You have time for it now.',
      why: 'It has no time, and nothing else is waiting. So now is a good moment.',
      buttons: forTask(task),
    };

  const canAskFood = minutes < EVENING && !facts.waiting('food');
  if (food?.isLunchOpen && canAskFood)
    return {
      about: 'food',
      label: 'Food',
      icon: 'meal',
      title: 'I don’t know about lunch',
      text: 'Did you eat? One sentence is enough.',
      why: 'You log your food, and there is nothing for lunch yet. It is fine to leave it open. Open means unknown, not zero.',
      buttons: [
        { label: 'Tell the coach', action: { type: 'eat', meal: 'lunch' } },
        { label: 'Not today', action: { type: 'notNow', id: 'food' } },
      ],
    };
  if (food?.left && minutes >= FOOD_FROM && canAskFood)
    return {
      about: 'food',
      label: 'Food',
      icon: 'meal',
      title: `${food.left.grams} g protein to go`,
      text: food.left.idea ?? 'Dinner is a good moment for it.',
      why: 'It is your own goal minus what you logged today. This is an idea, not a diet plan. If you ate more than I know, just add it.',
      buttons: [
        { label: 'Add food', action: { type: 'eat' } },
        { label: 'Not today', action: { type: 'notNow', id: 'food' } },
      ],
    };

  if (
    water &&
    water.count < Math.min(water.goal, glassesDue(minutes)) &&
    minutes < EVENING &&
    !facts.waiting('water')
  )
    return {
      about: 'water',
      label: 'Water',
      icon: 'drop',
      title: 'Drink a glass of water',
      text: `You are at ${water.count} of ${water.goal}.`,
      why: 'Nothing else needs you now, and you are a little behind on water.',
      buttons: [
        { label: 'I drank one', action: { type: 'drink' } },
        { label: 'Not now', action: { type: 'notNow', id: 'water' } },
      ],
    };

  if (canTrain)
    return trainingWords(
      planned,
      'It is a training day in your plan, and nothing else is waiting right now.',
    );

  if (
    training?.kind === 'done' &&
    !facts.waiting('done') &&
    now - training.finishedAt < DONE_IS_NEWS_MS
  )
    return {
      label: 'Done',
      icon: 'check',
      title: `${training.name} is done`,
      text: [
        training.note,
        food?.left && minutes < TOO_LATE ? 'Some protein with your next meal helps.' : '',
      ]
        .filter(Boolean)
        .join(' '),
      why: 'You finished your workout and nothing else is waiting. Rest is part of it.',
      buttons: [
        { label: 'See what I did', action: { type: 'seeWorkout', id: training.id } },
        ...add,
      ],
      calm: true,
    };

  if (
    training?.kind === 'rest' &&
    training.feeling === null &&
    !facts.waiting('rest') &&
    minutes < EVENING
  )
    return {
      label: 'Rest day',
      icon: 'moon',
      title: 'Rest today',
      text: ['How does your body feel?', training.next].filter(Boolean).join(' '),
      why: 'It is a rest day in your plan. When you are very sore, I remind you to go lighter. You don’t have to answer.',
      buttons: [
        { label: 'Tell the coach', action: { type: 'feel' } },
        { label: 'Not now', action: { type: 'notNow', id: 'rest' } },
      ],
    };

  const see: CoachButton[] = planned
    ? [{ label: `See ${planned.name}`, action: { type: 'seeTraining' } }]
    : [];
  const later =
    planned && trainingAt && !isTrainingTime ? `${planned.name} is at ${trainingAt.label}.` : '';
  if (items.length === 0)
    return {
      label: 'Your day',
      icon: 'sun',
      title: 'Your day is open',
      text: [
        later,
        can.create ? 'Tell me one thing you want to do today.' : 'Nothing is planned for today.',
      ]
        .filter(Boolean)
        .join(' '),
      why: 'There is nothing in your day yet.',
      buttons: can.create
        ? [
            ...(can.say ? [{ label: 'Say it', action: { type: 'say' as const } }] : []),
            { label: 'Type it', action: { type: 'write' } },
          ]
        : [],
    };

  if (minutes >= EVENING && !next)
    return {
      label: 'Your day',
      icon: 'moon',
      title:
        facts.done >= facts.total
          ? 'That was a full day'
          : facts.done > 0
            ? 'You did something good today'
            : 'A quiet day',
      text: `${facts.done} of ${facts.total} done.${open.length ? ' What is not done waits for you. No rush.' : ''}`,
      why: 'It is evening and nothing is waiting. What is not done is never counted against you. You find it tomorrow under “from before”.',
      buttons: [{ label: 'See tomorrow', action: { type: 'seeTomorrow' } }],
      calm: true,
    };

  const asleep = open.length - ready.length;
  return {
    label: 'Free',
    icon: 'sun',
    title: next ? `You’re free until ${at(next)}` : 'Nothing is waiting',
    text: [
      next ? `Next is ${next.title}.` : 'Enjoy the rest of your day.',
      asleep ? `I ask again about ${asleep === 1 ? 'one thing' : `${asleep} things`} later.` : '',
      later || (planned ? `${planned.name} waits for you too.` : ''),
    ]
      .filter(Boolean)
      .join(' '),
    why: asleep
      ? 'You said “not now”, so I wait. I don’t fill your free time.'
      : 'Everything for now is done. I don’t fill your free time.',
    buttons: [...see, ...add],
    calm: true,
  };
}
