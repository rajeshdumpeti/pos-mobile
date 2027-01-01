# Rules every page follows

From the founder's check on his iPhone, 2026-12-29. The approved prototype is "POS page fixes".

- **Every delete asks first**, with one sheet from the bottom: `const { ask, dialog } = useConfirm()`
  (`design-system/daylight/components/ConfirmDialog.tsx`). iOS can't open it while a sheet is leaving,
  so close the sheet first (`useAfterSheet`). Where Undo exists it stays. Two exceptions: one set of an
  exercise has only Undo (speed at the gym), and deleting the account has its own two pages and the
  password.
- **The main button is orange** on every page (`Button` "primary", `Action` "primary").
- **A priority is one small filled star.** Screen readers hear "Priority".
- **Life is squares**, two in a row (`features/app-shell/LifeTiles.tsx`). A new module adds one
  `LifeTile` to `app/(app)/(tabs)/life.tsx`: icon, one small picture, name, one or two lines.
- **The mic and T slide away** while someone scrolls down and come back when scrolling up
  (`DayScreen` `onScrollAway`). With a screen reader on they stay.
- **What scrolls under the clock fades** (`HeaderFade`), it is not cut.
- **A sheet's scroll area reaches its edges**, so the shadow of a card in it is not cut.
- **After a page closes itself** (task done or deleted), the tab behind says so with Undo:
  `sayAfterwards` in `features/today/afterwards.tsx`. In memory only, forgotten on sign-out.

Two rules changed with this work:

- **Workout:** any workout of the plan finishes the day. One that was done before its turn is left out
  once when its turn comes: after Pull on a Push day comes Push, then Legs (`logic/schedule.ts`).
  Worked out on the phone from the finished workouts; nothing new is stored.
- **Plan:** the top card says the longest free time of at least an hour. Without one it says what the
  server suggests, as before.
