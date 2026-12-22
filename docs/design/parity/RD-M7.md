# RD-M7 plan: the glass look app-wide

Status: **confirmed (all five recommendations accepted) and built. Uncommitted, on `rd/m6-glass` (the founder asked for the changes on this branch). Build results are at the end.**

## Milestone

- Milestone ID: RD-M7. Branch `rd/m7-glass-global`, to be created from `rd/m6-glass` **after RD-M6 is committed** (it is still uncommitted, so branching now would carry its changes along). I never rebase; the founder rebases onto `develop` later.
- Rules (same as RD-M6): the code wins; behavior, copy, order and accessibility labels unchanged; no new package (`react-native-svg` and `expo-blur` are already installed); contrast measured (text 4.5:1, non-text 3:1) on the worst case; Reduce Transparency has a solid fallback; journeys J01–J12 are not edited; no new animation.
- Source of the numbers below: a throwaway script run against the real tokens and blob maths (`backdropAt`), sampled on a 390×844 grid for every blob position in all three times of day, light and dark. Nothing here was photographed.

## A. One background for the whole app

**What changes.** `GlassBackground` is split in two:

1. **The field** (page colour plus four blobs). Drawn once in `app/_layout.tsx`, behind the navigator, in a small `GlassFieldProvider`. It computes the time of day once and shares it through context.
2. **The header ornament** (orange halo and two rings behind the avatar). It stays where the avatar is: screens with `ShellHeader` (Today, Plan, Focus, Review). It is transparent and only draws the halo and rings.

Screens become transparent: `DayScreen` loses its background colour, and the `contentStyle` background in the `(app)`, `(auth)` and `(onboarding)` stacks becomes `transparent`. Today's `glass={{ timeOfDay, header }}` prop is replaced by the shared context. The time-of-day rule is unchanged (5 AM morning, 11 AM afternoon, 5 PM evening); it is read when the app starts and again when it returns to the foreground. It uses the device clock, because the root has no account timezone yet. The device zone is synced to the account, so this only differs in the short window before sync.

**What each screen gets**

| Screen                                                                                 | Today               | After                                                                               |
| -------------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------- |
| Today                                                                                  | own field           | shared field. Same look.                                                            |
| Plan, Focus, Review                                                                    | flat `background`   | the field. Their cards stay opaque `surface`, so only bare text and borders change. |
| Quick Log, Plan item (card presentation)                                               | flat                | the field (transparent content). Opaque cards stay opaque.                          |
| Sign-in, create account, welcome and the other `(auth)` screens, onboarding, restoring | flat                | the field                                                                           |
| Launch overlay                                                                         | opaque `background` | unchanged (covers the field during launch)                                          |

**Modals and sheets: how they sit above it**

- **Native `modal` presentations** (`plan-item-new`, `plan-item-edit` if modal, `notification-permission`, `forgot-password`): UIKit shows them in their own layer, so the root field is not behind them. They would show the screen underneath if made transparent. Plan: they render the same field from context inside themselves, so they look identical and keep an opaque base. Decision **Q1** below.
- **`transparentModal` side panels** (`profile`, `notifications`, via `ShellModalPanel`): unchanged. They keep the opaque `background` fill, scrim and border. Not part of this request.
- **`BottomSheet`** (React Native `Modal`): gets an opt-in `glass` prop, used only by the Voice sheet (section C). Other sheets (`DateTimePickerSheet`, gallery) stay solid.
- The scrim colour is unchanged.

**Contrast over the real background (whole screen, worst position, no halo, current tokens).** The field is drawn behind every screen, so any bare text can sit on any point. Gating the worst point over the whole screen covers every text pair on every screen, which is stronger than checking each element.

| Pair                                | Needs | Light, worst of 3 times   | Dark, worst of 3 times    | Flat background today (L / D) |
| ----------------------------------- | ----- | ------------------------- | ------------------------- | ----------------------------- |
| `textPrimary`                       | 4.5   | 10.90 pass                | 11.43 pass                | 14.39 / 16.31                 |
| `textSecondary`                     | 4.5   | **4.47 fail** (afternoon) | 5.08 pass                 | 5.90 / 7.24                   |
| `textTertiary`                      | 4.5   | **3.79 fail**             | **4.23 fail** (afternoon) | 5.01 / 6.03                   |
| `accentStrong` (links, overlines)   | 4.5   | **3.93 fail**             | 6.98 pass                 | 5.19 / 9.96                   |
| `success` (ticks, "completed" text) | 4.5   | **3.66 fail**             | 5.79 pass                 | 4.82 / 8.26                   |
| `danger`                            | 4.5   | 4.60 pass                 | 4.56 pass                 | 6.07 / 6.51                   |
| `circleRing` (empty circles)        | 3     | **2.42 fail**             | **2.79 fail**             | 3.20 / 3.98                   |
| `fieldBorder` (input edges)         | 3     | **2.42 fail**             | **2.79 fail**             | 3.20 / 3.98                   |

Text on opaque `surface` cards, on the glass cards of Today, and on the tab bar keeps the RD-M1 to RD-M6 numbers: those surfaces cover the field.

**What cannot be matched.** If these are not fixed, bare-text pairs over the busiest blob fall short by up to 0.55:1. Two ways to fix, **Q3**: (a) darken a few shared tokens slightly (below), or (b) weaken the blobs on every screen except Today. I recommend (a): the field stays as approved on Today, and the tokens only get a little stronger.

## Token changes (recommended option A, **Q3**)

Smallest change that passes the worst point, plus 0.05 margin, and still passes on `background`, `surface` and `surfaceMuted`:

| Token (light)   | Now       | New       |
| --------------- | --------- | --------- |
| `textSecondary` | `#55606E` | `#535E6C` |
| `textTertiary`  | `#606B78` | `#545E6A` |
| `accentStrong`  | `#A4500F` | `#94480E` |
| `success`       | `#2F7A4F` | `#286944` |
| `circleRing`    | `#808B97` | `#6F7983` |
| `fieldBorder`   | `#808B97` | `#6F7983` |

| Token (dark)   | Now       | New       |
| -------------- | --------- | --------- |
| `textTertiary` | `#8B96A3` | `#929CA9` |
| `circleRing`   | `#6C7785` | `#737E8B` |
| `fieldBorder`  | `#6C7785` | `#737E8B` |

Not changed: `textPrimary`, `danger`, dark `textSecondary`, dark `accentStrong`, dark `success`. These are shared tokens, so every screen gets slightly stronger secondary text and borders (more contrast, not less). The existing token tests only check minimums, so none should break; I will run them.

Other token additions (all in `daylight/tokens.ts`, no second file): `layered.sheetFill` and `layered.sheetBorder` for the glass sheet (section C), light and dark.

## B. Plan header

| Element today                                                       | After                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Full-width secondary `Button` "Mon, Dec 21, 2026" with a clock icon | A compact date chip right after the "Plan" title: calendar icon (`cal`, already in the icon set) plus a short date such as "Dec 21", about 32 pt tall, with `hitSlop` so the touch target is 44 pt. Same picker, same `mark(dateButton)` focus return. Disabled when there is no timezone. |
| Always-visible "Today" chip                                         | A small "Today" text button, shown only when the selected day is not today. Same `goToday`.                                                                                                                                                                                                |
| Week strip (`DateStrip`) with chevrons                              | Unchanged.                                                                                                                                                                                                                                                                                 |

- **Accessibility kept:** the chip keeps the label `Choose Plan date, <yyyy-mm-dd>` (J04 relies on it) and the "Today" button keeps the name `Today` (J04 presses it when away from today). The chip's visible short text is only a shorter drawing of the same date; the year is only dropped from the visible text, not from the label.
- **Large Dynamic Type:** the title and chip sit in one wrapping row. The chip wraps below the title when it no longer fits (the same `fontScale > 1.4` rule the header already uses). The week strip's day cells use `minHeight` and wrap; I will check them and the Plan Insight label (11 pt overline, `flexShrink: 1`) at the largest text size in the build, by reading the layout code and the tests, not by screenshots.
- **Implementation:** `ShellHeader` and `ScreenHeader` gain an optional `titleAccessory` slot. No fetching or date logic moves; `PlanScreen` still owns the date.
- **Cannot match:** "Dec 21" is the device locale's short month and day (`Intl`, month short, day numeric), so locales order them differently. That is correct behavior, not a defect.

## C. Voice "Review the task" sheet (restyle only)

Same fields, copy, validation, controller and focus behavior. Same accessibility labels (`Mark as a priority`, `Schedule a time`, `Heard: …`, the Add / Saving label, and the `Date, …`, `Start time, …`, `End time (optional), …` row labels).

| Element today                                                               | After                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opaque `surface` sheet (`BottomSheet`)                                      | Glass sheet: `BlurView` plus `sheetFill` and `sheetBorder` over the scrim (opt-in `glass` prop on `BottomSheet`). Reduce Transparency and non-iOS: solid `surface`.                                                                                               |
| Date, Start time, End time rows (column of full-width rows, layout `chips`) | One wrapping row of compact chips: date, start time, "No end time" / end time. When a time is not scheduled only the date chip shows, as now.                                                                                                                     |
| "Schedule a time" `CheckRow` (checkbox)                                     | A switch-style row (label left, switch drawn right). **Q2:** it keeps `accessibilityRole="checkbox"` and the same state, so J-tests and VoiceOver wording do not change; the drawn switch is styling only. A real `switch` role would change what VoiceOver says. |
| "Priority on / Priority off" chip on its own row                            | A toggle chip in the same wrapping row, beside the time chips. Same `role="checkbox"`, same label.                                                                                                                                                                |
| Add, Cancel and "Type it instead" as three stacked full-width buttons       | One full-width primary "Add". Below it, "Cancel" and "Type it instead" as two quiet text buttons in one row (each at least 44 pt tall; the row wraps at large text).                                                                                              |

- The scheduling change is in `ScheduleFields` `layout="chips"` only. The form screen uses `layout="rows"` and stays as it is.
- The sheet sits over the real app, not over the field, so its worst case is whatever is under it. Gate: the sheet fill over a pure white and a pure black backdrop (plus the scrim), for every text token and for chip borders (3:1). Estimated by hand, a fill of about 0.94 (light) and 0.90 (dark) clears it, because dark text tokens on a white backdrop need a fill near 0.84 or more. The build will measure it and set the exact numbers; if they come out higher I will report them rather than flatten the glass.
- **Cannot match:** a glass sheet cannot show the blobs through it. The blobs live under the app and the sheet is a separate native window, so what shows through is the blurred app and the scrim.

## D. Plan Insight and Coach label

- **What the tokens define:** the typography token `overline` (11 pt, +14% tracking) defines size, weight and tracking only. It has no letter-case rule. The caps in the Coach label come from the default strings in `CoachCard` (`'COACH · NEXT BEST ACTION'`, `'COACH · STILL LEARNING'`), typed in capitals. Plan passes `label="Plan Insight"` in title case. `docs/design/daylight-spec.md` describes overlines as small caps, so caps is the intended look.
- **Plan:** draw the `CoachCard` label uppercase by style (`textTransform: 'uppercase'`). The text content stays "Plan Insight", so tests, copy and VoiceOver are unchanged. It is only styling, so I would apply it. Today's section labels already do the same since RD-M6.

## Element map (files that change)

- `app/_layout.tsx`, `app/(app)/_layout.tsx`, `app/(auth)/_layout.tsx`, `app/(onboarding)/_layout.tsx`: field behind the stack; transparent content.
- `design-system/daylight/components`: split `GlassBackground` (field and ornament), new `GlassFieldProvider` (context), `DayScreen` (transparent), `BottomSheet` (`glass` opt-in), `ScreenHeader` and `ShellHeader` (`titleAccessory`), `CoachCard` (label caps), `tokens.ts` (the token table above, `sheetFill`, `sheetBorder`).
- `features/plan/PlanScreen.tsx`: header chip and conditional "Today".
- `features/today/ScheduleFields.tsx` (`chips` layout), `features/voice/sheet/ReviewCard.tsx` and `VoiceSheet.tsx`: sheet restyle.
- Tests: update `layered.test.ts` (whole-screen worst-case gate), `glass.test.tsx`, `PlanScreen.test.tsx`, the sheet test. Journeys are not edited.

## Decisions I need from you

| #   | Question                                                                                                                                                                                       | My recommendation                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Q1  | Native `modal` screens (new item, edit item, notification permission, forgot password): draw the same field inside them, or keep a plain solid background?                                     | Draw the field, so they match.                                        |
| Q2  | "Schedule a time" as a drawn switch: keep the `checkbox` role (no wording change), or change to a real `switch` role?                                                                          | Keep `checkbox`.                                                      |
| Q3  | Contrast fix for bare text over the global field: darken the shared tokens above (A), or weaken the blobs outside Today (B)?                                                                   | A.                                                                    |
| Q4  | Plan and the other tabs keep opaque `surface` cards on top of the glass field (you only asked for the background). They will look less glassy than Today's cards. Leave for a later milestone? | Yes, later. Glass cards on Plan, Focus and Review is a separate step. |
| Q5  | Side panels (profile, notifications) stay opaque. OK?                                                                                                                                          | Yes.                                                                  |

## Not covered or unverified

- No screenshots will be taken (your instruction). Instead, the milestone report will give you a short checklist of what to look at on the phone.
- Android, Voice on a device, and the OS date picker are not checked by me.
- Time of day is read at start and on return to the foreground. If the app stays open across 5 AM, 11 AM or 5 PM, the field changes colour at the next return to the foreground, not at that moment.

## Build results

- **Branch:** built on `rd/m6-glass` as the founder asked, so no `rd/m7-glass-global` branch exists. RD-M6 and RD-M7 are both uncommitted in one working tree.
- **Decisions applied:** Q1 modals draw their own field (`ModalGlassField`: new item, edit item, notification permission, forgot password, and the score breakdown page sheet); Q2 the drawn switch keeps the `checkbox` role; Q3 shared tokens darkened as tabled above; Q4 cards on Plan, Focus and Review stay opaque; Q5 profile and notifications panels stay opaque.
- **One thing the plan missed:** the navigator itself paints a light grey (`rgb(242,242,242)`) behind every screen. It is now cleared with a transparent navigation theme in `app/_layout.tsx`; the tabs use `sceneStyle` transparent. Without it the field never showed (found by sampling pixels on the simulator, not by looking at an image).
- **Tokens:** the nine changes in the table above, plus `layered.sheetFill` (light 0.94, dark 0.92) and `layered.sheetBorder`. Tests that pinned the old values (`tokens.test.ts`) were updated to the new ones.
- **Contrast gates added (`layered.test.ts`):** for light and dark and all three times of day, bare text (4.5:1) and empty circles and input edges (3:1) are checked at the worst point of the whole 390×844 screen; the glass sheet is checked over a pure white and a pure black app under it, scrim included; and the solid fallback. All 65 tests in that file pass.
- **Plan header:** the date chip (`cal` icon, "Oct 2" style, 32 pt tall, 44 pt tap area through `hitSlop`) follows the title and wraps below it. "Today" appears only away from today. The chip keeps its `Choose Plan date, <date>` name. Journey J04 passes unedited.
- **Voice sheet:** the whole sheet is glass (consent, listening, review). In the review card: the "Schedule a time" row is a drawn switch, the date, time, "No end time" and Priority controls share one wrapping row of compact chips, Add is full width, and Cancel and "Type it instead" sit side by side (each at least 44 pt, wrapping at large text). All labels, copy and behavior are unchanged.
- **Plan Insight label:** drawn uppercase by style in `CoachCard` (the words stay "Plan Insight").
- **Header ornament:** the halo and rings now also show on Plan, Focus and Review.
- **Cannot match / known gaps:** the sticky footer in the item form is transparent, so it shows the field; the sheet's blur shows the blurred app, not the blobs; modal screens and the field use the same colours but separate drawings, so the blobs line up only because they use the same screen size.
- **Not verified by me:** the modal screens, the Voice sheet, the date picker and Android on a real device (no screenshots, as asked).

## Header polish (founder-approved plan, built)

Triggered by a screenshot of Plan in dark mode. Q1 answered "keep both" (the default I proposed) and Q2 "all tabs".

- **One centre line.** A title-only header (Plan, Focus, Review) now centres the title, the date control, the bell and the avatar on one line. Today keeps its top alignment because it has the date above the greeting.
- **Bell and avatar.** Both stay 44 pt round. The bell icon is 20 pt (was 19) and its border on the plain header uses `fieldBorder` (3:1), so the bell reads as a disc as solid as the avatar. The glass bell on Today is unchanged.
- **Date stepper on Plan.** One rounded pill, 40 pt tall: previous-day arrow, the calendar button (icon and short date, same spoken name `Choose Plan date, <date>`), next-day arrow. The arrows are named `Previous day` and `Next day`, so they do not clash with the week strip's `Previous calendar day` and `Next calendar day` (journey J04 uses those). The arrows stop at the first and last supported date, as the strip does. "Today" still shows only away from today.
- **Week strip.** The selected day is 56 pt tall (was 64): 6 pt above, 3 pt below, and the "has items" dot is 4 pt (was 6). Width and radius are unchanged, so it stays a rounded pill, not a bigger one. The strip keeps its own arrows.
- **Tests added:** header alignment and equal bell and avatar size (`layout.test.tsx`), and the stepper in `PlanScreen.test.tsx`.

- **Plan title hidden (founder request).** The words "Plan" are no longer drawn on Plan: the tab bar already shows the active tab, and the date stepper, a small "Today" link, the bell and the avatar now share one row. The heading stays in the screen as a 1 pt clipped element, so VoiceOver still announces "Plan" and can jump to it by heading. "Today" became a compact inline link (44 pt tall, same name) so everything fits on 390 pt wide phones; on narrower phones or at large text the stepper wraps under the buttons. Focus and Review keep their visible titles.

## Up Next "+N more in Plan" row (founder request, built)

- **Backend (`pos-backend`, additive):** `up_next.hidden_count` (integer, minimum 0, default 0, not required) is the number of upcoming scheduled items today that qualify for Up Next but fall past the four shown. It is computed on the server. The caps stay: Up Next 4, Top Priorities 3, Wins 3. Unscheduled and completed items are never counted, so the number can be smaller than "remaining" on the score card (which also counts unscheduled and overdue items). The field is named `hidden_count` (snake_case, like every field in the API), not `hiddenCount`.
- **Mobile:** the contract snapshot and generated types were refreshed (`npm run api:generate`, `api:check` passes). The Today schema reads `hidden_count` with a default of 0, so a backend that does not send it shows no row.
- **Row:** the last row inside the Up Next card, shown only when `hidden_count` is above 0 and Today is not loading, failed, offline or showing a timezone mismatch. Hairline above, no fill, secondary text, small chevron, at least 44 pt tall, wraps at large text. Visible text `+3 more in Plan` (`+1 more in Plan` for one). Button name `3 more items today. Open Plan.` (`1 more item today. Open Plan.`). Tap opens the Plan tab on today's date (Plan also re-reads its date parameter on each tap through a `jump` marker, so it moves back to today even if you were looking at another day).
- **Wording:** there is no localisation system in the app, so the strings sit with the rest of Today's copy in `src/features/today/actions.ts` (`moreInPlanCopy`).
- **Older apps:** the app's schema for the Today response is strict (it rejects unknown fields). An app build from before this change would therefore reject a response that carries `hidden_count`. Update the app before the backend change reaches an environment that older builds use.
