import { planFixture, uuid } from '../testFixtures';
import {
  aboutMinutes,
  changeUnit,
  draftFromPlan,
  exerciseProblem,
  nextSessionName,
  planBody,
  planProblem,
  toggleWeekday,
} from './draft';
import {
  bodyShare,
  exercises,
  findExercise,
  ownExercise,
  searchExercises,
  startLoad,
} from './exercises';
import { commonPlans, goalFrom, makePlan, ownPlan, questions, type Answers } from './planMaker';
import { loadLabel, shownLoad, toGrams, weightUnitFor } from './units';

const goals = questions[0].options.map((option) => option.value);
const days = questions[1].options.map((option) => option.value);
const places = questions[2].options.map((option) => option.value);
const levels = questions[3].options.map((option) => option.value);
const everyAnswer: Answers[] = goals.flatMap((goal) =>
  days.flatMap((day) =>
    places.flatMap((place) => levels.map((experience) => ({ goal, days: day, place, experience }))),
  ),
);

describe('the coach’s plan', () => {
  it('is complete, valid and doable for every possible answer', () => {
    expect(everyAnswer).toHaveLength(144);
    for (const answers of everyAnswer)
      for (const unit of ['kg', 'lb'] as const) {
        const plan = makePlan(answers, unit);
        expect(planProblem(plan)).toBeUndefined();
        expect(plan.weekdays).toHaveLength(answers.days);
        for (const session of plan.sessions) {
          const keys = session.exercises.map((exercise) => exercise.key);
          expect(new Set(keys).size).toBe(keys.length);
          for (const exercise of session.exercises) {
            expect(exerciseProblem(exercise)).toBeUndefined();
            const needs = findExercise(exercise.key)!.needs;
            if (answers.place === 'anywhere') expect(needs).toBe('anywhere');
            if (answers.place === 'home') expect(needs).not.toBe('gym');
          }
        }
      }
  });

  it('starts new people at half the weight', () => {
    const plan = (experience: Answers['experience']) =>
      makePlan({ goal: 'build_muscle', days: 3, place: 'gym', experience }, 'kg').sessions[0]!
        .exercises[0]!;
    expect(plan('new')).toMatchObject({ key: 'bench_press', loadGrams: 20_000, target: 12 });
    expect(plan('some').loadGrams).toBe(40_000);
    expect(plan('regular').loadGrams).toBe(50_000);
  });

  it('offers common plans to people who already train', () => {
    for (const { code } of commonPlans) {
      const plan = ownPlan(code, 'kg');
      expect(plan.source).toBe('own');
      if (code === 'empty')
        expect(planProblem(plan)).toBe('Add an exercise to Workout A, or remove it.');
      else expect(planProblem(plan)).toBeUndefined();
    }
  });
});

describe('the plan draft', () => {
  it('names the first problem', () => {
    const plan = ownPlan('full_body', 'kg');
    expect(planProblem({ ...plan, weekdays: [] })).toBe('Choose at least one training day.');
    expect(planProblem({ ...plan, sessions: [] })).toBe('Add at least one workout.');
    expect(planProblem({ ...plan, sessions: [{ ...plan.sessions[0]!, name: ' ' }] })).toBe(
      'Give every workout a name.',
    );
  });

  it('sends what was kept with its ID, and new IDs are the server’s job', () => {
    const draft = draftFromPlan(planFixture());
    const body = planBody(draft, 'America/New_York');
    expect(body).toMatchObject({ expected_version: 1, start_over: false, weekdays: [1, 3, 5] });
    expect(body.sessions.map((session) => session.id)).toEqual([uuid(11), uuid(12), uuid(13)]);
    const again = planBody({ ...draft, mode: 'again' }, 'America/New_York');
    expect(again.start_over).toBe(true);
    expect(again.sessions.every((session) => !('id' in session))).toBe(true);
  });

  it('changes only the coach’s guesses to round numbers in the other unit', () => {
    const draft = ownPlan('full_body', 'kg');
    const [guess, typed] = draft.sessions[0]!.exercises;
    draft.sessions[0]!.exercises = [guess!, { ...typed!, loadGrams: 33_000, isGuess: false }];
    const [press, kept] = changeUnit(draft, 'lb').sessions[0]!.exercises;
    expect(shownLoad(press!.loadGrams!, 'lb') % 5).toBe(0);
    expect(kept!.loadGrams).toBe(33_000);
  });

  it('helps with names, days and time', () => {
    const plan = ownPlan('empty', 'kg');
    expect(nextSessionName(plan.sessions)).toBe('Workout B');
    expect(toggleWeekday([1, 5], 3)).toEqual([1, 3, 5]);
    expect(toggleWeekday([1, 3, 5], 3)).toEqual([1, 5]);
    expect(aboutMinutes(ownPlan('push_pull_legs', 'kg').sessions[0]!.exercises)).toBe(30);
  });
});

describe('exercises', () => {
  it('has safe, unique keys', () => {
    const keys = exercises.map((exercise) => exercise.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key).toMatch(/^[a-z][a-z0-9_]{0,63}$/);
    expect(ownExercise(' Cable fly ', uuid(5))).toMatchObject({ name: 'Cable fly', area: 'other' });
    expect(ownExercise('X', uuid(5)).key).toMatch(/^own_[0-9a-f]{32}$/);
  });

  it('finds by part of a name or by the part of the body', () => {
    const found = (text: string) => searchExercises(text).map((exercise) => exercise.name);
    expect(found('press chest')).toContain('Bench press');
    expect(found('push up')).toEqual(['Push-up', 'Pike push-up']);
    expect(found('zzz')).toEqual([]);
    expect(searchExercises('', 'core').map((exercise) => exercise.key)).toEqual([
      'plank',
      'crunch',
    ]);
    expect(startLoad('push_up', 'some', 'kg')).toBeNull();
  });
});

describe('units', () => {
  it('reads back exactly what was typed', () => {
    for (let pounds = 2.5; pounds <= 1000; pounds += 2.5)
      expect(shownLoad(toGrams(pounds, 'lb'), 'lb')).toBe(pounds);
    for (let kilos = 0.5; kilos <= 500; kilos += 0.5)
      expect(shownLoad(toGrams(kilos, 'kg'), 'kg')).toBe(kilos);
    expect(loadLabel(42_500, 'kg')).toBe('42.5 kg');
  });

  it.each([
    ['en-US', 'lb'],
    ['en-GB', 'kg'],
    ['en-IN', 'kg'],
    ['es-Latn-US', 'lb'],
    [undefined, 'kg'],
  ])('guesses the unit for %s', (locale, unit) => expect(weightUnitFor(locale)).toBe(unit));
});

describe('what was told in onboarding', () => {
  test('a lighter or an older person starts lighter, and nobody starts heavier', () => {
    expect(bodyShare(undefined, 2026)).toBe(1);
    expect(bodyShare({ weight_grams: 120_000, birth_year: 1996 }, 2026)).toBe(1);
    expect(bodyShare({ weight_grams: 56_000 }, 2026)).toBe(0.8);
    expect(bodyShare({ birth_year: 1960 }, 2026)).toBe(0.8);
    expect(bodyShare({ weight_grams: 30_000, birth_year: 1940 }, 2026)).toBe(0.5);
    expect(startLoad('bench_press', 'some', 'kg', 0.8)).toBe(32_500);
    expect(startLoad('push_up', 'some', 'kg', 0.8)).toBeNull();
  });
  test('the plan uses it, and the goal is known', () => {
    const answers: Answers = {
      goal: 'build_muscle',
      days: 3,
      place: 'gym',
      experience: 'some',
    };
    const loads = (body?: number) =>
      makePlan(answers, 'kg', body).sessions[0]!.exercises.map((one) => one.loadGrams);
    expect(loads()[0]).toBe(40_000);
    expect(loads(0.8)[0]).toBe(32_500);
    expect(goalFrom('stay_fit')).toBe('stay_healthy');
    expect(goalFrom('get_more_done')).toBeUndefined();
    expect(goalFrom(null)).toBeUndefined();
  });
});
