# New Today

One coach, the day as a sun, and one list. Approved by the founder on 2026-12-27 with the "POS Today"
prototype. Off by default: `EXPO_PUBLIC_NEW_TODAY_ENABLED=true` turns it on. With it off, the Today
people know (`TodayScreen`) is shown, unchanged.

It needs a server with `GET /api/v1/today/board` (backend `docs/today-board.md`). No migration, no
new dependency, no native change.

## Where things are

`src/features/today/board/`

- `TodayBoardScreen.tsx`: the screen and what each tap does.
- `logic/coach.ts`: the fixed rules of the coach. `logic/different.ts`: "Something different today?".
  `logic/sun.ts`: the round bar chart. `logic/change.ts`: the board after one change. All pure and tested.
- `data/useBoard.ts` reads, `data/useBoardActions.ts` saves, `data/useParts.ts` joins Water and Workout.
- `components/`: coach card, sun, rows, sheets and the small flying light.

## Rules

- **The coach** uses the first rule that fits: something with a time now, a priority, something whose
  time has passed, other tasks, water, the end of the day, then "you're free". It always has a reason
  and never fills free time. "Not now" waits an hour, in memory only.
- **The sun**: one ray is one real thing. A day with nothing planned and nothing logged is a dotted
  ring, never a zero.
- **Only real parts are shown.** Food, Money, Weight and Habits have no backend yet, so they are not
  there. A running focus timer is one row on top (`docs/focus.md`). A new part joins in `useParts.ts` with its own colour from `art.ts`.
- **A workout counts only when it is finished.** Until workouts can be logged, the row only opens it.
- **Saving**: a tap shows at once and is taken back if the save fails. Nothing is queued, sent twice or
  stored. The phone keeps two yes/no choices per account (`@pos/today/v1/`): hide the sun, hide training.
- **Nothing moves by itself.** "From before" waits for the person. Deleting one task has Undo (it is
  made again as a new task). Deleting all asks first and has no Undo.
- **New item, Edit item and the item page** are the existing screens.
- One sheet at a time (`SheetHost`). A page opens only after the sheet has left, because iOS would open
  it behind the sheet.
- Reduce Motion: no light, no growing rays, only short fades.

## Not possible yet

- "Moved or skipped" as a list: the server does not remember a move. There is an Undo instead.
- Changes without a signal: they are refused with a clear message, as everywhere in POS.

## Reverting

Turn the switch off, or revert the `feat/today` merge. There is no data to clean up.
