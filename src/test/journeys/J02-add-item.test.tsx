// J2 — Add an item by hand: title, time, priority.
import './support/mocks';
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

test('J2: add an item with a title, a start time and priority from Today', async () => {
  journey = await setupJourney();
  startApp();

  fireEvent.press(await screen.findByRole('button', { name: 'Add plan item' }, { timeout: 8000 }));
  expect(await screen.findByRole('header', { name: 'Create plan item' })).toBeTruthy();

  // Nothing is saved until the form is valid: an empty title is refused with a message.
  fireEvent.press(screen.getByRole('button', { name: 'Create plan item' }));
  expect(await screen.findByText(/Add a title \(up to 200 characters\)\./)).toBeTruthy();
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);

  fireEvent.changeText(screen.getByLabelText('Title'), 'Buy groceries');

  // Time: schedule it, then choose 6:30 PM in the picker.
  fireEvent.press(screen.getByRole('checkbox', { name: 'Schedule a time' }));
  fireEvent.press(screen.getByRole('button', { name: /^Start time, / }));
  fireEvent.changeText(await screen.findByLabelText('Hour'), '6');
  fireEvent.changeText(screen.getByLabelText('Minute'), '30');
  fireEvent.press(screen.getByRole('button', { name: 'PM' }));
  fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  expect(await screen.findByRole('button', { name: 'Start time, 6:30 PM' })).toBeTruthy();

  fireEvent.press(screen.getByRole('checkbox', { name: 'Mark as a priority' }));
  fireEvent.press(screen.getByRole('button', { name: 'Create plan item' }));

  // The saved item opens on its detail page.
  expect(
    await screen.findByRole('header', { name: 'Buy groceries' }, { timeout: 5000 }),
  ).toBeTruthy();
  expect(screen.getByText('Priority')).toBeTruthy();

  const created = journey.callsTo('POST', '/api/v1/plan/items');
  expect(created).toHaveLength(1);
  expect(created[0]!.body).toMatchObject({
    title: 'Buy groceries',
    is_priority: true,
    timezone: 'America/New_York',
    scheduled_for_date: journey.today(),
  });
  expect(
    new Date(String(created[0]!.body!.scheduled_start_at)).toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: '2-digit',
    }),
  ).toBe('6:30 PM');
  // A key makes the create safe to retry.
  expect(created[0]!.headers['idempotency-key']).toBeTruthy();

  // Back on Today the new item is listed.
  fireEvent.press(screen.getByRole('button', { name: 'Back from Plan item' }));
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: /^View Buy groceries/ }).length).toBeGreaterThan(
      0,
    ),
  );
});
