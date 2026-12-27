import { habitsFixture } from '../testFixtures';
import { targetInWeek } from './format';
import { understandDay, wordsToNumbers, type SpokenHabit } from './understandDay';

const habits: SpokenHabit[] = habitsFixture().map((habit) => ({
  id: habit.name,
  name: habit.name,
  kind: habit.kind,
  unit: habit.unit,
  amount: targetInWeek(habit.targets, 3)?.amount ?? null,
  hasTime: habit.target_kind === 'time',
}));
const hear = (text: string) => understandDay(text, habits);

test('the sentence from the approved screen', () => {
  expect(
    hear(
      'Did my workout and read ten pages. Eggs for breakfast, chicken and rice for lunch. Feeling good.',
    ),
  ).toEqual({
    answers: { Workout: true, Read: true },
    foodNote: 'Eggs for breakfast, chicken and rice for lunch',
    mood: 'good',
  });
});

test.each<[string, Record<string, boolean>]>([
  ['I went to the gym', { Workout: true }],
  ['I skipped the gym but I walked for twenty minutes', { Workout: false, Walk: true }],
  ["Didn't read and didn't meditate", { Read: false, Meditate: false }],
  ['walked 45 minutes, meditated', { Walk: true, Meditate: true }],
  ['I hit my protein', { Protein: true }],
  ['Had one hundred and thirty grams of protein', { Protein: true }],
  ['slept on time', { 'Sleep on time': true }],
  ['No workout today. Read fifteen pages.', { Workout: false, Read: true }],
])('%s', (text, answers) => {
  expect(hear(text).answers).toEqual(answers);
});

test.each([
  ['less than the target', 'I read five pages'],
  ['a clock time', 'I was in bed at 1'],
  ['a double negative for a phone habit', 'no phone tonight'],
  ['a plan, not a fact', 'I will work out later'],
  ['almost', 'I almost finished my walk'],
  ['a change of mind', 'I walked. Actually I did not walk.'],
  ['nothing about habits', 'It rained a lot'],
])('asks instead of guessing: %s', (_reason, text) => {
  expect(hear(text).answers).toEqual({});
});

test('moods, and only when they are about feeling', () => {
  expect(hear('I feel tired').mood).toBe('low');
  expect(hear('feeling okay').mood).toBe('okay');
  expect(hear("I'm not feeling very good").mood).toBe('low');
  expect(hear('The movie was good').mood).toBeUndefined();
});

test('food is kept in the person’s own words', () => {
  expect(hear('I had oats for breakfast. Then I went to the gym.')).toEqual({
    answers: { Workout: true },
    foodNote: 'Oats for breakfast',
  });
  expect(hear('Worked out, ate chicken for dinner').foodNote).toBe('Ate chicken for dinner');
});

test('habits whose own name holds a no, a meal or a bed', () => {
  const own = (name: string, kind: SpokenHabit['kind']): SpokenHabit => ({
    id: name,
    name,
    kind,
    unit: null,
    amount: null,
    hasTime: false,
  });
  const list = [
    own('No coffee after lunch', 'other'),
    own('Read before bed', 'read'),
    own('In bed on time', 'sleep'),
  ];
  expect(understandDay('No coffee after lunch and read before bed', list)).toEqual({
    answers: { 'No coffee after lunch': true, 'Read before bed': true },
  });
  expect(understandDay('I had coffee', list)).toEqual({ answers: {} });
  expect(understandDay('I read in bed', list).answers).toEqual({ 'Read before bed': true });
});

test('a number in another unit is not a yes', () => {
  expect(hear('I walked 3000 steps').answers).toEqual({});
});

test('number words', () => {
  expect(wordsToNumbers('one hundred and twenty grams')).toBe('120 grams');
  expect(wordsToNumbers('twenty five minutes')).toBe('25 minutes');
  expect(wordsToNumbers('ten thousand')).toBe('10 thousand');
});

test('empty words give an empty answer', () => {
  expect(hear('')).toEqual({ answers: {} });
});

describe('pauses, which the phone may write as full stops', () => {
  test.each<[string, Record<string, boolean>]>([
    ['I walked. For twenty minutes. And read. Ten pages.', { Walk: true, Read: true }],
    ['Did my workout. And. Um. I also meditated.', { Workout: true, Meditate: true }],
    ["I didn't eat breakfast. Did my workout.", { Workout: true }],
    ['I will read later. Did my workout.', { Workout: true }],
    ['I skipped my walk. Did my workout.', { Walk: false, Workout: true }],
  ])('%s', (text, answers) => {
    expect(hear(text).answers).toEqual(answers);
  });

  test.each([
    'I did not. Meditate.',
    "I didn't. Um. Meditate.",
    'I skipped. My workout.',
    'I skipped my. Workout.',
    'I almost. Finished my walk.',
    'I forgot to. Read.',
  ])('never a wrong "done": %s', (text) => {
    expect(hear(text).answers).toEqual({});
  });

  test('food said with a pause is one note', () => {
    expect(hear('Eggs for breakfast. Um. Chicken for lunch.').foodNote).toBe(
      'Eggs for breakfast. Chicken for lunch',
    );
  });
});
