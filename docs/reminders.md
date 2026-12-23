# Reminders (POS-NTF-PRD-001, milestone NTF-N1)

One shared reminder engine that every module uses. Delivery is local on the phone today and is
replaceable by Apple/Google server push later without changing any module.

**Status (N1):** the engine, the local adapter, the `EXPO_PUBLIC_REMINDERS_ENABLED` flag
(`isRemindersBuildEnabled()`, default off) and a hidden developer screen exist. No product screen
uses them yet. The developer screen is `app/(app)/dev/reminders-debug.tsx` (`__DEV__` only).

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
11. If POS is open when a reminder fires, show a banner with no sound and no badge. N1 sets this
    handler only while the developer screen is mounted and clears it (null) on leaving.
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

## Not in N1

Real item or morning reminders, the automatic permission prompt, tap handling, sign-out cleanup,
the settings page, server push, badges, analytics, backend changes.
