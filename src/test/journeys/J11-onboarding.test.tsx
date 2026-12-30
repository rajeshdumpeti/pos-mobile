// J11 — Onboarding: learn how POS works, set it up, open Today. Closing never costs an answer.
import './support/mocks';
import {
  fireEvent,
  screen,
  settle,
  setupJourney,
  startApp,
  waitFor,
  type Journey,
} from './support/harness';

let journey: Journey;
afterEach(() => journey.restore());

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const page = (name: string) => screen.findByRole('header', { name }, { timeout: 8000 });
const steps = () => journey.state.onboarding.steps;
const more = (name: string) => press(`More, ${name}`);

test('J11: a new person takes the tour, sets POS up and opens Today', async () => {
  journey = await setupJourney({ onboardingRequired: true });
  startApp();
  await page('Your whole day in one app');
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  press('Let’s start');

  // The tour is only an example.
  await page('Start here every morning');
  fireEvent.press(screen.getByRole('checkbox', { name: /^Send the report/ }));
  expect(screen.getByText('Done. The next one moves up.')).toBeTruthy();
  press('Continue');
  await page('See where you have time');
  press('Free until 12. Add something');
  expect(screen.getByText('It’s in the plan.')).toBeTruthy();
  press('Continue');
  await page('No time to type? Say it');
  press('Play the voice example');
  await settle(1600);
  expect(screen.getByText('Call the bank')).toBeTruthy();
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);
  press('Set it up for me');

  // Nothing counts before it was touched.
  await page('A little about you');
  expect(screen.getAllByText('Not set')).toHaveLength(3);
  fireEvent.press(screen.getByRole('tab', { name: 'Kilograms, cm' }));
  more('Weight');
  expect(screen.getByText('71 kg')).toBeTruthy();
  press('Continue');

  await page('What is your goal?');
  press('Continue');
  expect(screen.getByText('Pick one, or tap Skip.')).toBeTruthy();
  fireEvent.press(screen.getByRole('radio', { name: 'Stay fit and healthy' }));
  press('Continue');

  await page('When does your day start and end?');
  press('Continue');

  await page('Journey, POS is ready');
  expect(screen.getByRole('button', { name: /71 kg/ })).toBeTruthy();
  // One line can be changed, and it comes straight back.
  press(/^Your goal/);
  await page('What is your goal?');
  fireEvent.press(screen.getByRole('radio', { name: 'Build muscle' }));
  press('Continue');
  await page('Journey, POS is ready');
  press('Open my day');
  expect(
    await screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 }),
  ).toBeTruthy();

  expect(journey.state.onboarding).toMatchObject({
    status: 'completed',
    unit: 'metric',
    about: {
      weight_grams: 71_000,
      main_goal: 'build_muscle',
      wake_minute: 420,
      sleep_minute: 1380,
    },
  });
  expect(journey.state.onboarding.about).not.toHaveProperty('height_mm');
  expect(journey.callsTo('POST', '/api/v1/onboarding/complete')).toHaveLength(1);
});

test('J11b: every page is kept on the server the moment it is finished', async () => {
  journey = await setupJourney({ onboardingRequired: true });
  startApp();
  await page('Your whole day in one app');
  press('Let’s start');
  await page('Start here every morning');
  press('Skip tour');
  await page('A little about you');
  more('Height');
  press('Continue');
  await page('What is your goal?');
  await waitFor(() => expect(steps()).toEqual(['welcome', 'today', 'plan', 'voice', 'body']));
  expect(journey.state.onboarding.about).toHaveProperty('height_mm');
});

test('J11e: opened again, also on another phone, it is the same page with the answers', async () => {
  journey = await setupJourney({ onboardingRequired: true });
  Object.assign(journey.state.onboarding, {
    status: 'in_progress',
    version: 4,
    steps: ['welcome', 'today', 'plan', 'voice', 'body'],
    about: { height_mm: 1803 },
    unit: 'metric',
    unitConfirmed: true,
  });
  startApp();
  await page('What is your goal?');
  press('Back');
  await page('A little about you');
  expect(screen.getByText('180 cm')).toBeTruthy();
  expect(screen.getAllByText('Not set')).toHaveLength(2);
});

test('J11c: without internet the answer stays, and the same tap saves it later', async () => {
  journey = await setupJourney({ onboardingRequired: true });
  journey.state.onboarding.steps = ['welcome', 'today', 'plan', 'voice'];
  startApp();
  await page('A little about you');
  more('Age');
  journey.state.offline = true;
  press('Continue');
  expect(await screen.findByText(/Not saved yet/)).toBeTruthy();
  expect(screen.getByText('31')).toBeTruthy();
  journey.state.offline = false;
  press('Try again');
  await page('What is your goal?');
  expect(journey.state.onboarding.about).toEqual({
    birth_year: new Date().getFullYear() - 31,
  });
});

test('J11d: everything can be skipped, and another phone in between changes nothing', async () => {
  journey = await setupJourney({ onboardingRequired: true });
  startApp();
  await page('Your whole day in one app');
  press('Let’s start');
  await page('Start here every morning');
  press('Skip tour');
  for (const name of [
    'A little about you',
    'What is your goal?',
    'When does your day start and end?',
  ]) {
    await page(name);
    press('Skip');
  }
  await page('Journey, POS is ready');
  await settle();
  journey.state.onboarding.version += 5;
  press('Open my day');
  expect(
    await screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 }),
  ).toBeTruthy();
  expect(journey.state.onboarding).toMatchObject({ unitConfirmed: true, about: {} });
});
