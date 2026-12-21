# RD-M3 parity plan: Everyday screens in Daylight Pro

Status: **approved by the founder with D1 and D2 changed (chips read "<name>, coming later"; Terms and Privacy Policy rows open the registration policy URLs and hide when a URL is missing). Built.**

## Milestone

- Milestone ID: RD-M3. Branch `rd/m3-everyday` from `develop` at `f5b3e53` (RD-M2 merged, #60; its tree equals the pushed branch).
- Screens in scope: Voice (sheet, review card, toast, all states), Quick Log, create and edit form (with the date and time pickers), item detail, Notifications inbox, Notification permission, Profile.
- Inventory areas: `FI-VOICE` (31), `FI-QLOG` (8), `FI-FORM` (31), `FI-DETAIL` (16), `FI-NOTIF` (16), `FI-NPERM` (9), `FI-PROFILE` (5): 116 IDs, plus `FI-COPY-01, 04, 07` and `FI-X` where touched.
- Pictures (`docs/design/pro/png/`): `pro-12-voice--01…22`, `pro-11-plan--03…10 and 13…20`, `pro-13-everyday--01…07 and 10…16`.
- Rule check: behavior unchanged; no accessibility label and no `FI-COPY` text changes; the 12 journeys are not edited; no backend change.

## Findings that shape this plan

1. **Voice copy, voice behavior and the voice controller do not change.** Only the look of `VoiceSheet`, `ListeningView`, `ReviewCard`, `VoiceToast` and `VoiceEntryButton` changes. Words come from `copy.ts`.
2. **The journeys pin these labels, all kept as accessible names:** `Add a task by voice`, `Continue`, `Not now`, `Listening…`, `Review the task`, `Title`, `Add`, `Cancel`, `Type it instead`, `Try again`, `3 AM`/`3 PM`, `Which time do you mean?`, `Mark as a priority`, `Schedule a time`, `Start time, …`, `Hour`, `Minute`, `PM`, `Done`, `Create plan item`, `Save changes`, `Edit`, `Complete plan item`, `Back from Plan item`, `Back from Edit plan item`, `All/Today/Plan notifications`, `Mark all all notifications as read`, `Notifications`, `Unread. Plan. …`, `Log Out`, `Open Profile`.
3. **The pictures show controls the app does not have.** Quick Log "Coming later" chips (Water, Mood, Workout, Spend); Profile "Privacy & data", "Terms of Service", "Privacy Policy" and "POS 1.0.0"; voice review chips worded "Time: pick one" and "Priority off". Per the template these are "picture only" until you approve them (D1, D2, D4).
4. **Profile and Notifications are right-hand side panels in code** (`ShellModalPanel`, 440 ms slide, scrim, Android back). The pictures draw them as full pages with a round Back button (D3).
5. **Only Voice uses the old `BottomSheet`.** `PlanningCard`, `PlanningButton` (`TodayVisuals.tsx`) are used by exactly these screens, so they can be deleted at the end. `AppText`, `Button`, `Screen`, `TextInput`, `Checkbox`, `POSIcon` stay: Auth and Onboarding (RD-M4) still use them.
6. **Notification permission has no entry point** (as you said) so it cannot be opened on a device. I check it with unit tests, and propose a dev-only gallery entry for pictures (D8).

## Decisions needed (D1 to D8, my recommendation first)

| #   | Question                                                                                                                                                      | Recommendation                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Quick Log: show the "Coming later" chips (Water, Mood, Workout, Spend)? They are display only and not in the app today.                                       | **Show, display only**, as the picture and RD-D3 do for onboarding. Not focusable, no tap. They are the only new words; say if you want them out.                                                                                                                 |
| D2  | Profile rows: the picture has Privacy & data, Terms of Service, Privacy Policy and "POS 1.0.0". Code has only Log Out and placeholder text.                   | **Avatar, name and Log Out only**, plus the app version line (read from `app.json`). No Privacy & data (RD-D4). Terms and Privacy Policy rows left out until you approve opening the existing URLs. The placeholder "Your profile content goes here." is removed. |
| D3  | Profile and Notifications: keep the right-hand panel (slide, scrim, Android back) or switch to full pages as drawn?                                           | **Keep the panel mechanics**, restyle inside it (round Back, Daylight rows). Same "Back from …" and "Dismiss …" labels. No navigation change.                                                                                                                     |
| D4  | Voice review: the picture shows date, time and priority as chips with new wording. Code has "Pick a date", "Pick a time" and a "Mark as a priority" checkbox. | **Chips with the current words and roles** (priority stays a checkbox for VoiceOver). Pro wording ("Time: pick one", "Priority off") is not used; copy stays from `copy.ts` and today's labels.                                                                   |
| D5  | Date and time pickers on the form (and Plan): wrap the native picker in the Daylight `DateTimePickerSheet`?                                                   | **Yes.** `NativePicker` renders inside `DateTimePickerSheet`; confirm label stays "Done", close stays "Cancel". Fixes Plan too (RD-M2 left it as it was).                                                                                                         |
| D6  | Old `BottomSheet`: delete the `current` look (Voice was its only user) and keep only the Daylight look?                                                       | **Yes, delete.** Also delete `PlanningCard`/`PlanningButton` (`TodayVisuals.tsx`) and their tests when nothing imports them.                                                                                                                                      |
| D7  | Voice haptics: Pro says start and stop are both light. Today stop is medium.                                                                                  | **Follow Pro**: start light, stop light, success on added (unchanged). Use `daylightHaptics`.                                                                                                                                                                     |
| D8  | Notification permission cannot be opened in the app. Add a dev-only (`__DEV__`) link in the component gallery so it can be seen and photographed?             | **Yes**, gallery only; not reachable in release. No product entry point is added.                                                                                                                                                                                 |

## Parity table

Action words: **keep**, **restyle** (same function and accessible name, new look), **move**, **drop**, **picture only**, **not in picture** (stays, drawn in the closest Daylight pattern).

### Voice (`FI-VOICE`, pictures `pro-12-voice--01…22`)

| Inventory ID        | Design picture / component                             | Action  | Notes                                                                                                                                                  |
| ------------------- | ------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FI-VOICE-01         | no picture (gate logic)                                | keep    | Both flags plus capability and device checks unchanged.                                                                                                |
| FI-VOICE-02         | `FloatingActions` mic, `CoachCard`/`EmptyState` Say it | keep    | Already Daylight from RD-M2; Quick Log and Plan entry restyled below.                                                                                  |
| FI-VOICE-03         | `BottomSheet look="daylight"`, drag handle             | restyle | `look="daylight"` everywhere; Android back and scrim dismiss unchanged.                                                                                |
| FI-VOICE-04         | `01` first use                                         | restyle | Copy from `copy.ts` word for word; `Continue`, `Not now` kept. `Button`, `DayText`.                                                                    |
| FI-VOICE-05, 06     | `02` listening                                         | restyle | Mic core breathes 1 to 1.08 with level, rings every 1.6 s, words fade in. Reduce Motion: static core, no rings.                                        |
| FI-VOICE-07         | `03` working                                           | restyle | `SunArcMark` pulses gently.                                                                                                                            |
| FI-VOICE-08, 09     | `04` review                                            | restyle | `TextField` Title, chips for date, time, priority (D4), `Button` Add (disabled until time answered), Cancel.                                           |
| FI-VOICE-10 to 16   | `04` review + question                                 | restyle | The question card is the dusk-tinted block with `Chip role="radio"` answers (`3 AM`/`3 PM`, weekday, repeated time, midnight). Wording from `copy.ts`. |
| FI-VOICE-17         | `05` review with a note                                | restyle | Hints as a quiet dusk `Banner variant="notice"`, never an error.                                                                                       |
| FI-VOICE-18         | `06` adding                                            | restyle | Card locked, one request; "Still trying" copy unchanged.                                                                                               |
| FI-VOICE-19         | `07` added                                             | restyle | `Toast` with View; sheet closes; success haptic. New row glow is Today and Plan's job (already there).                                                 |
| FI-VOICE-20         | `08` can't do                                          | restyle | `StateCard` pattern; rejection copy from code.                                                                                                         |
| FI-VOICE-21         | `10` permission off                                    | restyle | "Open Settings" and "Type it instead" actions kept.                                                                                                    |
| FI-VOICE-22, 23, 24 | closest `StateCard` / `Banner`                         | restyle | No individual picture for stopped, no zone, conflict; use the error pattern with the existing copy.                                                    |
| FI-VOICE-25         | `09` unknown outcome                                   | restyle | Honest copy unchanged.                                                                                                                                 |
| FI-VOICE-26, 28     | `04`, `10`                                             | keep    | Back to review and "Type it instead" (opens the form with the draft).                                                                                  |
| FI-VOICE-27         | `11` offline                                           | restyle | "You're offline. Reconnect, then tap Add." Add waits; voice still listens.                                                                             |
| FI-VOICE-29, 30, 31 | no picture (logic)                                     | keep    | Discards, purge, privacy: untouched. Privacy line stays visible where it is.                                                                           |

### Quick Log (`FI-QLOG`, picture `pro-13-everyday--01`, `10`)

| Inventory ID   | Design picture / component                      | Action       | Notes                                                                                                   |
| -------------- | ----------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------- |
| FI-QLOG-01     | sheet header "Quick Log" and round close        | restyle      | Stays a screen route (`presentation: card`); drawn as the Pro sheet look. Back label unchanged.         |
| FI-QLOG-02     | "Type it" tile                                  | restyle      | Visible "Type it"; accessible name "Create a plan item".                                                |
| FI-QLOG-03     | "Say it" tile                                   | restyle      | Visible "Say it"; accessible name "Add by voice". Hidden when voice is unavailable, as today.           |
| FI-QLOG-04     | hint under header                               | keep         | "Plan your day with supported actions." and "Open a plan item from Today to view, edit or complete it." |
| FI-QLOG-05     | `EmptyState`                                    | restyle      | "No supported quick actions are available."                                                             |
| FI-QLOG-06, 07 | `Banner variant="offline"` / `StateCard notice` | restyle      | Same copy, alert role kept.                                                                             |
| FI-QLOG-08     | `Skeleton` and `StateCard`                      | restyle      | "Loading supported actions", "Reload supported actions".                                                |
| (chips)        | "Coming later: Water, Mood, Workout, Spend"     | picture only | D1.                                                                                                     |

### Create and edit form (`FI-FORM`, pictures `pro-11-plan--04…06`, `14…16`, `03`, `13`)

| Inventory ID           | Design picture / component                 | Action  | Notes                                                                                                            |
| ---------------------- | ------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------- |
| FI-FORM-01, 02         | `ScreenHeader` style header, round Back    | restyle | "Create plan item"/"Edit plan item"; "Back from …" labels kept.                                                  |
| FI-FORM-03, 04         | `TextField` with 2 pt sunrise focus ring   | restyle | Label "Title"; error under the field: "Add a title (up to 200 characters)".                                      |
| FI-FORM-05 to 09       | `ListRow` rows in a `ListGroup`, `Chip`    | restyle | Date, Schedule a time, Start, End, End date, remove. Labels `Start time, …` kept. Priority stays a checkbox row. |
| FI-FORM-10, 11, 15     | `Banner variant="error"` / question card   | restyle | Schedule messages, repeated time choice, zone error; alert roles kept.                                           |
| FI-FORM-12             | `DateTimePickerSheet` around native picker | restyle | D5. "Done" and "Cancel" kept.                                                                                    |
| FI-FORM-13             | caption under rows                         | restyle | Zone note.                                                                                                       |
| FI-FORM-14             | section "Importance", "Mark as a priority" | restyle | Same label, visible "Priority" kept (J2, J5 pin it).                                                             |
| FI-FORM-16, 17         | `Button` primary, disabled until valid     | restyle | "Create plan item"/"Save changes"; validation under each field, save waits.                                      |
| FI-FORM-18, 19, 30, 31 | no picture (logic)                         | keep    | After create/edit, entry source, date default unchanged.                                                         |
| FI-FORM-20             | `Banner variant="offline"`                 | restyle | Alert kept.                                                                                                      |
| FI-FORM-21, 22         | `StateCard`, `Skeleton`                    | restyle | Invalid id, loading, load failure copy unchanged.                                                                |
| FI-FORM-23             | `Banner variant="notice"`                  | restyle | Completed item cannot be edited (existing copy).                                                                 |
| FI-FORM-24, 25         | `pro-11-plan--10` notice banner + `Button` | restyle | Version conflict and unresolved creation cards; review-latest flow unchanged.                                    |
| FI-FORM-26             | `Banner` with Support ID line              | restyle | Failure notice, same words.                                                                                      |
| FI-FORM-27, 28, 29     | no picture (logic)                         | keep    | Leave guard, draft keeping, voice hand-off.                                                                      |

### Item detail (`FI-DETAIL`, pictures `pro-11-plan--07…10`, `17…20`)

| Inventory ID         | Design picture / component                | Action    | Notes                                                                                                            |
| -------------------- | ----------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------- |
| FI-DETAIL-01         | header, round Back                        | restyle   | "Back from Plan item".                                                                                           |
| FI-DETAIL-02         | title and status                          | restyle   | "Planned"/"Completed" as its own text.                                                                           |
| FI-DETAIL-03, 04, 05 | `ListGroup` rows with icons               | restyle   | Assigned, Scheduled, time zone details.                                                                          |
| FI-DETAIL-06, 07, 08 | `Button` Complete, `Button` Edit          | restyle   | "Complete plan item" with light impact on press and success on confirmation (as RD-M2 did). Disabled rules kept. |
| FI-DETAIL-09         | `pro-11-plan--08` completed               | restyle   | "This completion is confirmed." kept (J3).                                                                       |
| FI-DETAIL-10, 11     | `pro-11-plan--09` `StateCard`, `Skeleton` | restyle   | "This item is no longer available." and load failure.                                                            |
| FI-DETAIL-12         | `Banner variant="offline"`                | restyle   | Alert kept.                                                                                                      |
| FI-DETAIL-13         | `Banner` error                            | restyle   | Action failure.                                                                                                  |
| FI-DETAIL-14         | `pro-11-plan--10` notice banner           | restyle   | "Load latest item for review" / "I reviewed the latest item".                                                    |
| FI-DETAIL-15, 16     | none                                      | not built | Undo and delete are gaps (PLAN-M1); picture says "No delete or undo yet". Nothing added.                         |

### Notifications (`FI-NOTIF`, pictures `pro-13-everyday--02, 03, 11, 12`)

| Inventory ID            | Design picture / component                                | Action         | Notes                                                                     |
| ----------------------- | --------------------------------------------------------- | -------------- | ------------------------------------------------------------------------- |
| FI-NOTIF-01, 02         | panel, round Back, "Notifications" heading                | restyle        | D3. "Back from Notifications", "Dismiss Notifications".                   |
| FI-NOTIF-03             | segmented filter All / Today / Plan                       | restyle        | Chips as a segmented control; labels `All/Today/Plan notifications` kept. |
| FI-NOTIF-04             | "N unread" live line                                      | keep           | Not in the picture; stays as a quiet caption (J10 pins "1 unread").       |
| FI-NOTIF-05             | "Mark all as read" text button                            | restyle        | Accessible name `Mark all all notifications as read` kept.                |
| FI-NOTIF-06             | `ListRow` with tile icon and unread dot                   | restyle        | Label `Unread. Plan. Dentist visit starts soon…` kept.                    |
| FI-NOTIF-07             | none (logic)                                              | keep           | Tap marks read and opens the item; unavailable item copy kept.            |
| FI-NOTIF-08             | group captions "TODAY" "EARLIER"                          | restyle        | Existing groups.                                                          |
| FI-NOTIF-09             | `pro-13-everyday--03` `EmptyState`                        | restyle        | "You're all caught up" with the sun set low on the right.                 |
| FI-NOTIF-10, 11, 12, 13 | `Skeleton`, `StateCard`, `Banner`                         | restyle        | Loading, error (alert), offline (alert), zone problems.                   |
| FI-NOTIF-14, 15, 16     | `Button` "Load more notifications", pull to refresh, bell | restyle / keep | Load more restyled; refresh and bell count unchanged.                     |

### Notification permission (`FI-NPERM`, pictures `pro-13-everyday--04, 13`)

| Inventory ID      | Design picture / component         | Action    | Notes                                                                                                        |
| ----------------- | ---------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------ |
| FI-NPERM-01       | round close                        | restyle   | Close label kept.                                                                                            |
| FI-NPERM-02 to 07 | `EmptyState`-style card, `Button`s | restyle   | Not asked, granted, provisional, ephemeral, denied, unsupported. Titles and bodies unchanged (`FI-COPY-07`). |
| FI-NPERM-08, 09   | `Button loading`, `Banner` alert   | restyle   | Busy and failures.                                                                                           |
| (entry point)     | none                               | keep none | Stays without an entry point; D8 adds a dev gallery link only.                                               |

### Profile (`FI-PROFILE`, pictures `pro-13-everyday--05, 06, 14, 15`)

| Inventory ID      | Design picture / component                     | Action       | Notes                                                                                  |
| ----------------- | ---------------------------------------------- | ------------ | -------------------------------------------------------------------------------------- |
| FI-PROFILE-01, 02 | panel, round Back, "Profile"                   | restyle      | D3. "Dismiss Profile", "Back from Profile".                                            |
| FI-PROFILE-03     | avatar, name                                   | restyle      | Placeholder text removed (D2). Name from the session, as the header does.              |
| FI-PROFILE-04     | `ListRow` red "Log Out"                        | restyle      | Visible and accessible name stay "Log Out"; loading and disabled; double taps ignored. |
| FI-PROFILE-05     | `pro-13-everyday--06` `Banner variant="error"` | restyle      | "We couldn't finish signing out. Try again."                                           |
| (rows)            | Privacy & data, Terms, Privacy Policy          | picture only | D2.                                                                                    |

## Deletions at the end (rule: delete what no screen uses)

`TodayVisuals.tsx` (`PlanningCard`, `PlanningButton`), `BottomSheet` `current` look and its test branches, `CompatiblePicker` old styling, and any `POSIcon` names no remaining screen uses. `Button`, `Card`, `Screen`, `TextInput`, `Checkbox`, `AppText`, `IconButton`, `ErrorState`, `POSIcon` stay until RD-M4 and RD-M5.

## Order of work

1. Component additions the screens need (segmented control, sheet-style header, ListRow variants), with tests. 2. Voice. 3. Quick Log. 4. Form and pickers. 5. Detail. 6. Notifications. 7. Notification permission and Profile. 8. Delete unused pieces. 9. Self-check.
