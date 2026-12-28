import type { DaylightIconName } from '@/design-system/daylight';
import { glassesDue } from '@/features/water/logic/words';
import { friendlyTime } from '../../presentation';
import type { PlanItem } from '../../types';
import { momentOf, nextAhead, openInOrder } from './day';

/** What a coach button does. The screen carries it out. */
export type CoachAction =
  | { type: 'done'; id: string }
  | { type: 'notNow'; id: string }
  | { type: 'tomorrow'; id: string }
  | { type: 'drink' }
  | { type: 'say' }
  | { type: 'write' }
  | { type: 'planTraining' }
  | { type: 'seeTraining' }
  | { type: 'seeTomorrow' };
export type CoachButton = { label: string; action: CoachAction };
export type CoachWords = {
  /** The row this is about: a task id or `water`. */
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
  /** Today's planned workout. Left out when there is none, it is done, or Training is hidden. */
  training?: { name: string; line: string };
  /** Nothing was ever planned or logged. */
  firstDay: boolean;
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

/**
 * One coach, fixed rules, the same answer for the same facts. The first rule that fits wins:
 * something with a time now, a priority, something whose time has passed, the other tasks, water,
 * the end of the day, and only then "you're free". It never fills free time.
 */
export function coach(facts: CoachFacts): CoachWords {
  const { items, can, training, water, minutes } = facts;
  const now = facts.now.getTime();
  const open = openInOrder(items);
  const ready = open.filter((item) => !facts.waiting(item.id));
  const next = nextAhead(items, now);
  const at = (item: PlanItem) => friendlyTime(item.scheduled_start_at!, item.timezone);
  const add: CoachButton[] = can.create
    ? [{ label: 'Add something', action: { type: 'write' } }]
    : [];
  const forTask = (item: PlanItem, second: 'notNow' | 'tomorrow' = 'notNow'): CoachButton[] => [
    ...(can.complete ? [{ label: 'Done', action: { type: 'done' as const, id: item.id } }] : []),
    second === 'tomorrow' && can.update
      ? { label: 'Tomorrow', action: { type: 'tomorrow', id: item.id } }
      : { label: 'Not now', action: { type: 'notNow', id: item.id } },
  ];

  if (facts.firstDay && facts.canPlanTraining && can.create)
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

  const see: CoachButton[] = training
    ? [{ label: `See ${training.name}`, action: { type: 'seeTraining' } }]
    : [];
  if (items.length === 0 && training)
    return {
      label: 'Today',
      icon: 'dumbbell',
      title: training.name,
      text: training.line,
      why: 'It is a training day in your plan, and nothing else is planned yet.',
      buttons: [...see, ...add],
    };
  if (items.length === 0)
    return {
      label: 'Your day',
      icon: 'sun',
      title: 'Your day is open',
      text: can.create
        ? 'Tell me one thing you want to do today.'
        : 'Nothing is planned for today.',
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
      training ? `${training.name} fits well here.` : '',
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
