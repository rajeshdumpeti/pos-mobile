# Workout

A training plan with a coach that remembers. It lives inside Life. The coach makes the plan from
four questions, or people build their own.

## Switches

Both must be on. With either one off the app looks and behaves as it did before Workout.

| Where  | Setting                            | Default |
| ------ | ---------------------------------- | ------- |
| App    | `EXPO_PUBLIC_WORKOUT_ENABLED=true` | off     |
| Server | `WORKOUT_ENABLED=true`             | off     |

- App switch off: Life shows what it showed before, the `/workout` routes go to Life and no request
  is made.
- Server switch off: the server answers `workout_not_enabled` and the card disappears.

## Status

Built: make a plan, own plan, change, delete, the week and the days around today (parts 1 and 2).
Training at the gym: sets, rest, swap, skip, pause, finish, the next step with its reason, a note,
and finishing without a signal (part 3). Missed days and "not today", own numbers for next time, one
exercise over time, history, corrections, deleting, and how a rest day felt (part 4). Still to come:
the Today card, the reminder and the weekly review (part 5). Saying a set out loud is planned as its
own step.

## Structure: `src/features/workout/`

- `logic/`: pure rules with tests, no React and no network.
  - `exercises.ts`: the list. Keys are stored in every workout: never rename or reuse one.
  - `planMaker.ts`: four answers in, a plan out. The same answers always give the same plan.
  - `schedule.ts`: whose turn it is, worked out from finished workouts, skips and training days.
  - `coach.ts`: the next weight and reps, always with a reason. Fixed rules, no AI.
  - `training.ts`: one workout as it happens. Every tap is a pure function from one state to the
    next. `finish` turns it into what the server stores, `withUnsent` lets the plan and the coach
    already count a workout that is still on the phone.
  - `days.ts`: which missed day is asked about, what can happen with it, and how to undo that. Only
    the last one, for less than a week: missed days never pile up.
  - `records.ts`: finished workouts: the best set, a correction, how long one can be corrected.
  - `restReminder.ts`: the message when the rest is over.
  - `draft.ts`, `units.ts`, `dates.ts`, `words.ts`: the form, units, dates and every sentence.
- `data/`: checked API access and React Query hooks. One shared answer feeds every card and screen.
- `data/useRecords.ts`: history page by page, and one finished workout.
- `data/planCopy.ts`, `data/usePlanCopy.ts`: the copy of the plan on the phone, see Privacy.
  `WorkoutCopyGuard.tsx` at the root deletes it on sign-out.
- `data/phoneStore.ts`: what is kept on the phone, see Privacy. `data/useStart.ts`: starts a
  workout.
- `TrainingProvider.tsx`: holds the workout that is going on, above all screens, so leaving the gym
  screen is only a pause. It writes every change to the phone and sends finished workouts by itself:
  at once, when POS opens or comes back, and when the signal is back.
- `components/`, `screens/`: the interface. `Touch.tsx` is the tap feedback of every button.
- `PlanDraftProvider.tsx`: the plan being changed, in memory only, saved by one button.
- `WorkoutRuntime.tsx`: mounted once; keeps the shared answer fresh.

The rules run on the phone so the coach also works in a gym without a signal. The server stores and
protects facts (`docs/workout.md` in `pos-backend`).

## When something goes wrong

| What happens                  | What people see                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------- |
| No signal, plan already open  | The plan stays, with one line that says there is no signal                       |
| No signal, nothing loaded yet | A calm card and Try again                                                        |
| No signal while saving        | Every change stays; the same button saves it later                               |
| The answer got lost           | Tap again. The server never saves the same plan twice                            |
| Changed on another phone      | Open the newest                                                                  |
| Server problem                | Try again, and a support ID                                                      |
| Leaving with unsaved changes  | Keep editing, or Leave                                                           |
| Something removed by mistake  | Undo                                                                             |
| No signal at the gym          | Training goes on. The finished workout waits on the phone and goes out by itself |
| POS was closed in the middle  | Continue, with every set still there                                             |
| A workout is sent twice       | The phone chose its ID, so the server stores it once                             |
| The server refuses a workout  | It stays on the phone, says why, and can be sent again or deleted                |
| Left open until the next day  | It ends with its last set                                                        |
| No space left on the phone    | One line says it while training                                                  |

POS closed completely and opened again without a signal: the plan and the last numbers come from the
phone's copy, and the coach works. Then "Do it today" starts the missed workout directly. Moving or
skipping a day, own numbers for next time and deleting need a signal, and say so. Corrections and
notes don't, but not from the copy: it has no notes, so saving a workout from it would delete them.

## Privacy

Weights, reps and notes are personal. They are never logged. The phone's storage has only the
workout that is going on, finished workouts that are not sent yet, and the length of the rest
(founder's decision, 2026-12-28), under `@pos/workout/v1/<account>`. A workout is deleted from the
phone as soon as the server has it. Signing out keeps unsent ones for the same account, so nothing
is lost. **When deleting an account is built, it must delete this key too.**

The phone also keeps a copy of the last overview (founder's decision, 2026-12-28), under
`@pos/workout/plan/v1/<account>`: the plan and the numbers of the last 40 workouts, without notes or
how a rest day felt. It is replaced by every answer of the server and deleted on sign-out, for
another account and when Workout is switched off. Deleting an account signs out, so it goes then
too.

POS gives no advice about pain or health and does not show how to do an exercise (founder's
decision, 2026-12-27).

## Removing Workout

Turning a switch off hides it. To remove the code, revert the `feat/workout` merge. Outside its own
folders, Workout touches only: the Life route (and one optional slot in `LifeWithPrograms`), the
signed-in layout, `WorkoutCopyGuard` in the root layout, the Today board's row, the reminder target
`training`, `app-shell/LifeTabBar.tsx`, the API client's allowed paths, the API contract and its
generated types, and the env switch.
