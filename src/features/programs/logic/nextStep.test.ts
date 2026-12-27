import { dayFixture, programFixture, uuid } from '../testFixtures';
import { nextStep } from './nextStep';

const at = (hour: number, minute = 0) => hour * 60 + minute;

test('the soonest habit still to come today is first', () => {
  const step = nextStep(programFixture(), dayFixture(), at(14));
  expect(step).toMatchObject({
    headline: 'Workout at 5:30 PM',
    reason: 'It’s worth 2 points and takes you to 6 today.',
  });
});

test('after its time has passed, the next one takes over', () => {
  expect(nextStep(programFixture(), dayFixture(), at(18))?.headline).toBe('Phone away by 10:00 PM');
});

test('with nothing left on the clock, the one worth most wins', () => {
  expect(nextStep(programFixture(), dayFixture(), at(23, 30))?.headline).toBe('Workout at 5:30 PM');
});

test('Later passes over a habit, but never hides the last one', () => {
  const program = programFixture();
  const day = dayFixture([1, 3, 4, 5, 6]);
  expect(nextStep(program, day, at(14), new Set([uuid(102)]))?.habit.name).toBe('Phone away');
  expect(nextStep(program, day, at(14), new Set([uuid(102), uuid(107)]))?.habit.name).toBe(
    'Workout',
  );
});

test('nothing to suggest once every habit is answered or resting', () => {
  expect(nextStep(programFixture(), dayFixture([1, 2, 3, 4, 5, 6, 7]), at(14))).toBeUndefined();
  const rest = dayFixture([]);
  rest.entries = rest.entries.map((entry) => ({ ...entry, is_rest_day: true }));
  expect(nextStep(programFixture(), rest, at(14))).toBeUndefined();
});
