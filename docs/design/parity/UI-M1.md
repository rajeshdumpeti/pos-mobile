# UI-M1 plan and parity list

Status: **built, uncommitted.** Approved with these decisions: Say it again may run from the review card and the clarifying step (never while saving, never with an unknown outcome, and it clears the old proposal and heard words first); journeys may go through Quick Log; "Ends" joins the line under the title; a day with only completed items keeps the title, Open Plan and "N completed".

Repo: `pos-mobile`, branch `feat/ui-m1-daily` (clean, on `develop` at `ab2dd98`). Rules: CLAUDE.md, no new package, no backend change, no commit, no rebase. Journey tests change only where this plan says so, and no check is weakened.

The source `docs/design/whole-app/PROMPT-1.md` does not exist in the repo. This plan is built from the milestone text pasted into the chat and its six screenshots.

## What I will build, in order

1. **Shared pieces first:** new icons (sunrise, bars, type, drop, meal, dumbbell, card, scale, smile; the set goes from 29 to 38), a `DaySwitch` (52×32 pill, green when on, 44 pt target, role `switch`), a `dayButtonLabel(date, zone, now)` function for "Add to today / tomorrow / Wednesday / Jan 4", a Life route, and a PlanRow list layout.
2. **Bottom bar.**
3. **Today list.**
4. **New / Edit item.**
5. **Item.**
6. **Quick Log.**
7. **Voice review.**
8. **Tests, journeys, `.maestro` flows, docs.**

## 1. Bottom bar: before and after

| Today has                                                                                       | After                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tabs Today, Plan, Focus, Review (role `tab`, selected state, haptic, no-op on the selected tab) | Order Today, Plan, **+**, Life, Review. Same roles, selected state, haptic and no-op.                                                                                  |
| Round orb "Open Quick Log" between Plan and Focus, 58 pt, lifted 14 pt, grid icon               | Ink circle, 52 pt, white plus, inside the bar and not raised. Same spoken name and one-tap-at-a-time rule.                                                             |
| Bar 62 pt, 16 pt from the edges, blur plus Reduce Transparency fallback                         | Bar 66 pt. Blur and fallback kept. `sizes.tabBar` 62→66, so `contentBottom`, `actionsBottom` and `contentBottomWithActions` move with it.                              |
| Icons sun, cal, target, checkCircle                                                             | sunrise, cal, grid (Life), bars (Review). Selected tab is an `accentSoft` pill with `accentStrong` icon and label.                                                     |
| `focus.tsx` placeholder                                                                         | **Removed.** New `life.tsx` with `ComingSoonScreen` ("Life", "Your life areas will live here: nutrition, workout, money, health and focus."). Review keeps its screen. |
| `routes.app.focus`                                                                              | `routes.app.life`. Update `navigationPolicy.test.tsx` and `.maestro/60-tabs.yaml`.                                                                                     |

## 2. Today, list only

Unchanged: header, Coach card, score, Daily Status, Today's Progress, empty day (with "Say it" and "Type it"), banners, loading, offline, error, score breakdown sheet.

| Today has                                                                                                                                                                                                                                                  | After                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Up Next (4 rows, NOW bar, star chip)                                                                                                                                                                                                                       | One card "Rest of today" with an "Open Plan" link (Plan on today's date, same navigation as now). Rows: Up Next items in order, then Top Priorities not already shown. An item never appears twice.                         |
| Top Priorities (de-duped)                                                                                                                                                                                                                                  | Merged into the list above.                                                                                                                                                                                                 |
| Wins fold "N completed"                                                                                                                                                                                                                                    | Below the card: green check, "N completed", chevron. N = larger of `daily_status.completed` and the wins returned. Open shows the wins; if fewer than N are listed, the list ends with a link to Plan.                      |
| "+N more in Plan" row                                                                                                                                                                                                                                      | Last row when N > 0. N = larger of `up_next.hidden_count` and (`daily_status.remaining` minus rows shown). `remaining` is used only when `daily_status` is available. Still hidden while loading, failed, offline or stale. |
| Row: NOW bar, star, tag, meta line                                                                                                                                                                                                                         | Row: circle, title, time on the right ("Anytime" when none). Under the title "Priority", "Now" or "Now · Priority".                                                                                                         |
| Row actions: open, complete, completing, failure Banner, Support ID, retry-after, review-latest flow, return focus, spoken name `View <title>, NOW, Priority`, disabled open when the action isn't listed, complete off when offline or review is required | All kept. The spoken name keeps its pieces.                                                                                                                                                                                 |
| Section messages (error, partial, stale, unavailable, no data)                                                                                                                                                                                             | Still shown for each of Up Next, Top Priorities and Wins that carries one, with the same copy.                                                                                                                              |
| Floating mic and "Add plan item" on Today                                                                                                                                                                                                                  | **Removed from Today only.** Kept on Plan. The route to add an item and to voice is now bar "+" → Quick Log.                                                                                                                |

## 3. New item / Edit item

| Today has                                                                                                                                                                                                                                                           | After                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header "Create plan item" / "Edit plan item", Back                                                                                                                                                                                                                  | Round X on the left, "New item" / "Edit item" centred. X keeps the blocked-while-saving rule and the leave guard.                                    |
| "Essential" heading, field "Title"                                                                                                                                                                                                                                  | Label "What do you want to do?", 54 pt field, radius 18, `accentStrong` border when focused. Same maxLength 200, error text, autofocus and Done key. |
| "Schedule a time" checkbox                                                                                                                                                                                                                                          | Card 1 rows: Date, "Set a time" switch, Starts, Ends.                                                                                                |
| "Importance", "Mark as a priority" checkbox                                                                                                                                                                                                                         | Card 2: "Priority", small line "Shown first on Today", switch.                                                                                       |
| Footer "Create plan item" / "Save changes"                                                                                                                                                                                                                          | "Add to today / tomorrow / Wednesday / Jan 4" (day in the draft's time zone), "Save changes" when editing.                                           |
| Validation and focus on errors, drafts, Remove end time, End date row, Earlier/Later choice, offline banner, duplicate-save guard, version-conflict review card, unresolved-creation card, completed-item message, reload, leave guard, voice prefill, entry source | All kept as they are.                                                                                                                                |

## 4. Item

| Today has                                                                          | After                                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header "Plan item", Back                                                           | Back, "Item", "Edit" text button on the right (44 pt). Hidden for a completed item, disabled while busy, offline, review required or error, as the bottom Edit button is now. |
| Footer "Complete plan item" + "Edit"                                               | One main button, check icon + "Mark as done". Edit leaves the footer.                                                                                                         |
| Title, "Planned"/"Completed" pill, Priority pill                                   | Large title, "Priority" under it when it applies. The "Planned" pill goes. Completion is still shown by the Completed card.                                                   |
| Cards "Assigned", "Scheduled", "Ends …", "Time zone details"                       | One card with Date and Time rows. "Ends …" line and the time zone row (only when it differs from the phone's) kept.                                                           |
| Completed card, offline banner, reload, failure, review card, skeleton, invalid id | All kept.                                                                                                                                                                     |
| Focus session                                                                      | **Not added.**                                                                                                                                                                |

## 5. Quick Log

| Today has                                                                               | After                                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header "Quick Log", back icon                                                           | Round X on the left, "Quick Log", heading "What's on your mind?".                                                                                                                                                 |
| Tiles "Say it" (voice) and "Type it" (create), side by side                             | Two tiles, 148 pt, radius 26, small lines “Call mom at 6” and "Add to your plan". Same handlers, spoken names ("Add by voice", "Create a plan item") and capability checks. Without voice, Type it is full width. |
| "Open a plan item from Today…" line, "COMING LATER" pills (Water, Mood, Workout, Spend) | "Log something" with "Coming soon", six inactive tiles (Water, Nutrition, Workout, Spending, Weight, Mood), 3 columns, 92 pt. Spoken "Water, coming soon". Last line "Nothing is saved until you confirm it."     |
| Offline, time zone, loading skeleton, failure with Reload, "No supported quick actions" | All kept.                                                                                                                                                                                                         |

## 6. Voice review (the review step only)

| Today has                                                                                                                                                                                           | After                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "Review the task" header, "Heard" caption, Title, clarification chips and alerts, hints, ScheduleFields chips, priority chip, notice, "Still trying to confirm this…", Add, Cancel, Type it instead | Header "Check before adding" with an X that calls Cancel. "You said" and the sentence (Manrope 22). One card: Title (editable, shows its error), Date, Time, Priority switch. Every question, hint, notice and "Still trying…" kept. |
| "Add" / "Adding…", disabled until questions are answered                                                                                                                                            | The same day-named button, same disabled rule, "Adding…" while saving.                                                                                                                                                               |
| —                                                                                                                                                                                                   | "Say it again", and a shield line "Your voice is turned into text on your iPhone. POS never keeps the audio." "Type it instead" stays as a small text button.                                                                        |

## Conflicts to settle before I build

1. **"Say it again".**
   - The existing retry (`tryAgain`) only runs from the failed phase. The review step needs it too.
   - That is a one-line widening of a guard in the session controller. The state it resets and the audio and storage rules don't change.
   - You said not to change session logic. I'd make this one-line change unless you say no.
2. **Journey tests need more than the voice path.**
   - Removing "+" from Today changes the way J02, J07b, J09b and J11 reach "Add plan item" (bar "+" → Quick Log → Type it). J01 also waits on it.
   - Labels and roles change in several places: "Back from Plan item" becomes "Back from Item", the header "Create plan item" becomes "New item", "Title" becomes "What do you want to do?", checkboxes become switches, "Complete plan item" becomes "Mark as done", "Review the task" becomes "Check before adding", and the form and voice Add buttons become day-named.
   - I will change only these wordings and paths, and no assertion gets weaker. The files touched: J01, J02, J03, J04, J05, J07, J08, J09, J11, J12 and the `.maestro` flows.
3. **A row's meta and "Ends …" line.** The new row shows the time on the right and "Priority"/"Now" under the title. The "Ends …" line has no place in the spec, so I'd keep it as a third small line under the title unless you want it dropped.
4. **A day with only completed items.** The card has no rows. I'd hide the "Rest of today" card and keep only the "N completed" line.

## Tests to add or change

- **Unit:** list order without duplicates; the "+N more" number; the completed count; the day-named button across midnight and time zones; inactive log tiles; "Say it again".
- **Replaced:** the `smartStack` tests.
- **Components and screens:** switch and icon tests, `navigationPolicy.test.tsx`, the Today, form, detail, Quick Log and voice screen tests.
- **Contrast:** icon, switch and tile contrast at 3:1 and text at 4.5:1 in light, dark and Reduce Transparency.

## Not verified until built

Simulator or phone look, Dynamic Type at the largest size, VoiceOver order, and the Maestro flows (they've never fully passed).

## Built: where it differs from the design

- **Weekday names:** "Add to Wednesday" is used for 2 to 6 days ahead. Seven days ahead would repeat today's weekday, so it reads "Add to Jan 4".
- **Voice card time rows:** the screenshot's single "Time" row is split into "Set a time", "Starts" and "Ends", the same rows as the form, so no value is uneditable.
- **Title inside the voice card:** the editable Title field sits in the same card above Date.
- **Rows:** the NOW bar and star chip from the earlier round are gone; `Now · Priority · Ends 3:30 PM` is one wrapping line. NEXT and LATER are no longer shown, but stay in the spoken name.
- **Spoken name of a priority row from Top Priorities:** it now ends ", Priority" like the rows from Up Next.
- **Quick Log:** the line "Open a plan item from Today to view, edit or complete it." is replaced by the new last line.
- **Completed rows:** time on the right, "Completed" under the title.
- **Tab bar:** 66 pt, the selected pill is `accentSoft`, and `sizes.tabBar` moves the content padding and the Plan floating buttons with it.

Journey changes, line by line: `UI-M1-journey-changes.md`.
