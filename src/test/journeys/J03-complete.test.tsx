// J3 — Complete an item. The brief also names "Undo"; the app has no undo today (see J3b).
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

test('J3: open an item from Today, complete it, and see it as done', async () => {
  journey = await setupJourney({ items: [{ title: 'Write report' }] });
  startApp();

  fireEvent.press(
    (await screen.findAllByRole('button', { name: /^View Write report/ }, { timeout: 8000 }))[0]!,
  );
  expect(await screen.findByRole('header', { name: 'Write report' })).toBeTruthy();
  // The "Planned" pill is gone (UI-M1): a planned item is one that is not completed yet.
  expect(screen.queryByText('This completion is confirmed.')).toBeNull();
  expect(screen.getByRole('button', { name: 'Mark as done' })).toBeTruthy();

  fireEvent.press(screen.getByRole('button', { name: 'Mark as done' }));

  // Confirmed by the server: the page says Completed and the action is gone.
  expect(await screen.findByText('This completion is confirmed.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Mark as done' })).toBeNull();
  const completes = journey.calls.filter((c) => /\/complete$/.test(c.path));
  expect(completes).toHaveLength(1);
  expect(completes[0]!.body).toEqual({ expected_version: 1 });

  // Today now counts it.
  fireEvent.press(screen.getByRole('button', { name: 'Back from Item' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'View score breakdown, 100 percent' })).toBeTruthy(),
  );
  expect(screen.getByText('1 of 1 plan items completed')).toBeTruthy();
});

// The app has no way to undo a completion: no control, no screen text, and no API operation
// (the contract has only create, get, update and complete). Not invented here. When an Undo is
// designed and built, replace this with a real journey.
// Founder decision (RD-M0): do not build in the redesign. PLAN-M1 (after redesign, before beta).
test.todo('J3b: undo a completion (PLAN-M1, after redesign, before beta)');
