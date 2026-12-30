# Reminders (POS-NTF-PRD-001, milestone NTF-N1)

One shared reminder engine that every module uses. Delivery is local on the phone today and is
replaceable by Apple/Google server push later without changing any module.

**Status (N2):** the engine and local adapter (N1) now run two real reminder types for Plan and
Today, behind `EXPO_PUBLIC_REMINDERS_ENABLED` (`isRemindersBuildEnabled()`, default off). The
developer screen is `app/(app)/dev/reminders-debug.tsx` (`__DEV__` only).

## Architecture

| Path                                 | Role                                                          | May import                                                          |
| ------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------- |
| `src/lib/reminders/`                 | engine, types, policy. Pure TypeScript                        | nothing from features, services, React Native or expo-notifications |
| `src/services/reminders/`            | local adapter and foreground handler                          | `expo-notifications/build/...` files, lazily                        |
| `src/features/<module>/reminders.ts` | a module's type and a pure function from its data to requests | `@/lib/reminders` only                                              |
| `src/features/reminders-debug/`      | developer screen, test-only type                              | all of the above                                                    |

The engine receives everything from outside: account ID, clock, one adapter per route, a
permission check and a settings reader. Never import the `expo-notifications` package root: it
turns on automatic push-token registration. Import only the specific build files
(`scheduleNotificationAsync`, `cancelScheduledNotificationAsync`,
`getAllScheduledNotificationsAsync`, `NotificationsHandler`, `Notifications.types`). The adapter
tests enforce this.

## Contract

```ts
type ReminderType = {
  id;
  timing: 'user' | 'pos';
  route: 'local' | 'push';
  defaultEnabled;
  settingsLabel;
};
type ReminderRequest = {
  typeId;
  entityId;
  trigger: { kind: 'at'; instant: string } | { kind: 'daily'; hour: number; minute: number };
  title;
  body;
  privateBody;
  target: ReminderTarget;
};
type ReminderTarget = { screen: 'plan_item'; itemId: string } | { screen: 'plan_today' }; // closed, never a URL
```

Engine: `upsert(request)`, `cancel(typeId, entityId)`, `reconcile(typeId, range, requests)`,
`cancelAll()`. Adapter (`DeliveryAdapter`): `schedule(id, request)`, `cancel(id)`, `listPending()`.
Every call returns a safe result (`{ ok, status, reason?, counts? }`) and never throws.

Injected: `getAccountId`, `now`, `adapters: { local, push? }`, `checkPermission`, `settings`
(type enabled, hide titles; N1 returns the defaults, saving is N3).

## Rules

1. ID = `pos.v1:<accountId>:<typeId>:<entityId>`. The same ID replaces the old reminder. Parts
   may contain only letters, digits, `.`, `_`, `-`.
2. Engine operations run one at a time, in call order. One failure does not block the next.
3. Unregistered type: rejected. Type off, permission not allowed or time already past: nothing is
   scheduled and any waiting reminder with that ID is cancelled. Route `push` returns
   `skipped / not_available`.
   - Permission allowed means `authorized`, `provisional` or `ephemeral`. If the permission
     check itself fails, nothing is scheduled and nothing is cancelled (`permission_unknown`).
     Only a successful check that says "off" cancels.
4. `reconcile` makes the phone match the full list for one type and one half-open range
   `[from, to)` of instants. It adds, replaces and removes. It never touches other types, other
   dates or other accounts. The range check reads the instant from the waiting reminder's own
   data. Requests outside the range or in the past are skipped. Daily requests are upserted but a
   daily reminder has no instant, so reconcile never removes one: use `cancel`.
5. At most 50 waiting `at` reminders on the phone, soonest first. Daily reminders are not counted.
   A new reminder later than the 50th is refused (`over_limit`); a sooner one pushes out the
   farthest.
6. `cancelAll` removes every ID starting with `pos.v1:` (any account) and nothing else. It needs
   no account, permission or network.
7. POS-timed types: never from 22:00 to 06:59 local time, at most 3 per local day, dropped not
   delayed. `evaluatePosTiming` in `policy.ts` is pure and receives the count already sent today.
   N1 ships it tested but unwired: no type uses it yet, and the engine does not call it. The first
   module with a `timing: 'pos'` type must wire it (with the local time and the day's count) in an
   approved milestone. Until then `upsert` and `reconcile` refuse any `timing: 'pos'` type with
   `skipped / pos_timing_not_ready`: nothing is scheduled and waiting reminders are left alone.
8. If titles are hidden, the notification title is `POS` and the body is `privateBody`.
9. `daily` follows the phone's local clock. `at` is an exact UTC instant.
10. Notification data holds only: `v`, `typeId`, `entityId`, `instant`, `target`. The title and
    body go only into the visible notification. Never log titles, bodies or IDs.
11. **Sound.** A reminder carries the phone's default sound, so when POS is closed or in the
    background it sounds normally. If POS is open when it fires, it shows a banner with no sound and
    no badge (the foreground handler returns `shouldPlaySound: false`). With the flag on, the handler
    is set for the whole signed-in app. The handler has owners (`app`, `debug`): it is cleared (null)
    only when the last owner leaves, so closing the developer screen never turns off the app's.
12. Engine and adapter calls return safe results; they never throw into the caller.

Privacy: item titles may exist only inside the phone's own notification queue (approved
exception). They are not stored by POS, logged, put in notification data, or sent anywhere.

## How to add a module

1. Get the wording and timing approved by Razz.
2. Add `src/features/<module>/reminders.ts` with the `ReminderType` and a pure function from the
   module's data to `ReminderRequest[]`.
3. Register the type in the reminder provider (the engine's `types`).
4. Call `upsert` / `cancel` after each confirmed save. Call `reconcile` on app open using only
   complete, successful reads (never a partial or failed fetch: that would delete reminders).
5. Add a tap target to the `ReminderTarget` allow-list if needed (and its handling, in an
   approved milestone).
6. Test: create, edit, complete, permission off, type off, sign-out, tap.

Modules never call expo-notifications, Apple or Google, and never change the engine or the
adapters. If a module needs something the engine lacks, report it as a "LOGIC CHANGE SUGGEST".

## Reminder types (N2)

| Type                                                          | When                                                                                                                                               | Words                                                                                                                                                                                                          | Target       |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `plan.item_starting_soon` (`src/features/plan/reminders.ts`)  | 15 minutes before an item's start. With less than 15 minutes to go, at the start time                                                              | Title "Starting soon". Body `"{title}" starts in 15 minutes.` or `"{title}" starts now.` Private: "An item in your plan starts in 15 minutes." / "...starts now."                                              | `plan_item`  |
| `today.plan_your_day` (`src/features/today/reminders.ts`)     | daily, 8:00 AM phone time (fixed in N2)                                                                                                            | Title "Good morning". Body and private body: "Take a minute to plan your day."                                                                                                                                 | `plan_today` |
| `focus.timer` (`src/features/focus/logic/reminders.ts`)       | When a round ends and when its break ends. Taken back on pause and stop                                                                            | "Time is up" / "Well done. Take a short break." and "Your break is over" / "Ready for another round?". Private: "Your timer in POS has ended."                                                                 | `focus`      |
| `workout.rest` (`src/features/workout/logic/restReminder.ts`) | When the rest between two sets is over. Not while the gym screen is open, and taken back on skip, pause and finish                                 | "Rest is over", and never what someone trains                                                                                                                                                                  | `training`   |
| `workout.day` (`src/features/workout/logic/dayReminder.ts`)   | On each open training day of the next 7 days at the chosen time (5:30 PM at first). Off until turned on. Taken back when trained, moved or skipped | "Upper body today" / "About 30 min. Your numbers are ready." for the next one, "Training day" / "Your next workout is ready." for later ones. With the name hidden: "POS reminder" / "Open the app to see it." | `training`   |
| `food.day` (`src/features/food/logic/reminders.ts`)           | Today and tomorrow, before dinner while protein is left, or after lunch when nothing is logged. Off until turned on                                | "Dinner is coming up" / "Dinner is a good moment for protein.", or "What did you have for lunch?" / "One sentence is enough." Never a number                                                                   | `food`       |

All are user-timed, local and on by default, and all files are pure functions. The words of
`focus.timer` never say what the focus is about, and those of `workout.rest` never what is trained. An item gets a
reminder only if it is incomplete with a future start inside today and the next 6 local days;
otherwise its reminder is cancelled. **Alert once per start time:** a small on-device record
(item ID, start, alert time; no titles; per account; old entries removed; cleared on sign-out)
means an item whose alert time has passed is not alerted again for the same start. Editing only the
title after the alert gives no second alert; a changed start time may alert again.

## The single save hook

`PlanningProvider` wraps `create`, `update` and `complete` on the planning service it gives out
(`src/features/today/savedItems.ts`). After the server confirms a save it announces it to listeners
through `planning.onSaved`. That one place covers New item, Quick Log, Voice (`planning.service.create`),
Do it later and its undo, Plan my day (`planning.service.update`), row complete and detail complete.
Do not add reminder calls in screens. The announcement is never awaited, a listener error cannot
change the save, and nothing is announced for a failed save or after sign-out or an account change
(`planning.current()`). The listener (`RemindersProvider`) upserts or cancels the item's reminder.

## Sync (reconcile)

Runs on sign-in or cold start, when permission becomes allowed (including on returning from the
permission screen), and when POS returns to the foreground (at most once every 15 minutes).
It reads `GET /api/v1/plan` for today and the next 6 days, one date at a time, following every
cursor, straight through the planning service (nothing is written to the screens' query cache),
then calls `reconcile`. If any page fails, or the phone is offline, every existing reminder stays.
If an item was saved while the reads were running, the result is thrown away and read again, so old
data never overwrites a new save. A waiting "starts now" reminder that is still valid is kept. Each
sync also upserts the morning reminder (which puts it back to 8:00 after the developer screen moved
it). Runs are single-file; a forced run requested meanwhile repeats once.

## Permission prompt

Never at launch. After the first confirmed save with a future start time, the existing permission
screen opens once, only if permission is `notDetermined`, and only after any form, voice sheet or
Plan my day sheet is closed and Today or Plan is showing (shared bottom sheets register themselves in
`openSheets.ts`). It is remembered per account (a yes/no in AsyncStorage). Whatever the user chooses,
including "Not now", it never opens by itself again.

## Taps

`src/services/reminders/responses.ts` (specific `NotificationsEmitter` import, never the root) reports
taps with POS open, in the background and fully closed. The data is validated by `parseReminderTap`:
unknown versions, unknown targets and reminders for another account (read from the notification ID)
are ignored. The tap waits until the session is restored, signed in and onboarded and the navigator
is ready, then navigates once and clears the response. Signed out: the tap is dropped. `plan_item`
opens the plan-item screen (its existing "Item unavailable" state covers a missing item);
`plan_today` opens Plan on today's date.

## Sign-out and account changes

`SessionRemindersGuard` (mounted at the root, above the signed-in app) follows the session.
`signedOut` (sign out, sign out everywhere, session ended, signed out at cold start) calls
`cancelAll` and clears the alert record; it needs no network. `restoring` and `restorationFailed`
cancel nothing. A different account signing in has the old account's reminders cancelled first.
The engine's account is set to null at once on sign-out, so reminder work still in progress cannot
schedule afterwards, and the shared engine's queue puts `cancelAll` behind any work already queued.
This cleanup runs whether or not the flag is on.

## The flag

With `isRemindersBuildEnabled()` false: no prompt, no sync, no scheduling, no tap handling, no
foreground handler, and any waiting `pos.v1:` reminders are cancelled once at sign-in.

## What the person chose (Profile)

`src/features/reminders/settings.ts` keeps the main switch, "Hide names", Tasks, Good morning and its
time, and Focus timer, per account and on this phone only. Water, Training and Food keep their own choice in
their feature. The engine asks it before every plan (`createReminderSettingsReader`): a kind that is
off takes back what is waiting, and hidden names use `privateBody`. An effect that plans reminders
must depend on `useReminderRevision()`, so a change in Profile plans them again. Without
`EXPO_PUBLIC_PROFILE_ENABLED` every kind keeps its default, because nobody could change it back.
Turning everything off calls `cancelAll` at once.

A new kind: give it a switch in `src/features/profile/logic/kinds.ts` and `data/useKinds.ts`.

## Not yet

Quiet hours (the policy exists but is not connected), coach reminders, Done/Snooze buttons, badges, server push, analytics, backend changes.
