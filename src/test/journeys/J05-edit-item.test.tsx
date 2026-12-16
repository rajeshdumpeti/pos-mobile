// J5 — Open an item, edit it, save. (J6, delete, is not built: see the note at the end.)
import './support/mocks';
import { fireEvent, screen, setupJourney, startApp, type Journey } from './support/harness';

let journey: Journey;
afterEach(() => journey.restore());

test('J5: open an item, change its title and priority, save, see the change', async () => {
  journey = await setupJourney({ items: [{ title: 'Prepare report', is_priority: false }] });
  startApp();

  fireEvent.press(
    (await screen.findAllByRole('button', { name: /^View Prepare report/ }, { timeout: 8000 }))[0]!,
  );
  expect(await screen.findByRole('header', { name: 'Prepare report' })).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Edit' }));

  // The form opens with what is saved.
  expect(await screen.findByRole('header', { name: 'Edit plan item' })).toBeTruthy();
  const title = await screen.findByDisplayValue('Prepare report');
  fireEvent.changeText(title, 'Prepare quarterly report');
  fireEvent.press(screen.getByRole('checkbox', { name: 'Mark as a priority' }));
  fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

  // Back on the item, showing the saved values.
  expect(await screen.findByRole('header', { name: 'Prepare quarterly report' })).toBeTruthy();
  expect(screen.getByText('Priority')).toBeTruthy();
  const updates = journey.calls.filter((c) => c.method === 'PATCH');
  expect(updates).toHaveLength(1);
  expect(updates[0]!.body).toMatchObject({
    title: 'Prepare quarterly report',
    is_priority: true,
    expected_version: 1,
  });
});

test('J5b: leaving the edit form without saving changes nothing', async () => {
  journey = await setupJourney({ items: [{ title: 'Keep me' }] });
  startApp();
  fireEvent.press(
    (await screen.findAllByRole('button', { name: /^View Keep me/ }, { timeout: 8000 }))[0]!,
  );
  fireEvent.press(await screen.findByRole('button', { name: 'Edit' }));
  fireEvent.changeText(await screen.findByDisplayValue('Keep me'), 'Changed my mind');
  fireEvent.press(screen.getByRole('button', { name: 'Back from Edit plan item' }));
  expect(await screen.findByRole('header', { name: 'Keep me' })).toBeTruthy();
  expect(journey.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
});
