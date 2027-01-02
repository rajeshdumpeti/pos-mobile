# Focus

One quiet timer with a glass ball that fills with light. Five kinds of focus have a name and a few
words, because a plain timer only says "wait". When the time is up, the person decides what comes
next. The "POS Focus, new look" prototype (Orb) was approved by the founder on 2026-12-29. It replaced
the sun and sky of 2026-12-28; the timer below it stayed.

## Switches

Both must be on. With either one off the app looks and behaves as it did before Focus.

| Where  | Setting                          | Default |
| ------ | -------------------------------- | ------- |
| App    | `EXPO_PUBLIC_FOCUS_ENABLED=true` | off     |
| Server | `FOCUS_ENABLED=true`             | off     |

- The server needs `alembic upgrade head` first (`0012_focus`).
- Ringing at the end also needs `EXPO_PUBLIC_REMINDERS_ENABLED=true` (see `docs/reminders.md`).
- No new dependency and no native change.

## Structure: `src/features/focus/`

- `FocusProvider.tsx`: the one timer of the account, above all screens. Runs, saves, rings, vibrates.
- `logic/timer.ts`: the timer as facts and pure functions. `logic/kinds.ts`: the five names and their
  words. `logic/reminders.ts`, `logic/words.ts`, `src/lib/ids/randomId.ts`.
- `data/`: the API, the answer of the server, today's tasks, the timer and the choices kept on the
  phone, the vibration.
- `screens/FocusScreen.tsx`: every step. `components/Orb.tsx`: the ball. `components/stage.tsx`: words
  and buttons. `components/FocusRows.tsx`: the rows in Today, Life and Quick Log.
- The page is always dark (`ThemeModeOverride`), so every shared component on it reads the dark tokens.

## The ball

No drawing package. Its liquid was painted once with a shader and saved as three pictures
(`assets/focus/*.webp`, about 140 KB together). Each fits its own left and right end, so the app only
moves them sideways and up. The glass, the rim and the light are react-native-svg. With Reduce Motion
nothing drifts or breathes, and it only fills. It is hidden from screen readers: every fact in it is
also said in words.

## Rules

- **Only moments are kept, never a counter.** The time is right after the phone was locked, POS was in
  the background or POS was closed. A round ends when it ended, not when POS wakes up.
- **Leaving the screen never stops the timer.** Only Stop does, and it asks. While it asks, the time
  stands still.
- **Nothing starts without a tap.** When the time is up: a break, 10 more minutes, or finished. After
  a round under 20 minutes the break is 2 minutes, from 20 it is 5, from 50 it is 10, from 90 it is 15.
- 1 minute to 4 hours, the same as the server. The cards choose 5, 25, 35, 55 and 120 minutes. Every
  other length gets the name of its range. The last length is remembered.
- **A task is not needed.** Own words, a tap on a task or on words from before (offered while someone
  writes), or nothing. Writing something here never makes a task; "Add to My day" at the end does.
- Focus time never finishes a task by itself. No score, no streak, no goal, no claim about research.
- Less than a minute is not kept. A pause of 12 hours ends the round and keeps what was done. The
  question at the end goes away after 2 hours.
- One timer at a time on one phone.

## How the end is said

- A message with the phone's sound when the time is up, and once more after 2 minutes if nobody
  answered. Any choice takes the second one back. The end of a break is said once.
- While POS is open it is heard too: Focus has its own rule in the foreground handler
  (`setForegroundRule`). On the Focus page there is no banner, because the page says it already.
- While POS is open the phone also vibrates three times (`data/buzz.ts`), on every page.
- The bell on the page turns sound and vibration off. Without sound the message comes silently.
- It needs `EXPO_PUBLIC_REMINDERS_ENABLED`, the permission of the phone, and "Focus timer" in Profile,
  Notifications. The words never say what the focus is about. On silent, an iPhone plays no sound.
- If the person wants it, the coach also says the minutes out loud: see `docs/spoken-coach.md`.

## Saving

Each finished round is sent once by itself, under an ID the phone made, so sending it again never
stores it twice. If that fails, the app says "not saved yet" and waits for a tap. It says good-bye
only when everything is saved. "Later" keeps the minutes on the phone.

## What stays on the phone

`@pos/focus/choice/v1/<account>`: sound, vibration and the last length. `@pos/focus/v1/<account>`:
times, minutes and IDs of the running timer. **Never the words.** If POS is
closed in the middle, own words are gone and the last page asks "What was it?". The name of a task comes
back from the server.

POS does not keep the screen awake. The phone locks as usual and rings at the end.

## Removing Focus

Turning a switch off is enough to hide it. To remove the code, revert the `feat/focus` merge. Outside
its own folder, Focus touches: the signed-in layout (`FocusProvider`), the route `focus`, Life, Quick
Log, the new Today (a row, "Focus on this", minutes on a task), the reminder target `focus`, the API
client's allowed paths, the contract and generated types, the env switch.
