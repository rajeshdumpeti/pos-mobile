# Profile

Behind the avatar: who you are, what may notify you, how the app looks, your data, help, and the way
out. The "POS Profile" prototype was approved by the founder on 2026-12-28.

## Switches

| Where  | Setting                            | Default | Without it                              |
| ------ | ---------------------------------- | ------- | --------------------------------------- |
| App    | `EXPO_PUBLIC_PROFILE_ENABLED=true` | off     | The small Profile panel, as before      |
| Server | `PROFILE_ENABLED=true`             | off     | Name, password and delete say "not now" |
| App    | `EXPO_PUBLIC_SUPPORT_EMAIL`        | empty   | The rows that write to us are hidden    |

- The server needs `alembic upgrade head` first (`0015_account_deleted_email`).
- Privacy Policy and Terms come from the server's registration policy. A missing link hides its row.
- No new dependency and no native change.

## Structure: `src/features/profile/`

- `screens/`: one file per page, routes in `app/(app)/settings/`. `components/Page.tsx` is the frame:
  each page has its own background, so a page that slides in covers the one below.
- `data/service.ts`: the server calls. `data/useProfile.ts`: reading and every change.
  `data/useKinds.ts`: one answer per kind of notification, wherever it is kept.
- `logic/`: errors in words, the kinds, the delete tiles, the mail link. Pure and tested.
- `components/AccountDeletedOverlay.tsx`: mounted at the root, because the session ends at the moment
  the account is gone.

## Rules

- **Passwords** live in the field only: no query, no mutation cache, no log. A wrong password is 403,
  never 401, so nobody is signed out for a typing mistake. After five the button rests 15 minutes.
- **Deleting** is the server first, then this phone. Every key that ends with `/<account>` goes. A new
  feature that keeps something must use `@pos/<feature>/…/<account>`.
- **The lock screen picture** shows an example, never real content. `logic.test.ts` compares its words
  with the reminders themselves.
- **Weight** changes only how records are shown.
- **Licenses** list every direct dependency; a test fails when one is missing. Only a small link at the
  bottom of Help and about (founder, 2026-12-29): no thank-you page, but the licenses stay with the app.
- The app's name comes from `src/config/appName.ts`, never typed into a page.

## Known limits

- The email address cannot be changed yet. No photo, no download of my data, no quiet hours.
- Currency is hidden until Money exists.
- If the answer to "Delete forever" is lost on the way, the account may be gone already. Trying again
  then leads to Welcome instead of the goodbye.
- The settings for notifications are per phone, not per account on every phone.
