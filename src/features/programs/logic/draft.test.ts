import { programFixture } from '../testFixtures';
import {
  amountOf,
  blankHabit,
  createBody,
  draftFromProgram,
  editBody,
  endDate,
  nextStageWeek,
  programProblem,
  shareEvenly,
  totalPoints,
} from './draft';
import { draftFromTemplate, programTemplates } from './templates';

const template = (code: string) => programTemplates.find((item) => item.code === code)!;

test.each(['fitness_reset', 'better_sleep', 'reading_habit'])(
  'the %s template can start as it is',
  (code) => {
    const draft = draftFromTemplate(template(code), '2027-01-02');
    expect(totalPoints(draft.habits)).toBe(10);
    expect(programProblem(draft)).toBeUndefined();
  },
);

test('the fitness template runs January 2 to April 2 and sends clean values', () => {
  const draft = draftFromTemplate(template('fitness_reset'), '2027-01-02');
  expect(endDate(draft)).toBe('2027-04-02');
  const body = createBody(draft, 'America/New_York');
  expect(body).toMatchObject({
    start_date: '2027-01-02',
    length_weeks: 13,
    check_in_time: '21:30',
  });
  expect(body.habits[1]).toMatchObject({ target_kind: 'none', unit: null, targets: [] });
  expect(body.habits[3]!.targets).toEqual([
    { from_week: 1, amount: 20, time: null },
    { from_week: 5, amount: 30, time: null },
    { from_week: 10, amount: 40, time: null },
  ]);
  expect(JSON.stringify(body)).not.toContain('habit-');
});

test('a shorter program drops the changes that come after it', () => {
  const draft = { ...draftFromTemplate(template('fitness_reset'), '2027-01-02'), lengthWeeks: 4 };
  expect(createBody(draft, 'UTC').habits[3]!.targets).toHaveLength(1);
  expect(nextStageWeek(draft.habits[3]!, 4)).toBe(4);
});

test('problems are named one at a time in plain words', () => {
  const blank = draftFromTemplate(template('blank'), '2027-01-02');
  expect(programProblem(blank)).toBe('Give your program a name.');
  expect(programProblem({ ...blank, name: 'Mine' })).toBe('Add at least one habit.');
  const habit = blankHabit(9);
  expect(programProblem({ ...blank, name: 'Mine', habits: [habit] })).toBe(
    'New habit: Give this habit a name.',
  );
  const named = { ...habit, name: 'Stretch' };
  expect(programProblem({ ...blank, name: 'Mine', habits: [named] })).toBe(
    'Points add up to 9. They need to be 10.',
  );
  const amount = { ...named, points: 10, targetKind: 'amount' as const };
  expect(programProblem({ ...blank, name: 'Mine', habits: [amount] })).toBe(
    'Stretch: Enter a whole number for every target.',
  );
});

test('sharing points always makes 10', () => {
  for (let count = 1; count <= 10; count += 1) {
    const habits = shareEvenly(Array.from({ length: count }, () => blankHabit(1)));
    expect(totalPoints(habits)).toBe(10);
    expect(Math.min(...habits.map((habit) => habit.points))).toBeGreaterThan(0);
  }
});

test('amounts accept what people type and nothing else', () => {
  expect(['10', ' 10,000 ', '0', '', '1.5', 'ten', '-3', '999999'].map(amountOf)).toEqual([
    10,
    10000,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
  ]);
});

test('an edit round trip changes nothing by itself', () => {
  const program = programFixture({ version: 4 });
  const body = editBody(draftFromProgram(program), 'America/New_York');
  expect(body.expected_version).toBe(4);
  expect(body.habits).toEqual(program.habits);
});
