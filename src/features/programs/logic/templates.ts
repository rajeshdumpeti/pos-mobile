import type { TemplateCode } from '../types';
import { EVERY_DAY, newKey, type HabitDraft, type ProgramDraft } from './draft';

type Seed = Pick<HabitDraft, 'name' | 'kind' | 'points'> &
  Partial<Pick<HabitDraft, 'unit' | 'weekdays'>> & {
    amounts?: [week: number, amount: number][];
    time?: string;
  };
export type ProgramTemplate = {
  code: TemplateCode;
  title: string;
  line: string;
  icon: HabitDraft['kind'] | 'plus';
  name: string;
  weeks: number;
  habits: Seed[];
};

const WORKDAYS = [1, 2, 3, 4, 5];

/** Starting points only. Every number can be changed before and after the program starts. */
export const programTemplates: readonly ProgramTemplate[] = [
  {
    code: 'fitness_reset',
    title: 'Fitness reset',
    line: '13 weeks · workout, walk, food, sleep',
    icon: 'workout',
    name: '13-week reset',
    weeks: 13,
    habits: [
      { name: 'Sleep on time', kind: 'sleep', points: 2, time: '23:00' },
      { name: 'Workout', kind: 'workout', points: 2, weekdays: WORKDAYS },
      { name: 'Protein', kind: 'food', points: 2, unit: 'g', amounts: [[1, 120]] },
      {
        name: 'Walk',
        kind: 'walk',
        points: 1,
        unit: 'min',
        amounts: [
          [1, 20],
          [5, 30],
          [10, 40],
        ],
      },
      { name: 'Read', kind: 'read', points: 1, unit: 'pages', amounts: [[1, 10]] },
      { name: 'Meditate', kind: 'calm', points: 1, unit: 'min', amounts: [[1, 10]] },
      { name: 'Phone away', kind: 'phone', points: 1, time: '22:00' },
    ],
  },
  {
    code: 'better_sleep',
    title: 'Better sleep',
    line: '4 weeks · bedtime, phone away',
    icon: 'sleep',
    name: 'Better sleep',
    weeks: 4,
    habits: [
      { name: 'In bed on time', kind: 'sleep', points: 4, time: '23:00' },
      { name: 'Phone away', kind: 'phone', points: 3, time: '22:00' },
      { name: 'No coffee after lunch', kind: 'other', points: 2 },
      { name: 'Read before bed', kind: 'read', points: 1, unit: 'pages', amounts: [[1, 5]] },
    ],
  },
  {
    code: 'reading_habit',
    title: 'Reading habit',
    line: '8 weeks · pages a day',
    icon: 'read',
    name: 'Reading habit',
    weeks: 8,
    habits: [
      {
        name: 'Read',
        kind: 'read',
        points: 7,
        unit: 'pages',
        amounts: [
          [1, 10],
          [3, 15],
          [6, 20],
        ],
      },
      { name: 'Phone in another room', kind: 'phone', points: 3 },
    ],
  },
  {
    code: 'blank',
    title: 'Blank program',
    line: 'Choose your own habits',
    icon: 'plus',
    name: '',
    weeks: 4,
    habits: [],
  },
];

export function draftFromTemplate(template: ProgramTemplate, today: string): ProgramDraft {
  return {
    mode: 'create',
    template: template.code,
    name: template.name,
    startDate: today,
    lengthWeeks: template.weeks,
    checkInTime: '21:30',
    habits: template.habits.map((seed) => ({
      key: newKey(),
      name: seed.name,
      kind: seed.kind,
      targetKind: seed.time ? 'time' : seed.amounts ? 'amount' : 'none',
      unit: seed.unit ?? 'min',
      stages: seed.amounts
        ? seed.amounts.map(([fromWeek, amount]) => ({
            fromWeek,
            amount: String(amount),
            time: '21:00',
          }))
        : [{ fromWeek: 1, amount: '', time: seed.time ?? '21:00' }],
      points: seed.points,
      weekdays: [...(seed.weekdays ?? EVERY_DAY)],
      reminderTime: null,
    })),
  };
}
