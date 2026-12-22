# UI-M1 journey and .maestro changes

Every changed line in `src/test/journeys/` (old `-`, new `+`). No check was removed or weakened. The reasons: Today has no Add or mic button (the bar + opens Quick Log), the form, item and voice review screens were renamed, and the Add buttons name the day.

```diff
--- a/J01-sign-in.test.tsx	2026-12-22 11:16:35
+++ b/J01-sign-in.test.tsx	2026-12-22 11:16:35
@@ -38,7 +38,7 @@
   expect(
     await screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 }),
   ).toBeTruthy();
-  expect(await screen.findByRole('button', { name: 'Add plan item' })).toBeTruthy();
+  expect(await screen.findByRole('button', { name: 'Open Quick Log' })).toBeTruthy();
   expect(screen.getByRole('tab', { name: 'Today', selected: true })).toBeTruthy();

   const signIn = journey.callsTo('POST', '/api/v1/auth/sessions');
--- a/J02-add-item.test.tsx	2026-12-22 11:16:35
+++ b/J02-add-item.test.tsx	2026-12-22 11:16:35
@@ -16,27 +16,29 @@
   journey = await setupJourney();
   startApp();

-  fireEvent.press(await screen.findByRole('button', { name: 'Add plan item' }, { timeout: 8000 }));
-  expect(await screen.findByRole('header', { name: 'Create plan item' })).toBeTruthy();
+  // Today has no Add button any more: the + in the bar opens Quick Log, and Type it opens the form.
+  fireEvent.press(await screen.findByRole('button', { name: 'Open Quick Log' }, { timeout: 8000 }));
+  fireEvent.press(await screen.findByRole('button', { name: 'Create a plan item' }));
+  expect(await screen.findByRole('header', { name: 'New item' })).toBeTruthy();

   // Nothing is saved until the form is valid: an empty title is refused with a message.
-  fireEvent.press(screen.getByRole('button', { name: 'Create plan item' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Add to today' }));
   expect(await screen.findByText(/Add a title \(up to 200 characters\)\./)).toBeTruthy();
   expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);

-  fireEvent.changeText(screen.getByLabelText('Title'), 'Buy groceries');
+  fireEvent.changeText(screen.getByLabelText('What do you want to do?'), 'Buy groceries');

   // Time: schedule it, then choose 6:30 PM in the picker.
-  fireEvent.press(screen.getByRole('checkbox', { name: 'Schedule a time' }));
-  fireEvent.press(screen.getByRole('button', { name: /^Start time, / }));
+  fireEvent.press(screen.getByRole('switch', { name: 'Set a time' }));
+  fireEvent.press(screen.getByRole('button', { name: /^Starts, / }));
   fireEvent.changeText(await screen.findByLabelText('Hour'), '6');
   fireEvent.changeText(screen.getByLabelText('Minute'), '30');
   fireEvent.press(screen.getByRole('button', { name: 'PM' }));
   fireEvent.press(screen.getByRole('button', { name: 'Done' }));
-  expect(await screen.findByRole('button', { name: 'Start time, 6:30 PM' })).toBeTruthy();
+  expect(await screen.findByRole('button', { name: 'Starts, 6:30 PM' })).toBeTruthy();

-  fireEvent.press(screen.getByRole('checkbox', { name: 'Mark as a priority' }));
-  fireEvent.press(screen.getByRole('button', { name: 'Create plan item' }));
+  fireEvent.press(screen.getByRole('switch', { name: 'Priority' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Add to today' }));

   // The saved item opens on its detail page.
   expect(
@@ -63,7 +65,9 @@
   expect(created[0]!.headers['idempotency-key']).toBeTruthy();

   // Back on Today the new item is listed.
-  fireEvent.press(screen.getByRole('button', { name: 'Back from Plan item' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Back from Item' }));
+  // The form was opened from Quick Log, so Back lands there; close it to see Today.
+  fireEvent.press(await screen.findByRole('button', { name: 'Back from Quick Log' }));
   await waitFor(() =>
     expect(screen.getAllByRole('button', { name: /^View Buy groceries/ }).length).toBeGreaterThan(
       0,
--- a/J03-complete.test.tsx	2026-12-22 11:16:35
+++ b/J03-complete.test.tsx	2026-12-22 11:16:54
@@ -20,19 +20,21 @@
     (await screen.findAllByRole('button', { name: /^View Write report/ }, { timeout: 8000 }))[0]!,
   );
   expect(await screen.findByRole('header', { name: 'Write report' })).toBeTruthy();
-  expect(screen.getByText('Planned')).toBeTruthy();
+  // The "Planned" pill is gone (UI-M1): a planned item is one that is not completed yet.
+  expect(screen.queryByText('This completion is confirmed.')).toBeNull();
+  expect(screen.getByRole('button', { name: 'Mark as done' })).toBeTruthy();

-  fireEvent.press(screen.getByRole('button', { name: 'Complete plan item' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Mark as done' }));

   // Confirmed by the server: the page says Completed and the action is gone.
   expect(await screen.findByText('This completion is confirmed.')).toBeTruthy();
-  expect(screen.queryByRole('button', { name: 'Complete plan item' })).toBeNull();
+  expect(screen.queryByRole('button', { name: 'Mark as done' })).toBeNull();
   const completes = journey.calls.filter((c) => /\/complete$/.test(c.path));
   expect(completes).toHaveLength(1);
   expect(completes[0]!.body).toEqual({ expected_version: 1 });

   // Today now counts it.
-  fireEvent.press(screen.getByRole('button', { name: 'Back from Plan item' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Back from Item' }));
   await waitFor(() =>
     expect(screen.getByRole('button', { name: 'View score breakdown, 100 percent' })).toBeTruthy(),
   );
--- a/J04-plan-date.test.tsx	2026-12-22 11:16:35
+++ b/J04-plan-date.test.tsx	2026-12-22 11:16:35
@@ -42,9 +42,10 @@

   // Add to the selected day: the form opens on that date.
   fireEvent.press(screen.getByRole('button', { name: 'Add plan item' }));
-  expect(await screen.findByRole('header', { name: 'Create plan item' })).toBeTruthy();
-  fireEvent.changeText(screen.getByLabelText('Title'), 'Plan the trip');
-  fireEvent.press(screen.getByRole('button', { name: 'Create plan item' }));
+  expect(await screen.findByRole('header', { name: 'New item' })).toBeTruthy();
+  fireEvent.changeText(screen.getByLabelText('What do you want to do?'), 'Plan the trip');
+  // The button names the chosen day (tomorrow or yesterday here).
+  fireEvent.press(screen.getByRole('button', { name: /^Add to / }));

   // Back on Plan, still on that day, with the new item listed.
   expect(
--- a/J05-edit-item.test.tsx	2026-12-22 11:16:35
+++ b/J05-edit-item.test.tsx	2026-12-22 11:16:35
@@ -16,10 +16,10 @@
   fireEvent.press(screen.getByRole('button', { name: 'Edit' }));

   // The form opens with what is saved.
-  expect(await screen.findByRole('header', { name: 'Edit plan item' })).toBeTruthy();
+  expect(await screen.findByRole('header', { name: 'Edit item' })).toBeTruthy();
   const title = await screen.findByDisplayValue('Prepare report');
   fireEvent.changeText(title, 'Prepare quarterly report');
-  fireEvent.press(screen.getByRole('checkbox', { name: 'Mark as a priority' }));
+  fireEvent.press(screen.getByRole('switch', { name: 'Priority' }));
   fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

   // Back on the item, showing the saved values.
@@ -42,7 +42,7 @@
   );
   fireEvent.press(await screen.findByRole('button', { name: 'Edit' }));
   fireEvent.changeText(await screen.findByDisplayValue('Keep me'), 'Changed my mind');
-  fireEvent.press(screen.getByRole('button', { name: 'Back from Edit plan item' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Back from Edit item' }));
   expect(await screen.findByRole('header', { name: 'Keep me' })).toBeTruthy();
   expect(journey.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
 });
--- a/J07-voice-add.test.tsx	2026-12-22 11:16:35
+++ b/J07-voice-add.test.tsx	2026-12-22 11:18:43
@@ -5,6 +5,8 @@
   act,
   fireEvent,
   screen,
+  findMicInQuickLog,
+  openQuickLog,
   settle,
   setupJourney,
   startApp,
@@ -21,7 +23,7 @@
   startApp();

   // The mic is there only because the build flag, the server flag and on-device speech are all on.
-  fireEvent.press(await screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 }));
+  fireEvent.press(await findMicInQuickLog());

   // First use: the explainer comes before anything is heard, and nothing starts yet.
   expect(await screen.findByRole('header', { name: 'Add a task by voice' })).toBeTruthy();
@@ -45,26 +47,31 @@
   });

   // Review: every value shown, and Add waits for the AM/PM answer.
-  expect(await screen.findByRole('header', { name: 'Review the task' })).toBeTruthy();
+  expect(await screen.findByRole('header', { name: 'Check before adding' })).toBeTruthy();
   expect(screen.getByDisplayValue('Meeting')).toBeTruthy();
   expect(screen.getByText('Which time do you mean?')).toBeTruthy();
-  expect(screen.getByText(/Heard/)).toBeTruthy();
-  expect(screen.getByRole('button', { name: 'Add' }).props.accessibilityState.disabled).toBe(true);
+  expect(screen.getByText('You said')).toBeTruthy();
+  expect(screen.getByText(/Meeting tomorrow at 3/)).toBeTruthy();
+  expect(
+    screen.getByRole('button', { name: 'Add to tomorrow' }).props.accessibilityState.disabled,
+  ).toBe(true);
   expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
   expect(screen.getByRole('button', { name: 'Type it instead' })).toBeTruthy();
   expect(screen.getByRole('button', { name: '3 AM' })).toBeTruthy();

   fireEvent.press(screen.getByRole('button', { name: '3 PM' }));
   expect(screen.queryByText('Which time do you mean?')).toBeNull();
-  expect(screen.getByRole('button', { name: 'Add' }).props.accessibilityState.disabled).toBe(false);
+  expect(
+    screen.getByRole('button', { name: 'Add to tomorrow' }).props.accessibilityState.disabled,
+  ).toBe(false);
   expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);

-  fireEvent.press(screen.getByRole('button', { name: 'Add' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Add to tomorrow' }));

   // Only after the server confirms: the sheet closes and a toast says where it went, with View.
   const tomorrow = shiftDate(journey.today(), 1);
   expect(await screen.findByText(/^Added to /, {}, { timeout: 5000 })).toBeTruthy();
-  expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
+  expect(screen.queryByRole('button', { name: 'Add to tomorrow' })).toBeNull();
   const created = journey.callsTo('POST', '/api/v1/plan/items');
   expect(created).toHaveLength(1);
   expect(created[0]!.body).toMatchObject({
@@ -90,7 +97,9 @@
 test('J7b: the mic is not shown when the server flag is off', async () => {
   journey = await setupJourney({ voiceEnabled: false });
   startApp();
-  await screen.findByRole('button', { name: 'Add plan item' }, { timeout: 8000 });
+  // Quick Log is the only place with a mic now: it shows Type it but no Say it.
+  await openQuickLog();
+  await screen.findByRole('button', { name: 'Create a plan item' }, { timeout: 8000 });
   await settle(200);
   expect(screen.queryByRole('button', { name: 'Add by voice' })).toBeNull();
 });
@@ -98,7 +107,7 @@
 test('J7c: Cancel while listening closes the sheet and saves nothing', async () => {
   journey = await setupJourney();
   startApp();
-  fireEvent.press(await screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 }));
+  fireEvent.press(await findMicInQuickLog());
   fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
   await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
   act(() => speech.listening());
--- a/J08-voice-type-instead.test.tsx	2026-12-22 11:16:35
+++ b/J08-voice-type-instead.test.tsx	2026-12-22 11:17:13
@@ -4,6 +4,7 @@
 import {
   act,
   fireEvent,
+  findMicInQuickLog,
   screen,
   setupJourney,
   startApp,
@@ -16,7 +17,7 @@
 afterEach(() => journey.restore());

 async function hear(text: string) {
-  fireEvent.press(await screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 }));
+  fireEvent.press(await findMicInQuickLog());
   fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
   await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
   act(() => speech.listening());
@@ -34,13 +35,13 @@
   fireEvent.press(await screen.findByRole('button', { name: 'Type it instead' }));

   // The ordinary create form, already filled in. Nothing was saved by voice.
-  expect(await screen.findByRole('header', { name: 'Create plan item' })).toBeTruthy();
+  expect(await screen.findByRole('header', { name: 'New item' })).toBeTruthy();
   expect(screen.getByDisplayValue('Workout')).toBeTruthy();
-  expect(screen.getByRole('button', { name: 'Start time, 7:00 AM' })).toBeTruthy();
+  expect(screen.getByRole('button', { name: 'Starts, 7:00 AM' })).toBeTruthy();
   expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);

   // Saving it is the normal manual create.
-  fireEvent.press(screen.getByRole('button', { name: 'Create plan item' }));
+  fireEvent.press(screen.getByRole('button', { name: 'Add to tomorrow' }));
   expect(await screen.findByRole('header', { name: 'Workout' }, { timeout: 5000 })).toBeTruthy();
   const created = journey.callsTo('POST', '/api/v1/plan/items');
   expect(created).toHaveLength(1);
@@ -58,6 +59,6 @@
   expect(await screen.findByText('One task at a time for now.')).toBeTruthy();
   expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
   fireEvent.press(screen.getByRole('button', { name: 'Type it instead' }));
-  expect(await screen.findByRole('header', { name: 'Create plan item' })).toBeTruthy();
+  expect(await screen.findByRole('header', { name: 'New item' })).toBeTruthy();
   expect(screen.getByDisplayValue('Gym at 7 and dentist at 3')).toBeTruthy();
 });
--- a/J09-offline.test.tsx	2026-12-22 11:16:35
+++ b/J09-offline.test.tsx	2026-12-22 11:17:21
@@ -3,6 +3,8 @@
 import {
   act,
   fireEvent,
+  findMicInQuickLog,
+  openQuickLog,
   screen,
   settle,
   setupJourney,
@@ -20,7 +22,6 @@
   journey = await setupJourney({ items: [{ title: 'Already planned' }] });
   startApp();
   await screen.findAllByRole('button', { name: /^View Already planned/ }, { timeout: 8000 });
-  const mic = await screen.findByRole('button', { name: 'Add by voice' });

   // The phone loses its connection. Today keeps what it knew and says so.
   journey.state.offline = true;
@@ -32,8 +33,9 @@
     0,
   );

-  // Voice works without a network: it listens and understands on the device.
-  fireEvent.press(mic);
+  // Voice works without a network: the mic is still in Quick Log, and it listens and understands
+  // on the device.
+  fireEvent.press(await findMicInQuickLog());
   fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
   await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
   act(() => speech.listening());
@@ -42,11 +44,11 @@
     speech.final('Call the bank tomorrow at 10 am');
     speech.end('silence');
   });
-  expect(await screen.findByRole('header', { name: 'Review the task' })).toBeTruthy();
+  expect(await screen.findByRole('header', { name: 'Check before adding' })).toBeTruthy();
   expect(screen.getByDisplayValue('Call the bank')).toBeTruthy();

   // But adding is blocked, with a plain reason, and nothing is sent.
-  fireEvent.press(screen.getByRole('button', { name: 'Add' }));
+  fireEvent.press(screen.getByRole('button', { name: /^Add to / }));
   expect(await screen.findByText('You’re offline. Reconnect, then tap Add.')).toBeTruthy();
   expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);
   expect(screen.getByDisplayValue('Call the bank')).toBeTruthy();
@@ -55,7 +57,7 @@
   journey.state.offline = false;
   act(() => network.set(true));
   await settle(50);
-  fireEvent.press(screen.getByRole('button', { name: 'Add' }));
+  fireEvent.press(screen.getByRole('button', { name: /^Add to / }));
   expect(await screen.findByText(/^Added to /, {}, { timeout: 5000 })).toBeTruthy();
   expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(1);
 });
@@ -63,14 +65,15 @@
 test('J9b: the manual form keeps the draft and will not send while offline', async () => {
   journey = await setupJourney();
   startApp();
-  fireEvent.press(await screen.findByRole('button', { name: 'Add plan item' }, { timeout: 8000 }));
-  await screen.findByRole('header', { name: 'Create plan item' });
-  fireEvent.changeText(screen.getByLabelText('Title'), 'Written offline');
+  await openQuickLog();
+  fireEvent.press(await screen.findByRole('button', { name: 'Create a plan item' }));
+  await screen.findByRole('header', { name: 'New item' });
+  fireEvent.changeText(screen.getByLabelText('What do you want to do?'), 'Written offline');
   journey.state.offline = true;
   act(() => network.set(false));
   expect(await screen.findByText(/You’re offline\. Your draft is kept here/)).toBeTruthy();
   expect(
-    screen.getByRole('button', { name: 'Create plan item' }).props.accessibilityState.disabled,
+    screen.getByRole('button', { name: 'Add to today' }).props.accessibilityState.disabled,
   ).toBe(true);
   expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);
   expect(screen.getByDisplayValue('Written offline')).toBeTruthy();
--- a/J11-onboarding.test.tsx	2026-12-22 11:16:35
+++ b/J11-onboarding.test.tsx	2026-12-22 11:17:08
@@ -71,7 +71,7 @@
   expect(
     await screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 }),
   ).toBeTruthy();
-  expect(await screen.findByRole('button', { name: 'Add plan item' })).toBeTruthy();
+  expect(await screen.findByRole('button', { name: 'Open Quick Log' })).toBeTruthy();

   // What the server was told.
   const patches = journey.calls.filter(
--- a/J12-sign-out.test.tsx	2026-12-22 11:16:35
+++ b/J12-sign-out.test.tsx	2026-12-22 11:17:13
@@ -6,6 +6,7 @@
 import {
   act,
   fireEvent,
+  findMicInQuickLog,
   screen,
   settle,
   setupJourney,
@@ -30,7 +31,7 @@
   startApp();

   // Voice is on, which the app remembers (a content-free yes/no for this account).
-  const mic = await screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 });
+  const mic = await findMicInQuickLog();
   await waitFor(async () => expect((await flagKeys()).length).toBeGreaterThan(0));

   // A task is heard and waits on the review card.
@@ -43,7 +44,7 @@
     speech.final('Secret surprise party tomorrow at 3');
     speech.end('silence');
   });
-  expect(await screen.findByRole('header', { name: 'Review the task' })).toBeTruthy();
+  expect(await screen.findByRole('header', { name: 'Check before adding' })).toBeTruthy();
   expect(screen.getByDisplayValue('Secret surprise party')).toBeTruthy();

   // Sign out (the Log Out button is under the open sheet in the test tree; a real device would
@@ -59,7 +60,7 @@
   await settle(50);
   expect(screen.queryByText(/Secret surprise party/)).toBeNull();
   expect(screen.queryByDisplayValue(/Secret surprise party/)).toBeNull();
-  expect(screen.queryByRole('header', { name: 'Review the task' })).toBeNull();
+  expect(screen.queryByRole('header', { name: 'Check before adding' })).toBeNull();
   expect(screen.queryByRole('button', { name: 'Add by voice' })).toBeNull();
   expect(await flagKeys()).toEqual([]);
   expect(takeVoicePrefill()).toBeUndefined();
--- a/support/harness.tsx	2026-12-22 11:16:35
+++ b/support/harness.tsx	2026-12-22 11:17:08
@@ -82,6 +82,17 @@
   return renderRouter('./app', { initialUrl });
 }

+/** The + in the bar opens Quick Log. Today has no Add or mic button any more (UI-M1). */
+export async function openQuickLog() {
+  fireEvent.press(await screen.findByRole('button', { name: 'Open Quick Log' }, { timeout: 8000 }));
+}
+
+/** Opens Quick Log and returns its "Say it" button, which is spoken as "Add by voice". */
+export async function findMicInQuickLog() {
+  await openQuickLog();
+  return screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 });
+}
+
 /** Waits for a control that is found by role and accessible name. */
 export async function findButton(name: string | RegExp, timeout = 5000) {
   return screen.findByRole('button', { name }, { timeout });
```

## Reasons, in one place

- **Add path:** J02, J07b, J09b, J11 and J01 no longer use `Add plan item` on Today. They press `Open Quick Log`, then `Create a plan item` (Type it) or `Add by voice` (Say it). After saving from Quick Log, Back lands on Quick Log, so J02 closes it before checking Today.
- **Names:** `Create plan item` header and button became `New item` and `Add to <day>`; `Edit plan item` became `Edit item`; `Plan item` became `Item`; `Complete plan item` became `Mark as done`; `Review the task` became `Check before adding`; `Title` became `What do you want to do?`; `Start time` became `Starts`.
- **Roles:** the two checkboxes (`Schedule a time`, `Mark as a priority`) are now switches (`Set a time`, `Priority`).
- **J03:** `getByText('Planned')` (the pill, removed with approval) became two checks: no `This completion is confirmed.` yet, and `Mark as done` is present.
- **J07:** `getByText(/Heard/)` became `You said` plus the heard sentence.
