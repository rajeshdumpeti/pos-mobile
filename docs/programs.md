# Programs

A program is a plan the user follows day by day: 1 to 26 weeks, up to 10 daily habits worth 10
points in total. It lives inside Life. One program runs at a time.

## Switches

Both must be on. With either one off the app looks and behaves as it did before Programs.

| Where  | Setting                             | Default |
| ------ | ----------------------------------- | ------- |
| App    | `EXPO_PUBLIC_PROGRAMS_ENABLED=true` | off     |
| Server | `PROGRAMS_ENABLED=true`             | off     |

- App switch off: Life shows its "Coming soon" card, Today has no program card, the `/programs`
  routes go to Life and no request is made. Reminders left by an earlier build are removed.
- Server switch off: the server answers `programs_not_enabled`. The cards and reminders disappear.
- Reminders also need `EXPO_PUBLIC_REMINDERS_ENABLED=true` (see `docs/reminders.md`).
- Speaking a check-in also needs voice to be available. Typing always works.

## Structure

- `app/(app)/programs/`: route files only.
- `src/features/programs/`
  - `screens/`, `components/`: the interface.
  - `data/`: validated API access and React Query hooks. One shared answer feeds every card and
    screen. Changes run one after another and show only after the server confirms them.
  - `logic/`: pure rules (labels, draft checks, next step, spoken words, reminders), with tests.
  - `speech/`: one spoken check-in through the existing on-device recogniser.
  - `DraftProvider.tsx`: the form draft, in memory only.
  - `ProgramsRuntime.tsx`: mounted once; keeps data fresh and reminders matching.

The server owns scores, weeks and dates. The app never calculates a stored score.

## Reminders

| Type                | What                       | Planned ahead |
| ------------------- | -------------------------- | ------------- |
| `programs.habit`    | A habit with a reminder on | 3 days        |
| `programs.check_in` | The evening reminder       | 7 days        |

They are planned only a few days ahead because iPhone keeps a limited number of waiting
notifications. They are renewed each time POS opens. Habits already done and rest days get none.

## Privacy

- Spoken words are turned into text on the phone, shown for checking, and never logged. Audio is
  never kept. Nothing is saved until the user taps Save.
- The server stores habits, answers, the food note and the mood. Deleting a program deletes them.
- Food notes and mood are personal data. The privacy policy must mention them before other people
  use Programs.

## Removing Programs

Turning a switch off is enough to hide it. To remove the code, revert the `feat/programs` merge.
Outside its own folders, Programs touches only: the Life route, the signed-in layout, one line in
Today, the API client's allowed paths, the API contract and its generated types, the env switch,
and one new reminder type list entry and tap target.
