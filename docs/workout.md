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

Built: make a plan, own plan, change, delete, the week, and the days around today. Still to come on
the same branch: logging at the gym, rest timer, history, missed days, the Today card, the reminder,
the weekly review and working without a signal.

## Structure: `src/features/workout/`

- `logic/`: pure rules with tests, no React and no network.
  - `exercises.ts`: the list. Keys are stored in every workout: never rename or reuse one.
  - `planMaker.ts`: four answers in, a plan out. The same answers always give the same plan.
  - `schedule.ts`: whose turn it is, worked out from finished workouts, skips and training days.
  - `coach.ts`: the next weight and reps, always with a reason. Fixed rules, no AI.
  - `draft.ts`, `units.ts`, `dates.ts`, `words.ts`: the form, units, dates and every sentence.
- `data/`: checked API access and React Query hooks. One shared answer feeds every card and screen.
- `components/`, `screens/`: the interface. `Touch.tsx` is the tap feedback of every button.
- `PlanDraftProvider.tsx`: the plan being changed, in memory only, saved by one button.
- `WorkoutRuntime.tsx`: mounted once; keeps the shared answer fresh.

The rules run on the phone so the coach also works in a gym without a signal. The server stores and
protects facts (`docs/workout.md` in `pos-backend`).

## When something goes wrong

| What happens                  | What people see                                            |
| ----------------------------- | ---------------------------------------------------------- |
| No signal, plan already open  | The plan stays, with one line that says there is no signal |
| No signal, nothing loaded yet | A calm card and Try again                                  |
| No signal while saving        | Every change stays; the same button saves it later         |
| The answer got lost           | Tap again. The server never saves the same plan twice      |
| Changed on another phone      | Open the newest                                            |
| Server problem                | Try again, and a support ID                                |
| Leaving with unsaved changes  | Keep editing, or Leave                                     |
| Something removed by mistake  | Undo                                                       |

## Privacy

Weights, reps and notes are personal. They are never logged. In this part nothing is written to the
phone's storage: the plan is read from the server. POS gives no advice about pain or health and does
not show how to do an exercise (founder's decision, 2026-12-27).

## Removing Workout

Turning a switch off hides it. To remove the code, revert the `feat/workout` merge. Outside its own
folders, Workout touches only: the Life route (and one optional slot in `LifeWithPrograms`), the
signed-in layout, `app-shell/LifeTabBar.tsx`, the API client's allowed paths, the API contract and
its generated types, and the env switch.
