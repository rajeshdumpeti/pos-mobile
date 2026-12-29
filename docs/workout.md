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

Built (parts 1 to 5): make a plan, own plan, change, delete, the week. Training at the gym with rest
timer, swap, skip, pause, finish, the next step with its reason, and without a signal. Missed days
and "not today", own numbers for next time, one exercise over time, history, corrections, deleting,
how a rest day felt. The coach on Today, one reminder on training days, and the weekly report.

Tell your coach, and the finishing touches: see below.

Not built: marking a set as done by voice, and buttons on the reminder itself, such as "In 1
hour" (the reminder engine has none).

## Tell your coach

One button on the Workout page and at the gym. It hears three things: when, which workout, and which
exercises with weight, reps and sets. Approved by the founder on 2026-12-29.

- Speaking **adds**. It never marks a set as done.
- Nothing is saved before Add. Rows appear while someone speaks. Undo takes all of it back.
- What is not sure is a question: "this evening", "dumbbell", or a name POS does not know. A weight
  is never guessed: it is the last one, or empty until the gym.
- It counts for today only and never changes the plan. The server keeps it as a day setup
  (`PUT /workout/days/{date}/setup`), and `daySetup.ts` lays it over the plan. A server without day
  setups hides the button before a workout.
- A time that was said gives one reminder on that day, also when the daily reminder is off. The sheet
  says whether it will really come.
- At the gym the exercises go into the workout on the phone, so no signal is needed.
- Where the phone can't listen, the same sentence can be typed.
- The task mic on Today and Plan stays. When it hears an exercise, it offers "Add to my workout".
- The person's changes by hand are the same thing: the time, the workout and each exercise on the
  Workout page.

- It is always in the same place: at the bottom of the Workout page and beside the big button at the
  gym. Once today's workout is done it prepares the next training day, or tomorrow. "Tomorrow" can
  also be said. "At 6" on another day is a question: morning or evening. Without a plan, what is said
  starts a workout.
- "Same as last time" keeps every number for that day.

Not yet: "only 20 minutes", and keeping an added exercise in the plan.

Files: `logic/say.ts` (what a sentence means), `logic/talk.ts` (questions, numbers, what is added),
`logic/daySetup.ts`, `tell/` (the sheet and its provider), and in Voice `listening/listener.ts` (the
microphone for a module with words of its own) and `setOffer`.

## Finishing touches (`feat/workout-finish`, approved 2026-12-29)

- **1 rep more each time** (5 seconds for a plank). At the top of the plan's reps: a little more
  weight and 2 reps fewer. It goes on from what was really done. `logic/pace.ts` is the switch
  "A little more / Same as last time". It is kept as numbers for one day.
- **Add something**, on today and the next 7 days, also on a rest day: pick or write a name, count by
  weight and reps, reps, minutes, steps or seconds. Without a chosen workout, an exercise on a rest
  day is an extra (`extrasOn`): it never brings the plan's workout, takes no turn and is never missed.
- **Steps** are typed by the person. Reading them from the phone needs Apple Health and a new build.
  Needs the server migration `0017_workout_steps`.
- **Body pictures** (`BodyPicture.tsx`, `logic/body.ts`): our own drawing, no package. They show the
  part of the body, never how to do an exercise. A workout lights every part it trains.
- **The light** (`useFlyingLight` in the design system) leaves a finished task, glass, set or workout
  and lands where it is counted. Off with reduced motion. Kind words are in `logic/praise.ts` and
  `today/board/logic/kindWords.ts`: small for small things, big only for a finished workout.
- "See my day" on the finish page opens Today, where the workout flies into the sun once
  (`today/board/arrival.ts`).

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
  - `today.ts`: what the coach on Today can say about training. The order of the coach is in
    `src/features/today/board/logic/coach.ts`.
  - `week.ts`: the weekly report. `components/WeekReport.tsx` shows it and stands on its own, so the
    Review page can use it.
  - `dayReminder.ts`: one message on each open training day of the next week.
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
- `TrainingReminders.tsx`: makes the waiting reminders match the plan. `data/reminderChoice.ts`: on
  or off, the time, and whether the message names the workout.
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
how a rest day felt. Since day setups, also what was prepared for today. It is replaced by every answer of the server and deleted on sign-out, for
another account and when Workout is switched off. Deleting an account signs out, so it goes then
too.

What is said to the coach lives in the open sheet only. The words are never stored, logged or sent.
Only the exercises, the workout and the time the person adds go to the server.

The reminder choice (on, time, show the name) is kept per account under
`@pos/workout/reminder/v1/<account>` and has no other content.

POS gives no advice about pain or health and does not show how to do an exercise (founder's
decision, 2026-12-27).

## Removing Workout

Turning a switch off hides it. To remove the code, revert the `feat/workout` merge. Outside its own
folders, Workout touches only: the Life route (its square is `components/LifeWorkoutTile.tsx`), the
signed-in layout, `WorkoutCopyGuard` in the root layout, the Today board's row, the reminder target
`training`, `app-shell/LifeTabBar.tsx`, the API client's allowed paths, the API contract and its
generated types, and the env switch.
