import type { Exercise } from './exercises';
import { heardNothing, soundsLikeTraining, understand, type Said } from './say';

const mine: Exercise[] = [
  { key: 'own_1', name: 'Zottman curl', area: 'other', measure: 'load_reps', needs: 'anywhere' },
];
const hear = (words: string, now = 8 * 60 + 10) =>
  understand(words, {
    sessions: [
      { id: 'push', name: 'Push' },
      { id: 'pull', name: 'Pull' },
      { id: 'legs', name: 'Legs' },
      { id: 'upper', name: 'Upper body' },
    ],
    mine,
    here: ['side_raise'],
    now,
  });
/** "bench_press 3x10 40kg", a question as "a|b", and a new name in quotes. */
const short = (said: Said) => [
  ...said.exercises.map((one) =>
    [
      one.choices.map((choice) => choice.key).join('|'),
      one.name && `"${one.name}"`,
      (one.sets || one.amount) &&
        `${one.sets ?? '?'}x${one.amounts?.join('/') ?? one.amount ?? '?'}${one.counted?.[0] ?? ''}`,
      one.load && `${one.load.value}${one.load.unit ?? ''}`,
    ]
      .filter(Boolean)
      .join(' '),
  ),
  ...[said.sessionId, said.time, said.part, said.cannot].filter(Boolean),
];

test.each<[string, ...string[]]>([
  // His own words.
  [
    'Dumbbell 20 kgs, 10 reps each, 3 sets',
    'side_raise|biceps_curl|dumbbell_press|dumbbell_row 3x10 20kg',
  ],
  ['dumbbell curl 20 lbs 10 reps each three sets', 'biceps_curl 3x10 20lb'],
  [
    'Today evening gym, we need to do bench press 40 kg 3 sets of 10',
    'bench_press 3x10 40kg',
    'evening',
  ],
  // When
  ['Gym this evening', 'evening'],
  ['I will go at 7 pm', '19:00'],
  ['go at 5', '17:00'],
  ['legs at 9', 'legs', '09:00'],
  ['after the office at 6:30 push', 'push', '18:30'],
  ['tomorrow morning at 6 pull day', 'pull', '06:00'],
  ['not today', 'otherDay'],
  ['gym at 25'],
  ['Only 20 minutes today', 'shorter'],
  // Which workout
  ['Legs today, not push', 'legs'],
  ['Not push, legs today at 6', 'legs', '18:00'],
  ['upper body tonight', 'upper', 'evening'],
  ['leg day', 'legs'],
  // Exercises
  [
    'bench 45 kilos 3 by 8 and squats 60 kg three sets of ten',
    'bench_press 3x8 45kg',
    'squat 3x10 60kg',
  ],
  ['bench 3x10 60kg', 'bench_press 3x10 60kg'],
  ['squats 5 x 5 at 100 kg', 'squat 5x5 100kg'],
  ['3 sets of 10 squats at 60 kg', 'squat 3x10 60kg'],
  ['bench press 100, 3 sets of 10', 'bench_press 3x10 100'],
  [
    'bench press 40 kg 10 reps 3 sets dumbbell curl 10 kg 12 reps 3 sets',
    'bench_press 3x10 40kg',
    'biceps_curl 3x12 10kg',
  ],
  ['shoulder press 30 pounds 12, 10 and 8 reps', 'shoulder_press 3x12/10/8 30lb'],
  ['squat one hundred and twenty five pounds five sets of five', 'squat 5x5 125lb'],
  ['plank 60 seconds 3 sets', 'plank 3x60s'],
  ['run 20 minutes', 'easy_run ?x20m'],
  ['walk 6,000 steps', 'walk_steps ?x6000s'],
  ['I want to do five thousand steps', 'walk_steps ?x5000s'],
  ['10 step ups'],
  ['10 push ups', 'push_up ?x10'],
  ['one arm dumbbell row 14 kg 3 sets of 10', 'dumbbell_row 3x10 14kg'],
  ['leg curl and leg press', 'leg_curl', 'leg_press'],
  ['Add triceps', 'triceps_pushdown|chair_dip'],
  ['zottman curls', 'own_1'],
  ['zottman curl 8 kg 3 sets of 10', 'own_1 3x10 8kg'],
  // Not known: a question or a new one, never the nearest guess.
  ['hammer curl 25 pounds 3 sets of 10', 'biceps_curl "Hammer curl" 3x10 25lb'],
  ['deadlift 80 kg 3 sets of 5', 'romanian_deadlift "Deadlift" 3x5 80kg'],
  ['face pull 15 kg 3 sets of 12', '"Face pull" 3x12 15kg'],
  ['push day at 7, face pulls 15 kg 3 sets of 12', '"Face pulls" 3x12 15kg', 'push', '19:00'],
  ['bench 45 kilos 3 by 8 and pull ups 3 sets of 8', 'bench_press 3x8 45kg', '"Pull ups" 3x8'],
  // Numbers nobody means
  ['bench 9000 kg 90 sets of 10', 'bench_press ?x10'],
  ['hello how are you'],
])('%s', (words, ...expected) => {
  expect(short(hear(words))).toEqual(expected);
});

test('"at 6" is this evening once the morning is over', () => {
  expect(hear('gym at 6', 5 * 60).time).toBe('06:00');
  expect(hear('gym at 6', 7 * 60).time).toBe('18:00');
  expect(hear('gym at 6 in the morning', 9 * 60).time).toBe('06:00');
});

test('tomorrow is another day: all its hours are left, and "at 6" is a question', () => {
  expect(hear('gym tomorrow at 7 am', 20 * 60)).toMatchObject({ day: 'tomorrow', time: '07:00' });
  expect(hear('gym tomorrow at 6')).toMatchObject({ day: 'tomorrow', times: ['06:00', '18:00'] });
  expect(hear('gym tomorrow at 6').time).toBeUndefined();
  expect(hear('legs today')).toMatchObject({ day: 'today', sessionId: 'legs' });
});

test('same as last time, in a few ways', () => {
  for (const words of ['Same as last week', 'the same as last time', 'same weights as last Monday'])
    expect(hear(words)).toMatchObject({ same: true, exercises: [] });
  expect(hear('squat 50 kg 3 sets of 10').same).toBeUndefined();
});

test('nothing useful is nothing, and a chore never sounds like training', () => {
  expect(heardNothing(hear('hello how are you'))).toBe(true);
  expect(heardNothing(hear('Gym this evening'))).toBe(false);
  for (const chore of [
    'Buy 2 bottles of milk',
    'Call the bank at 3',
    'Buy 2 kg rice',
    'Press release',
  ])
    expect(soundsLikeTraining(hear(chore))).toBe(false);
  expect(soundsLikeTraining(hear('Dumbbell 20 kg 10 reps each 3 sets'))).toBe(true);
});

test('broken and very long words never throw', () => {
  for (const words of ['', '   ', '((( bench \\d+ ***', 'at at at 6 6 6', 'set '.repeat(2_000)])
    expect(() => hear(words)).not.toThrow();
});
