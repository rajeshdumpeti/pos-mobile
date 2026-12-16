// J10 — Notifications: open the inbox, read one, open its item, mark all read.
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

function seed() {
  const target = {
    id: '40000000-0000-4000-8000-000000000001',
    title: 'Dentist visit',
  };
  return {
    items: [target],
    notifications: [
      {
        title: 'Dentist visit starts soon',
        message: 'Your scheduled item starts soon.',
        source: 'plan' as const,
        navigation: {
          state: 'available',
          action: 'plan_item.view',
          selected_date: undefined as string | undefined,
          plan_item_id: target.id,
        },
      },
      {
        title: 'Items remaining today',
        message: 'You still have items to do.',
        source: 'today' as const,
        category: 'attention' as const,
        event_type: 'today.items_remaining' as const,
        navigation: { state: 'unavailable', action: null, selected_date: null, plan_item_id: null },
      },
    ],
  };
}

async function setup() {
  const seeded = seed();
  journey = await setupJourney({ items: seeded.items, notifications: seeded.notifications });
  // The linked notification points at today's date, where the seeded item lives.
  (journey.state.notifications[0]!.navigation as Record<string, unknown>).selected_date =
    journey.today();
  startApp();
}

test('J10: the bell shows the unread count; the inbox lists both; opening one marks it read', async () => {
  await setup();
  fireEvent.press(
    await screen.findByRole('button', { name: /^Open Notifications, 2 unread/ }, { timeout: 8000 }),
  );
  expect(await screen.findByRole('header', { name: 'Notifications' })).toBeTruthy();
  expect(await screen.findByText('2 unread')).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'All notifications', selected: true })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Today notifications' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Plan notifications' })).toBeTruthy();

  // The one with no linked item says so and is marked read.
  fireEvent.press(
    await screen.findByRole('button', { name: /Unread\. Today\. Items remaining today/ }),
  );
  expect(await screen.findByText('This item is no longer available.')).toBeTruthy();
  await waitFor(() => expect(screen.getByText('1 unread')).toBeTruthy());
  expect(journey.calls.filter((c) => /\/notifications\/.+\/read$/.test(c.path))).toHaveLength(1);
  expect(
    screen.getByRole('button', { name: /^Read\. Today\. Items remaining today/ }),
  ).toBeTruthy();
});

test('J10b: opening a notification with a linked item marks it read and shows the item', async () => {
  await setup();
  fireEvent.press(
    await screen.findByRole('button', { name: /^Open Notifications/ }, { timeout: 8000 }),
  );
  fireEvent.press(
    await screen.findByRole('button', { name: /Unread\. Plan\. Dentist visit starts soon/ }),
  );
  expect(
    await screen.findByRole('header', { name: 'Dentist visit' }, { timeout: 5000 }),
  ).toBeTruthy();
  expect(journey.calls.filter((c) => /\/notifications\/.+\/read$/.test(c.path))).toHaveLength(1);
});

test('J10c: Mark all as read clears the unread count; the filter tabs narrow the list', async () => {
  await setup();
  fireEvent.press(
    await screen.findByRole('button', { name: /^Open Notifications/ }, { timeout: 8000 }),
  );
  await screen.findByText('2 unread');

  fireEvent.press(screen.getByRole('tab', { name: 'Plan notifications' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /Items remaining today/ })).toBeNull(),
  );
  expect(await screen.findByRole('button', { name: /Dentist visit starts soon/ })).toBeTruthy();

  fireEvent.press(screen.getByRole('tab', { name: 'All notifications' }));
  await screen.findByRole('button', { name: /Items remaining today/ });
  fireEvent.press(screen.getByRole('button', { name: 'Mark all all notifications as read' }));
  expect(await screen.findByText('0 unread')).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Mark all all notifications as read' }).props
      .accessibilityState.disabled,
  ).toBe(true);
  expect(journey.callsTo('POST', '/api/v1/notifications/read-all')).toHaveLength(1);
});

test('J10d: an empty inbox says everything is read', async () => {
  journey = await setupJourney();
  startApp();
  fireEvent.press(
    await screen.findByRole('button', { name: /^Open Notifications/ }, { timeout: 8000 }),
  );
  expect(await screen.findByText('You’re all caught up')).toBeTruthy();
});
