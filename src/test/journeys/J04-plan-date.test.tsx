// J4 — Plan: pick another date, add an item to it.
import './support/mocks';
import { shiftDate } from './support/fakeApi';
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

const fullDate = (date: string) =>
  new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', dateStyle: 'full' }).format(
    new Date(`${date}T12:00:00Z`),
  );

test('J4: choose another day on Plan and add an item to that day', async () => {
  journey = await setupJourney({
    items: [{ title: 'Already today' }],
  });
  startApp();
  const today = journey.today();
  // A neighbour in the same month, so the calendar does not need to change month.
  const target = Number(today.slice(8)) < 28 ? shiftDate(today, 1) : shiftDate(today, -1);
  journey.addItem({ title: 'Already there', scheduled_for_date: target });

  fireEvent.press(await screen.findByRole('tab', { name: 'Plan' }, { timeout: 8000 }));
  expect(await screen.findByRole('button', { name: `Choose Plan date, ${today}` })).toBeTruthy();
  expect(await screen.findByRole('button', { name: /^View Already today/ })).toBeTruthy();

  // Pick the other day in the calendar.
  fireEvent.press(screen.getByRole('button', { name: `Choose Plan date, ${today}` }));
  fireEvent.press(await screen.findByRole('button', { name: fullDate(target) }));
  fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  expect(await screen.findByRole('button', { name: `Choose Plan date, ${target}` })).toBeTruthy();
  expect(await screen.findByRole('button', { name: /^View Already there/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^View Already today/ })).toBeNull();

  // Add to the selected day: the form opens on that date.
  fireEvent.press(screen.getByRole('button', { name: 'Add plan item' }));
  expect(await screen.findByRole('header', { name: 'New item' })).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('What do you want to do?'), 'Plan the trip');
  // The button names the chosen day (tomorrow or yesterday here).
  fireEvent.press(screen.getByRole('button', { name: /^Add to / }));

  // Back on Plan, still on that day, with the new item listed.
  expect(
    await screen.findByRole('button', { name: /^View Plan the trip/ }, { timeout: 5000 }),
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: `Choose Plan date, ${target}` })).toBeTruthy();
  const created = journey.callsTo('POST', '/api/v1/plan/items');
  expect(created).toHaveLength(1);
  expect(created[0]!.body).toMatchObject({ title: 'Plan the trip', scheduled_for_date: target });
  expect(
    journey.callsTo('GET', '/api/v1/plan').some((c) => c.query.get('selected_date') === target),
  ).toBe(true);
});

test('J4b: the next and previous day buttons move one calendar day', async () => {
  journey = await setupJourney();
  startApp();
  const today = journey.today();
  fireEvent.press(await screen.findByRole('tab', { name: 'Plan' }, { timeout: 8000 }));
  fireEvent.press(await screen.findByRole('button', { name: 'Next calendar day' }));
  expect(
    await screen.findByRole('button', { name: `Choose Plan date, ${shiftDate(today, 1)}` }),
  ).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Previous calendar day' }));
  fireEvent.press(screen.getByRole('button', { name: 'Previous calendar day' }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: `Choose Plan date, ${shiftDate(today, -1)}` }),
    ).toBeTruthy(),
  );
  fireEvent.press(screen.getByRole('button', { name: 'Today' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: `Choose Plan date, ${today}` })).toBeTruthy(),
  );
});
