// J11 — Onboarding: life areas → units → currency → complete → Today.
import './support/mocks';
import { fireEvent, screen, setupJourney, startApp, type Journey } from './support/harness';

let journey: Journey;
afterEach(() => journey.restore());

const next = () => fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

test('J11: a new account chooses life areas, units and currency, then enters POS', async () => {
  journey = await setupJourney({ onboardingRequired: true });
  startApp();

  // Two introduction screens change nothing on the server.
  expect(
    await screen.findByRole('header', { name: 'The POS Promise' }, { timeout: 8000 }),
  ).toBeTruthy();
  expect(screen.getByRole('progressbar', { name: 'Step 1 of 8' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  next();
  expect(await screen.findByRole('header', { name: 'How POS Works' })).toBeTruthy();
  next();

  // Life areas: Continue stays off until one is chosen.
  expect(await screen.findByRole('header', { name: 'What do you want to improve?' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Continue' }).props.accessibilityState.disabled).toBe(
    true,
  );
  fireEvent.press(screen.getByRole('checkbox', { name: /^Health/ }));
  fireEvent.press(screen.getByRole('checkbox', { name: /^Sleep/ }));
  expect(screen.getByRole('checkbox', { name: /^Health/ }).props.accessibilityState.checked).toBe(
    true,
  );
  next();

  // Connections are optional: skip.
  expect(await screen.findByRole('header', { name: 'Connect your life' })).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));

  // Units and currency must both be confirmed.
  expect(await screen.findByRole('header', { name: 'Your goals' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Continue' }).props.accessibilityState.disabled).toBe(
    true,
  );
  fireEvent.press(screen.getByRole('button', { name: 'Metric' }));
  expect(screen.getByRole('button', { name: 'Continue' }).props.accessibilityState.disabled).toBe(
    true,
  );
  fireEvent.press(screen.getByRole('button', { name: 'USD' }));
  expect(screen.getByRole('button', { name: 'Metric' }).props.accessibilityState.selected).toBe(
    true,
  );
  expect(screen.getByRole('button', { name: 'Continue' }).props.accessibilityState.disabled).toBe(
    false,
  );
  next();

  // Notifications step: information only, no device prompt. Skip.
  expect(
    await screen.findByRole('header', { name: 'Smart notifications that work for you' }),
  ).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));

  expect(await screen.findByRole('header', { name: 'Meet POS Intelligence' })).toBeTruthy();
  next();

  // Last step, then Today.
  expect(await screen.findByRole('header', { name: 'You’re Ready' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Enter POS' }));
  expect(
    await screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 }),
  ).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Open Quick Log' })).toBeTruthy();

  // What the server was told.
  const patches = journey.calls.filter(
    (c) => c.method === 'PATCH' && c.path === '/api/v1/onboarding',
  );
  expect(
    patches.map((c) =>
      Object.keys(c.body!)
        .filter((k) => k !== 'expected_version')
        .sort(),
    ),
  ).toEqual([
    ['priority_life_areas'],
    ['integration_preferences'],
    ['currency', 'currency_confirmed', 'unit_system', 'unit_system_confirmed'],
    ['notification_preferences'],
  ]);
  expect(patches[0]!.body!.priority_life_areas).toEqual(['health', 'sleep']);
  expect(patches[2]!.body).toMatchObject({
    unit_system: 'metric',
    unit_system_confirmed: true,
    currency: 'USD',
    currency_confirmed: true,
  });
  expect(journey.callsTo('POST', '/api/v1/onboarding/complete')).toHaveLength(1);
});

test('J11b: Back returns to the previous step', async () => {
  journey = await setupJourney({ onboardingRequired: true });
  startApp();
  await screen.findByRole('header', { name: 'The POS Promise' }, { timeout: 8000 });
  next();
  await screen.findByRole('header', { name: 'How POS Works' });
  fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('header', { name: 'The POS Promise' })).toBeTruthy();
});
