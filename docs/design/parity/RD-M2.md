# RD-M2 parity plan: Today and Plan in Daylight Pro

Status: **draft for founder review. No code is written until this is approved.**

## Milestone

- Milestone ID: RD-M2. Branch `rd/m2-today-plan` from `develop` at `f595b4c` (RD-M1 merged, #59).
- Screens in scope: Today (and its score breakdown sheet), Plan, the tab shell (glass tab bar, floating mic and Add, header), Focus and Review placeholders, launch (fonts, overlay, Daybreak icon and splash in `app.json`).
- Inventory areas: `FI-TODAY`, `FI-SCORE`, `FI-PLAN`, `FI-TAB`, `FI-HEAD`, `FI-X`, plus `FI-GAP-01, 02, 03, 10`. `FI-ROOT-02` (restoring screen) and `FI-QLOG` are only touched where noted.
- Pictures (`docs/design/pro/png/`): `pro-10-today--01…08`, `pro-11-plan--01…03`, `pro-13-everyday--08, 09`, `pro-01-launch--*`, `pro-00-direction-icon--board`, `pro-03-motion--board`.
- Rule check: behavior unchanged; no accessibility label and no `FI-COPY` text changes; the 12 journey tests are not edited; no backend change.

## Findings that shape this plan

1. **A row cannot complete itself from the data it has.** Today's items (`PlanSummary`) carry no `version`, and the existing complete call is `complete(item.version)`. So the row circle runs the same two existing calls the item page uses: load the item (`GET /plan/items/{id}`), then complete it with that version. Same mutation, same announcement ("Plan item completion confirmed."), same success haptic, same failure mapping; one extra read. No API change. Failures show in an error `Banner` above the list (mapped message and Support ID) because a row has no room for a notice.
2. **The journey tests pin 14 labels on the controls this milestone restyles** (table below). Every one is kept as the accessible name even where the visible text differs from the picture.
3. **Today currently has seven sections; the picture draws about four.** Per the template, every section the picture omits stays, restyled in Daylight (listed under "Not in the picture").
4. **The picture shows things the data cannot supply** and the spec says never to invent: "On track", "Win: Deep work done", Coach "Why this?" and "Not now" and "From your plan", dots on days with items, per-day Coach rules on Plan (COACH-M1 is backend), item titles in the score breakdown (the API gives "Plan item N"). None are built (see "Picture only").
5. **Quick Log must stay reachable** and `FI-TAB-05` says the tab bar's round button is the only way in. The Pro tab bar has no such button, and the floating Add opens the create form (`FI-TODAY-14`), not Quick Log. Proposal below (D1).

### Labels the journeys pin (all kept)

| Label or text                                              | Where               | How it is kept                                                                                                                       |
| ---------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Add plan item`, `Add by voice`                            | Today, Plan         | `FloatingActions` `addLabel` and `voiceLabel`                                                                                        |
| tab `Today` (selected), tab `Plan`                         | shell               | `FloatingTabBar` tabs with role tab and selected state                                                                               |
| `Open Notifications…`, `Open Profile`                      | header              | `ScreenHeader` `bellLabel` from the existing unread logic, `profileLabel`                                                            |
| `View <title>, <NOW/NEXT/LATER>` (`/^View Already today/`) | Today and Plan rows | new `accessibilityLabel` prop on `PlanRow` and `PlanCard`                                                                            |
| `Choose Plan date, YYYY-MM-DD`                             | Plan date chip      | chip `accessibilityLabel`                                                                                                            |
| `Previous calendar day`, `Next calendar day`               | Plan                | `DateStrip` `previousLabel`, `nextLabel`                                                                                             |
| `Done`, `Cancel`                                           | date picker         | `DateTimePickerSheet` confirm and close labels (new `confirmAccessibilityLabel` prop); visible text may read "Show Thursday, Dec 17" |
| `1 of 1 plan items completed`                              | score card          | rendered as one text node                                                                                                            |
| `Offline · showing previously confirmed information`       | stale banner        | `Banner` message, exact text                                                                                                         |
| `Planned` (and the other status words)                     | Plan rows           | new `status` prop on `PlanCard`, its own text node                                                                                   |

## Shell: tab bar and header (`FI-TAB`, `FI-HEAD`)

| Inventory ID               | Pro picture               | Where in the new design                                      | Action                 | Notes                                                                                   |
| -------------------------- | ------------------------- | ------------------------------------------------------------ | ---------------------- | --------------------------------------------------------------------------------------- |
| FI-TAB-01…04               | `pro-10-today--01`        | `FloatingTabBar`: Today, Plan, Focus, Review                 | restyle                | Same names, role tab, selected state, same navigation call                              |
| FI-TAB-05 Open Quick Log   | none                      | optional centre slot of the tab bar, between Plan and Focus  | keep (not in picture)  | See D1. Label, position and "always shown" unchanged                                    |
| FI-TAB-06, 07 placeholders | `pro-13-everyday--08, 09` | "Coming soon" card with tinted icon tile                     | restyle                | Copy replaced as `FI-GAP-10` already approves; see D6 for wording                       |
| FI-HEAD-01 title           | `pro-10-today--01`        | `ScreenHeader` greeting (Today); tab name as title elsewhere | restyle                | Greeting by hour and name unchanged                                                     |
| FI-HEAD-02 date            | `pro-10-today--01`        | `ScreenHeader` date line                                     | restyle                | Keep the long form ("Wednesday, December 16"); the picture abbreviates the month        |
| FI-HEAD-03 bell            | `pro-10-today--01`        | `ScreenHeader` bell                                          | restyle                | Full label including unread count, "count may be out of date" and the no-inbox variants |
| FI-HEAD-04 unread badge    | `pro-10-today--01`        | orange unread dot on the bell                                | restyle (needs OK, D4) | The number leaves the screen; it stays in the spoken label                              |
| FI-HEAD-05 profile         | `pro-10-today--01`        | avatar, initials as today                                    | restyle                | Label "Open Profile"                                                                    |
| FI-HEAD-06 one at a time   | none                      | unchanged `useShellDestination`                              | keep                   |                                                                                         |
| Floating mic and Add       | `pro-10-today--01`        | `FloatingActions` above the bar                              | move                   | Mic shown only when voice is available (`FI-VOICE-01`)                                  |

## Today (`FI-TODAY`)

Layout, top to bottom: header, stale banner (if any), Coach card (directly below the header, spec UX-003), score card with sun arc, daily status, Up Next rows, Top Priorities, Today's Wins, Today's Progress, floating actions and tab bar.

| Inventory ID                      | Pro picture                       | Where in the new design                                                    | Action                   | Notes                                                                                                                                                                                |
| --------------------------------- | --------------------------------- | -------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FI-TODAY-01 Daily status          | none (picture has "On track")     | quiet block under the score card: caption, status line, counts             | restyle (not in picture) | Exact strings. "On track" is not used: it is not in the data                                                                                                                         |
| FI-TODAY-02 status unavailable    | none                              | same block                                                                 | restyle                  | "No daily status yet." and section copy                                                                                                                                              |
| FI-TODAY-03 Next best action      | `pro-10-today--01`                | `CoachCard`                                                                | restyle                  | Title, reason and "Based on N eligible items; M remaining." exact. Caption stays "NEXT BEST ACTION" (D3). Per-code illustration is dropped (D5)                                      |
| FI-TODAY-04 Hero button           | `pro-10-today--01`                | `CoachCard` action                                                         | keep                     | "Create a plan item" or "View plan item"; only when the server lists the action; return focus kept                                                                                   |
| FI-TODAY-05 Score card            | `pro-10-today--01`                | `DaySummary`                                                               | restyle                  | "View score breakdown, N percent" or "…no score yet"; "No score yet" or "N%"; "X of Y plan items completed" as one text; "View breakdown →" kept as the right end of the footer line |
| FI-TODAY-06 Time zone missing     | `pro-10-today--07`                | `StateCard` notice                                                         | restyle                  | Same title, message, "Try again"                                                                                                                                                     |
| FI-TODAY-07 Today's Progress      | none                              | small card below the wins                                                  | restyle (not in picture) | Exact text, always shown                                                                                                                                                             |
| FI-TODAY-08 Up Next heading       | none                              | section label above the rows                                               | restyle                  | "Up Next" kept                                                                                                                                                                       |
| FI-TODAY-09 Up Next empty         | none                              | text in the section                                                        | restyle                  | "Nothing scheduled next" / "Your day is clear for now."                                                                                                                              |
| FI-TODAY-10 Item row              | `pro-10-today--01`                | `PlanRow` with NOW/NEXT/LATER from the server's label                      | restyle                  | Label `View <title>, <label>`; time line as today; disabled when the action is not listed                                                                                            |
| FI-TODAY-11 Top Priorities        | none                              | second `PlanRow` list, ring in strong accent                               | restyle (not in picture) | Heading, empty text, labels exact                                                                                                                                                    |
| FI-TODAY-12 Today's Wins          | `pro-10-today--01` ("Done today") | collapsible list of finished rows                                          | restyle                  | Heading and empty text exact; default expanded (D5)                                                                                                                                  |
| FI-TODAY-13 Quick Actions heading | none                              | none                                                                       | drop (needs OK, D4)      | The two buttons it labelled become the floating actions                                                                                                                              |
| FI-TODAY-14 Add button            | `pro-10-today--01`                | floating ink Add                                                           | move                     | Label "Add plan item"; origin and return focus kept                                                                                                                                  |
| FI-TODAY-15 Voice mic             | `pro-10-today--01`                | floating accent mic                                                        | move                     | Label "Add by voice"; entry `today`                                                                                                                                                  |
| FI-TODAY-16 Pull to refresh       | none                              | same                                                                       | keep                     |                                                                                                                                                                                      |
| FI-TODAY-17 Offline, no data      | none (closest `pro-10-today--05`) | `StateCard`                                                                | restyle                  | "You’re offline" copy and "Try again"                                                                                                                                                |
| FI-TODAY-18 Loading               | `pro-10-today--04`                | `Skeleton` blocks shaped like the layout                                   | restyle                  | Three groups keep their labels; static under Reduce Motion                                                                                                                           |
| FI-TODAY-19 Error                 | `pro-10-today--06`                | `StateCard` error with "Support ID: <id>" inside the card                  | restyle                  | Mapped message exact                                                                                                                                                                 |
| FI-TODAY-20, 21 Stale banner      | `pro-10-today--05`                | `Banner` (offline or error) with "Last confirmed <time>" and "Retry Today" | restyle                  | Four exact strings; alert role kept; Banner gains an optional detail line                                                                                                            |
| FI-TODAY-22 Settle-in             | none                              | staged entrance per Launch board (240 ms, 4 px, +60/+120/+180 ms)          | restyle                  | Off under Reduce Motion                                                                                                                                                              |
| FI-TODAY-30 Section copy          | none                              | unchanged messages                                                         | keep                     |                                                                                                                                                                                      |
| **FI-GAP-01** Row complete        | `pro-10-today--01`                | `CompletionCircle` on each incomplete row                                  | build                    | Finding 1. No Undo (PLAN-M1). Label "Complete <title>"                                                                                                                               |
| **FI-GAP-02** Empty day           | `pro-10-today--03`                | Coach actions become "Say it" and "Type it"                                | build                    | "Say it" label stays "Add by voice" (only when voice is available); "Type it" label stays "Create a plan item". D5 on what else is hidden                                            |

## Score breakdown (`FI-SCORE`)

| Inventory ID                  | Pro picture        | Where                                               | Action  | Notes                                                                                                                                       |
| ----------------------------- | ------------------ | --------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| FI-SCORE-01 heading           | `pro-10-today--08` | `BottomSheet look="daylight"` title and round close | restyle | Label "Today's score breakdown", focus moves to the heading                                                                                 |
| FI-SCORE-02 rule text         | none               | line under the title                                | restyle | exact                                                                                                                                       |
| FI-SCORE-03 score card        | `pro-10-today--08` | large percent plus `ProgressBar`                    | restyle | Exact strings incl. "No eligible plan items; a percentage cannot be calculated."                                                            |
| FI-SCORE-04 per-item cards    | `pro-10-today--08` | rows with an inert circle                           | restyle | "Plan item N", "Completed/Incomplete · E of W earned", "Assigned to the current local date." (picture shows titles the API does not return) |
| FI-SCORE-05 identifier toggle | `pro-10-today--08` | text button                                         | keep    | "Show item identifiers" / "Hide…"; expanded state                                                                                           |
| FI-SCORE-06 close             | `pro-10-today--08` | round close button                                  | restyle | Label "Close score breakdown"; focus returns to the score card                                                                              |

## Plan (`FI-PLAN`)

Layout: header (title, bell, avatar), date chip and Today chip, date strip, Plan Insight Coach card, daily summary, sections of plan cards, load more, floating actions.

| Inventory ID                    | Pro picture                | Where                                                                     | Action                   | Notes                                                                                                                 |
| ------------------------------- | -------------------------- | ------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| FI-PLAN-01, 03 Previous, next   | `pro-11-plan--01`          | `DateStrip` arrows                                                        | restyle                  | Labels "Previous calendar day", "Next calendar day"; date arithmetic unchanged                                        |
| FI-PLAN-02 Date button          | `pro-11-plan--01`          | date chip with calendar icon                                              | restyle                  | Label `Choose Plan date, YYYY-MM-DD`; text kept as today (D4); "Choose date" when none                                |
| FI-PLAN-04 Today button         | `pro-11-plan--01`          | "Today" chip                                                              | restyle                  | Re-reads the zone, stays on Plan (`FI-GAP-03`)                                                                        |
| FI-PLAN-05 Date picker          | `pro-11-plan--03`          | `DateTimePickerSheet` around the existing native picker                   | restyle                  | Heading "Choose Plan date"; confirm label "Done", close label "Cancel"; return focus                                  |
| FI-PLAN-06 `selectedDate` param | none                       | unchanged                                                                 | keep                     |                                                                                                                       |
| FI-PLAN-07 Zone refresh         | none                       | unchanged                                                                 | keep                     |                                                                                                                       |
| FI-PLAN-08 Zone missing         | `pro-10-today--07` pattern | `StateCard` notice                                                        | restyle                  |                                                                                                                       |
| FI-PLAN-09 Loading              | `pro-10-today--04` pattern | `Skeleton` groups                                                         | restyle                  | Three labels kept                                                                                                     |
| FI-PLAN-10 Offline or error     | `pro-10-today--06` pattern | `StateCard` + Support ID                                                  | restyle                  |                                                                                                                       |
| FI-PLAN-11 Stale banner         | `pro-10-today--05` pattern | `Banner` with "Retry refresh" or "Reload date from first page"            | restyle                  |                                                                                                                       |
| FI-PLAN-12, 13 Plan Insight     | `pro-11-plan--01`          | `CoachCard` labelled "Plan Insight" with the server's text and one action | restyle                  | "Add an item to this day" / "View recommended item". The picture's day-specific Coach text is COACH-M1                |
| FI-PLAN-14 Daily Summary        | none                       | compact card                                                              | restyle (not in picture) | exact strings                                                                                                         |
| FI-PLAN-15 Empty day            | `pro-11-plan--02`          | `EmptyState` with a labelled Add button                                   | restyle                  | "No items assigned to this date" / "Add a plan item when you’re ready."                                               |
| FI-PLAN-16 Sections             | `pro-11-plan--01`          | small section labels over `PlanCard`s                                     | restyle                  | "Scheduled", "Unscheduled", "Completed" and empty texts exact                                                         |
| FI-PLAN-17 Item row             | `pro-11-plan--01`          | `PlanCard` (stripe, title, time, PRIORITY)                                | restyle                  | Label `View <title>, <status>[, Priority]`; status as its own text; time range, "Times in <zone>", "Confirmed <time>" |
| FI-PLAN-18, 19 Completed        | none                       | collapse button and summary line                                          | restyle                  | Exact                                                                                                                 |
| FI-PLAN-20, 21 Load more, count | none                       | `Button`, caption                                                         | restyle                  | Exact                                                                                                                 |
| FI-PLAN-22 Add                  | `pro-11-plan--01`          | floating Add                                                              | move                     | Label "Add plan item"; create form with `origin=plan` and the date                                                    |
| FI-PLAN-23 Voice                | `pro-11-plan--01`          | floating mic                                                              | move                     | Entry `plan`, date = selected date                                                                                    |
| FI-PLAN-24 Day change           | none                       | 230 ms fade, 150 ms under Reduce Motion                                   | keep                     |                                                                                                                       |

## Cross-cutting (`FI-X`)

| ID                      | Where it is checked                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| FI-X-01 light and dark  | every new piece, screenshots in both                                                                          |
| FI-X-02 Dynamic Type    | stacking rules kept: Coach and score stack above 1.4, row text wraps; gallery-style check at the largest size |
| FI-X-03 44 pt targets   | rows, circle, strip days, chips, bar                                                                          |
| FI-X-04 Reduce Motion   | launch, settle-in, tab pill, circle, skeleton, day fade                                                       |
| FI-X-05 announcements   | completion from a row announces "Plan item completion confirmed."                                             |
| FI-X-06 return focus    | score sheet, picker, item open (same `useReturnFocus` calls)                                                  |
| FI-X-07 pull to refresh | Today, Plan                                                                                                   |
| FI-X-08 haptics         | row completion uses the existing success haptic (the Pro light-then-success pair is D7)                       |
| FI-X-10, 11, 12         | offline model, Support ID, time zone: unchanged logic                                                         |

## Launch, fonts, icon, splash

- **Fonts at the root:** `useDaylightFonts()` in the root layout; the native splash stays up until the fonts are ready. No Today code waits for them beyond that.
- **Launch overlay** (`pro-01-launch`, `pro-03-motion`): arc draws 280 to 640 ms, sun arrives, wordmark rises at 820 ms (selection haptic), hand-off at 1040 ms, Today settles by 1250 ms. Tap skips. Reduce Motion: one 150 ms crossfade. Today mounts and fetches underneath from the first frame, so the overlay never delays loading; it never runs past 1.25 s. See D2 for the one conflict in the wording.
- **`app.json`:** `ios.icon` becomes `{ light, dark, tinted }` from `assets/daybreak`; Android adaptive foreground and monochrome with background `#1D2430`; `expo-splash-screen` image `splash-mark-light.png`, ground `#F4F6F8`, dark variant `splash-mark-dark.png` and `#12161D`. **Needs a dev-client rebuild** (I will rebuild the simulator build locally for screenshots; no EAS).
- `src/test/native-brand-assets.test.ts` and `scripts/brand-validate.mjs` pin the old `assets/brand` wiring. They are updated to the Daybreak set. They are not journey tests.

## Not in the picture (stays, in Daylight style)

Daily status block, Today's Progress, Top Priorities, Up Next heading, Daily Summary, Plan section headings, completed collapse, load more and counts, bell and avatar on Plan, Quick Log button, stale banner detail, Support ID lines, section state messages.

## Picture only (not built)

| Picture                                            | Decision                                                      |
| -------------------------------------------------- | ------------------------------------------------------------- |
| "On track" status and "Win: …" text                | not built (no data); footer shows the real completed count    |
| Coach "Why this?", "Not now", "From your plan"     | not built (no server support); `CoachCard` gets no handlers   |
| Dots on days with items                            | not built (the API returns one date at a time)                |
| Day-specific Plan Coach text                       | not built (COACH-M1)                                          |
| Item titles in the score breakdown                 | not built (API returns "Plan item N")                         |
| Undo toast action                                  | not built (PLAN-M1)                                           |
| Launch hand-off onto the score arc when signed out | the signed-out landing is RD-M4; the overlay just fades there |

## Labels that change

None to accessible names. Visible-only changes needing your OK are D3 and D4.

## Component additions (small, inside `src/design-system/daylight/`)

`PlanRow` and `PlanCard`: `accessibilityLabel`, and `status` (card). `DaySummary`: allow "No score yet" and a footer with a right-hand link. `CoachCard`: an evidence line under the reason. `Banner`: optional detail line. `DateTimePickerSheet`: `confirmAccessibilityLabel`. `StateCard`: action optional. `ScreenHeader`: date optional (title-only mode). `FloatingTabBar`: used with the centre slot. Each gets a test in both modes.

## Old pieces to delete once unused (finalised by `grep` after the build)

`ShellTabBar`, `ShellHeader` (if only Today, Plan, Focus and Review used it), the old score ring, Today's hero illustration set and the Today and Plan card styles, plus the four wired PNGs in `assets/brand` (app icon, two adaptive layers, splash). Kept because other screens still use them: `Button`, `Card`, `Screen`, `ErrorState`, `TextInput`, `IconButton`, `POSIcon` (RD-M3 and RD-M4). Unit tests of removed pieces are removed with them; tests of kept behavior keep their labels.

## Build order and checkpoints

1. Fonts, `app.json`, rebuild. 2. Shell (tab bar, header, floating actions, placeholders). 3. Today. 4. Plan. 5. Launch overlay. 6. Delete unused pieces. 7. Screenshots (light, dark, largest text), self-check against this table.

## Decisions needed

| #   | Question                                                                                                                                                                         | Recommendation                                                                                                                                                                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Where does Quick Log live?                                                                                                                                                       | Centre slot of the tab bar, a 44 pt round button with the grid icon, label "Open Quick Log" unchanged. The other options change behavior: making the floating Add open Quick Log breaks `FI-TODAY-14`; a long-press is not discoverable or accessible |
| D2  | "1.25 s on every cold start" and "never delays Today once its data is ready" can disagree when data is ready at 0.4 s                                                            | Read it as: Today loads underneath from the first frame; the overlay lasts at most 1.25 s and a tap ends it at once. Data ready early does not shorten it unless the person taps                                                                      |
| D3  | Coach caption: the picture says "COACH · NEXT BEST ACTION", the app says "NEXT BEST ACTION"                                                                                      | Keep the app's text (no copy change); add the sun icon only                                                                                                                                                                                           |
| D4  | Visible changes: the bell's number becomes a dot; "Quick Actions" heading goes; the Plan date chip keeps "Thu, Dec 17, 2026" (picture: "Dec 2026")                               | Approve the first two; keep the date text                                                                                                                                                                                                             |
| D5  | Today picture simplifications: drop the per-code Coach illustration; "Today's Wins" starts expanded (picture: collapsed); empty day keeps score and status (picture: only Coach) | Approve all three so behavior and tests stay as they are                                                                                                                                                                                              |
| D6  | Wording for the Focus and Review "coming soon" cards                                                                                                                             | Use the picture's: "Coming soon" and "Focus sessions will live here. For now, plan your deep work on Today." Review: "Coming soon" and "Your evening review will live here. Today already shows what you finished."                                   |
| D7  | Completion haptic: today success only; Pro says light on press then success at 240 ms (RD-M1 decision: Pro)                                                                      | Switch rows and the item page to the Pro pair together, in this milestone                                                                                                                                                                             |
| D8  | Old `assets/brand` PNGs: delete the four wired ones now, keep `source/` and the generator until RD-M5                                                                            | Yes                                                                                                                                                                                                                                                   |
