import type { DaylightIconName } from '@/design-system/daylight';
import { FOOD_REMINDER_HIDDEN, foodReminderWords } from '@/features/food/logic/reminders';
import type { Tone } from '@/features/workout/components/parts';

export type KindId = 'tasks' | 'morning' | 'water' | 'food' | 'training' | 'focus';
export type Kind = {
  id: KindId;
  icon: DaylightIconName;
  tone: Tone;
  label: string;
  when: string;
  /** An example of what really comes. `kinds.test.ts` compares it with the reminders themselves. */
  title: string;
  body: string;
  /** The same message while names are hidden. */
  hidden: string;
};
export const kinds: readonly Kind[] = [
  {
    id: 'tasks',
    icon: 'check',
    tone: 'accent',
    label: 'Tasks',
    when: '15 minutes before',
    title: 'Starting soon',
    body: '"Call the bank" starts in 15 minutes.',
    hidden: 'An item in your plan starts in 15 minutes.',
  },
  {
    id: 'morning',
    icon: 'sun',
    tone: 'accent',
    label: 'Good morning',
    when: 'Every day',
    title: 'Good morning',
    body: 'Take a minute to plan your day.',
    hidden: 'Take a minute to plan your day.',
  },
  {
    id: 'water',
    icon: 'drop',
    tone: 'success',
    label: 'Water',
    when: '11 AM, 2 PM and 5 PM, only when behind',
    title: 'Time for water',
    body: 'A cool glass would feel good now.',
    hidden: 'A small reminder from POS.',
  },
  {
    id: 'food',
    icon: 'meal',
    tone: 'success',
    label: 'Food',
    when: foodReminderWords.dinner.when,
    title: foodReminderWords.dinner.title,
    body: foodReminderWords.dinner.body,
    hidden: FOOD_REMINDER_HIDDEN,
  },
  {
    id: 'training',
    icon: 'dumbbell',
    tone: 'accent',
    label: 'Training',
    when: 'On training days',
    title: 'Upper body today',
    body: 'About 45 min. Your numbers are ready.',
    hidden: 'Open the app to see it.',
  },
  {
    id: 'focus',
    icon: 'clock',
    tone: 'success',
    label: 'Focus timer',
    when: 'When the time is up',
    title: 'Time is up',
    body: 'Take a break or keep going.',
    hidden: 'Your timer in POS has ended.',
  },
];

/** "All on", "3 of 5" or "Off", for the row that opens Notifications. */
export function kindsLine(on: number, all: number): string {
  if (on === 0) return 'Off';
  return on === all ? 'All on' : `${on} of ${all}`;
}
