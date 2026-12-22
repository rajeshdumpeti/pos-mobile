// J7 — Voice: explainer → listen → review → AM/PM question → Add. The recognizer is faked.
import './support/mocks';
import { shiftDate } from './support/fakeApi';
import {
  act,
  fireEvent,
  screen,
  findMicInQuickLog,
  openQuickLog,
  settle,
  setupJourney,
  startApp,
  waitFor,
  type Journey,
} from './support/harness';
import { nativeModule, speech } from './support/voiceNative';

let journey: Journey;
afterEach(() => journey.restore());

test('J7: say a task, answer the AM/PM question, add it, see the confirmation', async () => {
  journey = await setupJourney();
  startApp();

  // The mic is there only because the build flag, the server flag and on-device speech are all on.
  fireEvent.press(await findMicInQuickLog());

  // First use: the explainer comes before anything is heard, and nothing starts yet.
  expect(await screen.findByRole('header', { name: 'Add a task by voice' })).toBeTruthy();
  expect(screen.getByText(/POS never records or keeps your audio/)).toBeTruthy();
  expect(nativeModule.requestPermissions).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Not now' })).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

  // The phone is asked to listen; once it reports it is listening the sheet says so.
  await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
  act(() => speech.listening());
  expect(await screen.findByRole('header', { name: 'Listening…' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();

  // The person speaks; the phone reports the words, then silence.
  act(() => {
    speech.partial('meeting tomorrow');
    speech.final('Meeting tomorrow at 3');
    speech.end('silence');
  });

  // Review: every value shown, and Add waits for the AM/PM answer.
  expect(await screen.findByRole('header', { name: 'Check before adding' })).toBeTruthy();
  expect(screen.getByDisplayValue('Meeting')).toBeTruthy();
  expect(screen.getByText('Which time do you mean?')).toBeTruthy();
  expect(screen.getByText('You said')).toBeTruthy();
  expect(screen.getByText(/Meeting tomorrow at 3/)).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Add to tomorrow' }).props.accessibilityState.disabled,
  ).toBe(true);
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Type it instead' })).toBeTruthy();
  expect(screen.getByRole('button', { name: '3 AM' })).toBeTruthy();

  fireEvent.press(screen.getByRole('button', { name: '3 PM' }));
  expect(screen.queryByText('Which time do you mean?')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Add to tomorrow' }).props.accessibilityState.disabled,
  ).toBe(false);
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);

  fireEvent.press(screen.getByRole('button', { name: 'Add to tomorrow' }));

  // Only after the server confirms: the sheet closes and a toast says where it went, with View.
  const tomorrow = shiftDate(journey.today(), 1);
  expect(await screen.findByText(/^Added to /, {}, { timeout: 5000 })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add to tomorrow' })).toBeNull();
  const created = journey.callsTo('POST', '/api/v1/plan/items');
  expect(created).toHaveLength(1);
  expect(created[0]!.body).toMatchObject({
    title: 'Meeting',
    scheduled_for_date: tomorrow,
    is_priority: false,
  });
  expect(
    new Date(String(created[0]!.body!.scheduled_start_at)).toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: '2-digit',
    }),
  ).toBe('3:00 PM');
  expect(created[0]!.headers['x-pos-entry-source']).toBe('voice');
  expect(created[0]!.headers['idempotency-key']).toBeTruthy();

  // View opens the new item.
  fireEvent.press(screen.getByRole('button', { name: 'View' }));
  expect(await screen.findByRole('header', { name: 'Meeting' })).toBeTruthy();
});

test('J7b: the mic is not shown when the server flag is off', async () => {
  journey = await setupJourney({ voiceEnabled: false });
  startApp();
  // Quick Log is the only place with a mic now: it shows Type it but no Say it.
  await openQuickLog();
  await screen.findByRole('button', { name: 'Create a plan item' }, { timeout: 8000 });
  await settle(200);
  expect(screen.queryByRole('button', { name: 'Add by voice' })).toBeNull();
});

test('J7c: Cancel while listening closes the sheet and saves nothing', async () => {
  journey = await setupJourney();
  startApp();
  fireEvent.press(await findMicInQuickLog());
  fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
  act(() => speech.listening());
  await screen.findByRole('header', { name: 'Listening…' });
  fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
  await settle(50);
  expect(screen.queryByRole('header', { name: 'Listening…' })).toBeNull();
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);
});
