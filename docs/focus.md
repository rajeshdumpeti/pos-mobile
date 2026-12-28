# Focus

One quiet timer. The sun is the clock: every ray is a minute, and each finished minute leaves the sun
and becomes a star while the day turns into night. Then a break, and another round if the person wants
one. The "POS Focus" prototype was approved by the founder on 2026-12-28.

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

- `FocusProvider.tsx`: the one timer of the account, above all screens. Runs, saves, rings.
- `logic/timer.ts`: the timer as facts and pure functions. `logic/picture.ts`: what the sky shows.
  `logic/reminders.ts`, `logic/words.ts`, `src/lib/ids/randomId.ts`.
- `data/`: the API, the answer of the server, today's tasks, the clock, the timer kept on the phone.
- `screens/FocusScreen.tsx`: every step. `components/sky/`: the picture, with react-native-svg and
  Reanimated. `components/FocusRows.tsx`: the rows in Today, Life and Quick Log.
- `art.ts`: the colours of the sky. It is a picture, so it is the same in light and dark mode. The
  sheet that asks before stopping uses the design tokens.

## Rules

- **Only moments are kept, never a counter.** The time is right after the phone was locked, POS was in
  the background or POS was closed. A round ends when it ended, not when POS wakes up.
- **Leaving the screen never stops the timer.** Only Done does, and it asks. While it asks, the time
  stands still.
- **Nothing starts without a tap, except the break.** 20 minutes or more earn 5 minutes, less earns 2.
- **A task is not needed.** Own words, a tap on a task, a tap on words from before, or nothing.
  Writing something here never makes a task; "Add to My day" at the end does.
- Focus time never finishes a task by itself. No score, no streak, no goal.
- 5 to 60 minutes; "+5 min" up to 120. Less than a minute is not kept. A pause of 12 hours ends the
  round and keeps what was done. "Ready for another round?" goes away after 2 hours.
- One timer at a time on one phone.

## Saving

Each finished round is sent once by itself, under an ID the phone made, so sending it again never
stores it twice. If that fails, the app says "not saved yet" and waits for a tap. It says good-bye
only when everything is saved. "Later" keeps the minutes on the phone.

## What stays on the phone

`@pos/focus/v1/<account>`: times, minutes and IDs of the running timer. **Never the words.** If POS is
closed in the middle, own words are gone and the last page asks "What was it?". The name of a task comes
back from the server.

## Motion

Rays, flying minutes, clouds, twinkling stars, a shooting star and slow breathing (4 seconds in, 4 out).
With Reduce Motion only the colours change. The picture is hidden from screen readers: every fact in it
is also said in words.

POS does not keep the screen awake. The phone locks as usual and rings at the end.

## Removing Focus

Turning a switch off is enough to hide it. To remove the code, revert the `feat/focus` merge. Outside
its own folder, Focus touches: the signed-in layout (`FocusProvider`), the route `focus`, Life, Quick
Log, the new Today (a row, "Focus on this", minutes on a task), the reminder target `focus`, the API
client's allowed paths, the contract and generated types, the env switch.
