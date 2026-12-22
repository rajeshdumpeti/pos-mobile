// J1 — Sign in, land on Today.
import './support/mocks';
import { TEST_EMAIL, TEST_PASSWORD } from './support/fakeApi';
import {
  fireEvent,
  screen,
  setupJourney,
  startApp,
  waitFor,
  type Journey,
} from './support/harness';

let journey: Journey;
afterEach(() => journey.restore());

test('J1: a signed-out person signs in with email and lands on Today', async () => {
  journey = await setupJourney({ signedIn: false });
  startApp();

  // Welcome → email sign-in.
  fireEvent.press(await screen.findByRole('button', { name: 'Continue with Email' }));
  expect(await screen.findByRole('header', { name: 'Sign In' })).toBeTruthy();

  // Sign In stays unavailable until the form is valid.
  expect(screen.getByRole('button', { name: 'Sign In' }).props.accessibilityState.disabled).toBe(
    true,
  );
  fireEvent.changeText(screen.getByLabelText('Email'), TEST_EMAIL);
  fireEvent.changeText(screen.getByLabelText('Password'), TEST_PASSWORD);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Sign In' }).props.accessibilityState.disabled).toBe(
      false,
    ),
  );
  fireEvent.press(screen.getByRole('button', { name: 'Sign In' }));

  // Today opens: the shell controls and the way to add an item are there.
  expect(
    await screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 }),
  ).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Open Quick Log' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Today', selected: true })).toBeTruthy();

  const signIn = journey.callsTo('POST', '/api/v1/auth/sessions');
  expect(signIn).toHaveLength(1);
  expect(signIn[0]!.body).toEqual({ email: TEST_EMAIL, password: TEST_PASSWORD });
  await waitFor(() => expect(journey.callsTo('GET', '/api/v1/today').length).toBeGreaterThan(0));
});

test('J1b: a wrong password shows an error and stays on Sign In', async () => {
  journey = await setupJourney({ signedIn: false });
  startApp();
  fireEvent.press(await screen.findByRole('button', { name: 'Continue with Email' }));
  fireEvent.changeText(await screen.findByLabelText('Email'), TEST_EMAIL);
  fireEvent.changeText(screen.getByLabelText('Password'), 'not the password at all');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Sign In' }).props.accessibilityState.disabled).toBe(
      false,
    ),
  );
  fireEvent.press(screen.getByRole('button', { name: 'Sign In' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Sign In' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Open Profile' })).toBeNull();
});
