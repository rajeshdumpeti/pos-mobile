// J8 — Voice: "Type it instead" opens the normal form with what was understood.
import './support/mocks';
import { shiftDate } from './support/fakeApi';
import {
  act,
  fireEvent,
  screen,
  setupJourney,
  startApp,
  waitFor,
  type Journey,
} from './support/harness';
import { nativeModule, speech } from './support/voiceNative';

let journey: Journey;
afterEach(() => journey.restore());

async function hear(text: string) {
  fireEvent.press(await screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 }));
  fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
  act(() => speech.listening());
  await screen.findByRole('header', { name: 'Listening…' });
  act(() => {
    speech.final(text);
    speech.end('silence');
  });
}

test('J8: from the review card, Type it instead fills the form with title, day and time', async () => {
  journey = await setupJourney();
  startApp();
  await hear('Workout tomorrow at 7 am');
  fireEvent.press(await screen.findByRole('button', { name: 'Type it instead' }));

  // The ordinary create form, already filled in. Nothing was saved by voice.
  expect(await screen.findByRole('header', { name: 'Create plan item' })).toBeTruthy();
  expect(screen.getByDisplayValue('Workout')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Start time, 7:00 AM' })).toBeTruthy();
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);

  // Saving it is the normal manual create.
  fireEvent.press(screen.getByRole('button', { name: 'Create plan item' }));
  expect(await screen.findByRole('header', { name: 'Workout' }, { timeout: 5000 })).toBeTruthy();
  const created = journey.callsTo('POST', '/api/v1/plan/items');
  expect(created).toHaveLength(1);
  expect(created[0]!.body).toMatchObject({
    title: 'Workout',
    scheduled_for_date: shiftDate(journey.today(), 1),
  });
  expect(created[0]!.headers['x-pos-entry-source']).toBe('manual');
});

test('J8b: when voice cannot take the request, Type it instead keeps what was said as the title', async () => {
  journey = await setupJourney();
  startApp();
  await hear('Gym at 7 and dentist at 3');
  expect(await screen.findByText('One task at a time for now.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Type it instead' }));
  expect(await screen.findByRole('header', { name: 'Create plan item' })).toBeTruthy();
  expect(screen.getByDisplayValue('Gym at 7 and dentist at 3')).toBeTruthy();
});
