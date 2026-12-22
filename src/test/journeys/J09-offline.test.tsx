// J9 — Offline: a banner, voice still listens, Add is blocked until the phone is back online.
import './support/mocks';
import {
  act,
  fireEvent,
  findMicInQuickLog,
  openQuickLog,
  screen,
  settle,
  setupJourney,
  startApp,
  waitFor,
  type Journey,
} from './support/harness';
import { network } from './support/network';
import { nativeModule, speech } from './support/voiceNative';

let journey: Journey;
afterEach(() => journey.restore());

test('J9: offline shows a banner; voice still listens; Add waits for the connection', async () => {
  journey = await setupJourney({ items: [{ title: 'Already planned' }] });
  startApp();
  await screen.findAllByRole('button', { name: /^View Already planned/ }, { timeout: 8000 });

  // The phone loses its connection. Today keeps what it knew and says so.
  journey.state.offline = true;
  act(() => network.set(false));
  expect(
    await screen.findByText('Offline · showing previously confirmed information'),
  ).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /^View Already planned/ }).length).toBeGreaterThan(
    0,
  );

  // Voice works without a network: the mic is still in Quick Log, and it listens and understands
  // on the device.
  fireEvent.press(await findMicInQuickLog());
  fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
  act(() => speech.listening());
  expect(await screen.findByRole('header', { name: 'Listening…' })).toBeTruthy();
  act(() => {
    speech.final('Call the bank tomorrow at 10 am');
    speech.end('silence');
  });
  expect(await screen.findByRole('header', { name: 'Check before adding' })).toBeTruthy();
  expect(screen.getByDisplayValue('Call the bank')).toBeTruthy();

  // But adding is blocked, with a plain reason, and nothing is sent.
  fireEvent.press(screen.getByRole('button', { name: /^Add to / }));
  expect(await screen.findByText('You’re offline. Reconnect, then tap Add.')).toBeTruthy();
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);
  expect(screen.getByDisplayValue('Call the bank')).toBeTruthy();

  // Back online, the same card can be added.
  journey.state.offline = false;
  act(() => network.set(true));
  await settle(50);
  fireEvent.press(screen.getByRole('button', { name: /^Add to / }));
  expect(await screen.findByText(/^Added to /, {}, { timeout: 5000 })).toBeTruthy();
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(1);
});

test('J9b: the manual form keeps the draft and will not send while offline', async () => {
  journey = await setupJourney();
  startApp();
  await openQuickLog();
  fireEvent.press(await screen.findByRole('button', { name: 'Create a plan item' }));
  await screen.findByRole('header', { name: 'New item' });
  fireEvent.changeText(screen.getByLabelText('What do you want to do?'), 'Written offline');
  journey.state.offline = true;
  act(() => network.set(false));
  expect(await screen.findByText(/You’re offline\. Your draft is kept here/)).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Add to today' }).props.accessibilityState.disabled,
  ).toBe(true);
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);
  expect(screen.getByDisplayValue('Written offline')).toBeTruthy();
});
