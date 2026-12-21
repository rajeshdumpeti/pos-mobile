# POS Daylight — Design & Motion Spec v1.0

Approved by the founder on Nov 26, 2026 (batches 1–4). Source doc: https://claude.ai/artifact/FKcCMHzwKS9NVWzYufDvHj

## Daylight Pro (approved Dec 15, 2026 — read first)

**Daylight Pro is the design to build.** It keeps the approved Daylight tokens, type, Coach and layouts, and adds craft: the Daybreak app icon, a launch animation, a glass tab bar, a motion board, and every screen in every state, light and dark. Pictures: `pro/png/` (index with designer notes: `pro/INDEX.md`). Exact values: `pro/source/`. Where a Pro picture exists, it replaces the older `screens/png/` picture; the older set stays for history only.

Pro already applies the founder decisions RD-D1…RD-D5 (onboarding asks no iOS permission; units and currency kept; connections display-only; Profile shows only working rows; Focus and Review "coming soon"). Behavior rules from the inventory, the screen map and the notes below still win over any picture.

**Token additions in Pro** (the original tokens are unchanged):

| Token        | Light                 | Dark                  | Use                                                                                                           |
| ------------ | --------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------- |
| textTertiary | #606B78               | #8A95A2               | Third-level text (passes 4.5:1)                                                                               |
| onInk        | #FFFFFF               | #12161D               | Text on ink buttons                                                                                           |
| coachBorder  | #1D2430               | #3A3226               | Coach card edge                                                                                               |
| duskSoft     | #ECECF7               | #22243A               | Dusk notices, Review tint                                                                                     |
| dangerSoft   | #FDECEA               | #3A1F1E               | Error panels                                                                                                  |
| circleRing   | #808B97               | #6C7785               | Empty completion circle (at least 3:1 on every ground; the Pro source values were lower, see Resolved values) |
| track        | #E3E8ED               | #2A323E               | Arc and progress tracks                                                                                       |
| glass        | rgba(255,255,255,.78) | rgba(32,39,50,.72)    | Glass tab bar fill (with blur)                                                                                |
| glassBorder  | rgba(255,255,255,.9)  | rgba(255,255,255,.08) | Glass edge                                                                                                    |
| scrim        | rgba(18,22,29,.42)    | rgba(0,0,0,.55)       | Sheet backdrop                                                                                                |

**Glass tab bar:** use the native iOS glass/blur material; fall back to solid `surface` when Reduce Transparency is on or the effect is unavailable. Labels keep 4.5:1 on both.

**App icon:** Daybreak (sun arc on dawn ink), with dark and tinted variants (`pro/png/pro-00-direction-icon--board.jpg`).

**Launch animation:** Founder decision (Dec 15, 2026): exactly as designed in Pro — 1.25 s on every cold start, tap skips, Reduce Motion = one 150 ms crossfade, never delays Today once its data is ready.

### Resolved values (RD-M1, Dec 15, 2026)

Where this spec and the Pro source (`pro/source/`, `pro/png/pro-02-system--board.jpg`) disagree, **Pro wins**, except that screen side padding stays 22. The tokens live in `src/design-system/daylight/tokens.ts`.

| Value                            | Spec v1.0                                         | Pro                                               | Used                                                                                                                                                                                                                                    |
| -------------------------------- | ------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spacing scale                    | 4, 8, 12, 16, 22, 24, 32                          | 4, 8, 12, 16, 20, 24, 32                          | Pro scale; 22 kept as `spacing.screen` (side padding)                                                                                                                                                                                   |
| Sheet top radius                 | 32                                                | 28                                                | 28                                                                                                                                                                                                                                      |
| Card radius                      | 18–24                                             | 22 (frames: plan card 18, score card 24)          | 22 token; plan card 18, score card 24, Coach 26 kept from frames                                                                                                                                                                        |
| Display type                     | Manrope 32 / 800                                  | Manrope 800 34/40                                 | 34/40                                                                                                                                                                                                                                   |
| Title type                       | 27–28 / 800                                       | Manrope 800 28/34                                 | 28/34                                                                                                                                                                                                                                   |
| Heading type                     | headline 17–19 / 800                              | Manrope 700 20/26                                 | `heading` 20/26 700; Coach headline stays 18/800 (`headline`)                                                                                                                                                                           |
| Body type                        | 15 / 500–600                                      | Inter 400 15/22; label 600 15/20                  | Pro                                                                                                                                                                                                                                     |
| Overline tracking                | +8–10%                                            | +14% (11/14); row tags 10 px +8%                  | `overline` +14%; `tag` +8%                                                                                                                                                                                                              |
| Elevation                        | two levels                                        | four: flat, card, float, sheet                    | four, plus `coach` and `accentGlow`; React Native has no shadow spread, so the CSS values are approximated                                                                                                                              |
| Tab bar fill                     | white pill                                        | glass, solid when Reduce Transparency is on       | glass over `expo-blur`, solid `surface` fallback                                                                                                                                                                                        |
| Completion haptic                | light impact                                      | light impact, then success at 240 ms              | Pro                                                                                                                                                                                                                                     |
| Voice start / stop haptic        | medium / light (code today: light / medium)       | light / light                                     | Pro; applied in RD-M3                                                                                                                                                                                                                   |
| Dark `textTertiary`              | not in spec                                       | #8A95A2 (measures 4.498:1 on `surfaceMuted`)      | #8B96A3 (4.555:1). The spec says to fix shades that fail                                                                                                                                                                                |
| Completion ring (`circleRing`)   | not in spec                                       | light #AAB3BD (2.12:1 on `surface`), dark #5C6775 | light #808B97 (3.47 / 3.20 / 3.00:1 on surface / background / surfaceMuted); dark #6C7785 (3.55 / 3.99 / 3.01:1). The founder chose #6B7684 for dark, which is 2.965:1 on `surfaceMuted`, so it was moved one step to pass the 3:1 rule |
| Check on `success` (`onSuccess`) | white in both modes (about 2.2:1 on dark success) | white                                             | light #FFFFFF (5.2:1); dark #12161D (8.3:1)                                                                                                                                                                                             |
| Toast action color               | not in spec                                       | accent on `ink`                                   | `onInkAccent` token: accent in light, strong orange in dark, because `ink` is a light pill in dark mode and the Pro orange is about 2:1 there                                                                                           |

Non-text contrast: the empty completion ring is now at least 3:1 on `surface`, `background` and `surfaceMuted` in both modes (founder decision, Dec 2026), and the check on a `success` fill is at least 4.5:1. Dark `dusk` is 3.82:1, so it is for icons and arcs only.

## Repo notes (added Dec 4, 2026)

These notes record what changed after approval. Where a note conflicts with the text below, the note wins.

1. **Screens live in the repo.** Every approved screen is in `docs/design/screens/` as a PNG (what it looks like) and as HTML source (exact values). `docs/design/screen-map.md` ties each screen to the current code and to the functions it must keep.
2. **Behavior beats pictures.** The rebuild changes how POS looks and moves, never what it does. If a design picture omits a control or state the current app has, keep it and place it in the Daylight style. Report every such case.
3. **Voice copy:** the wording in the code (`src/features/voice/copy.ts`, `app.json` purpose strings, VOICE-M6) wins over any voice text in the pictures. The pictures still say "Audio and words never leave your device" and "Nothing leaves it"; that wording was retired for honesty.
4. **Privacy copy:** "Voice is processed only on your iPhone" on the Privacy & data screen becomes "Voice is turned into text on your iPhone. POS never keeps your audio."
5. **Notifications:** the onboarding step "Only the nudges that help" must not trigger the iOS notification prompt. Notifications v1 asks only after the first timed item (POS-NOTIF-PRD-001, pending approval). Treat step 6 as an open founder decision (see screen-map).
6. **Sample data:** names, dates, times and numbers in the pictures are examples. Real screens show real data and never invent numbers.
7. **Milestone order** below stands, with one addition: **RD-M0 (safety net)** runs first — function inventory, journey tests, before-screenshots.
8. Batch 4 (future modules) is reference only. Not built in this rebuild.

## Summary

POS is rebuilt in the **Daylight** design before the friends beta. The founder approved it on Nov 26, 2026, including batches 1 to 4. This spec is the source of truth for that rebuild. Where it conflicts with 03C, this spec wins for visual and motion details, and 03C's principles still apply (one primary action per screen, 44 pt targets, every state designed, accessibility by default).

**The idea in one line:** POS follows the shape of your day. A sun arc tracks time from morning plan to evening review, and the **Coach** card on every screen gives the one next best action and why.

| Canvas page                      | What it holds                                                                                  |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| Directions                       | The three directions; A · Daylight approved, with Soft Stone's floating tab bar                |
| Batch 1 · Core                   | Today, Plan, item form, empty Today, the 6-step Voice flow                                     |
| Batch 2 · Account & onboarding   | Sign in, create account, verify, reset, 8 onboarding steps                                     |
| Batch 3 · Everyday, states, dark | Quick Log, notifications, profile, privacy, loading, offline, error, Coach learning, dark mode |
| Batch 4 · Future modules         | Nutrition, Workout, Money, Health, Focus, Review (not in beta)                                 |

**Out of scope for this rebuild:** new backend features, the batch 4 modules, Apple or Google sign-in, and an AI-written Coach. The rebuild changes how POS looks and moves, not what data it stores.

## Design tokens

Tokens replace the current values in `src/design-system/` (theme, NativeWind variables). Screens use token names only, never raw hex values. Every text pairing below must pass 4.5:1 contrast; verify in code and fix shades that fail.

**Color**

| Token         | Light   | Dark    | Use                                                      |
| ------------- | ------- | ------- | -------------------------------------------------------- |
| background    | #F4F6F8 | #12161D | Screen ground                                            |
| surface       | #FFFFFF | #1B212B | Cards, sheets, tab bar                                   |
| surfaceMuted  | #ECEFF2 | #262E3A | Selected tab pill, segmented control, muted chips        |
| border        | #E1E6EB | #2A323E | Card borders, dividers                                   |
| textPrimary   | #1D2430 | #F1F3F6 | Main text                                                |
| textSecondary | #55606E | #9AA5B1 | Meta text, labels                                        |
| ink           | #1D2430 | #F1F3F6 | Primary button fill, selected date                       |
| coach         | #1D2430 | #1F2733 | Coach card fill (dark adds a #3A3226 border)             |
| accent        | #F2994A | #F2994A | Sunrise orange: voice, the sun, Coach button, unread dot |
| accentStrong  | #A4500F | #F5B27A | Priority, NOW label, links, selected tab text            |
| accentSoft    | #FCEBDD | #2A2219 | Priority pill, clarification panel, new-item highlight   |
| dusk          | #3B3F8F | #6E73C9 | Evening arc, Review, neutral notices                     |
| success       | #2F7A4F | #5FC28A | Done, On track, wins                                     |
| successSoft   | #E7F2EC | #1C2D24 | Success banners                                          |
| danger        | #B42318 | #F97066 | Delete account, destructive actions                      |

**Time-of-day accent:** the sun arc's fill uses accent until 5 PM and dusk after 5 PM. The rest of the app does not change color with the time.

**Type:** Manrope for headings and numbers, Inter for everything else. Both support Dynamic Type; cap scaling only where layout would break, never below 1.3×.

| Style    | Font    | Size / weight                    | Use                                   |
| -------- | ------- | -------------------------------- | ------------------------------------- |
| display  | Manrope | 32 / 800                         | Welcome, You're ready                 |
| title    | Manrope | 27–28 / 800, tracking −2%        | Screen titles, greeting               |
| headline | Manrope | 17–19 / 800                      | Coach headline, sheet titles          |
| metric   | Manrope | 34 / 800                         | Score                                 |
| body     | Inter   | 15 / 500–600                     | List items, forms                     |
| meta     | Inter   | 12–13 / 500–600                  | Times, captions                       |
| label    | Inter   | 10–12 / 700–800, tracking +8–10% | NOW/NEXT/LATER, COACH, section labels |

**Spacing, shape, depth**

- Spacing scale: 4, 8, 12, 16, 22, 24, 32. Screen side padding 22.
- Radius: chips and pills 999; buttons 27 (54 high); Coach card 26; cards 18–24; sheets 32 at the top; phone-level modals 32.
- Elevation: two levels only. Raised (tab bar, floating buttons): soft 24 px blur at low opacity. Coach card: one deeper shadow. No other shadows; no gradients except the progress ring.

## Core components

Build these once in `src/design-system/components`, each with light and dark, accessibility labels and tests, before any screen is rebuilt.

| Component                  | Anatomy                                                                                                                                                    | Rules                                                                                                                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CoachCard**              | Sun icon + label ("COACH · NEXT BEST ACTION"), headline, one-line why, one action button, optional "Why this?" / "Not now", source line ("From your plan") | Always directly below the screen header (UX-003). One suggestion only. Never invents numbers. Hidden when there is nothing true to say; the "still learning" variant shows what data it needs. The action never saves without the user's tap. |
| **FloatingTabBar**         | White pill, 62 high, 16 from the screen sides and bottom; tabs Today, Plan, Focus, Review                                                                  | Selected tab: surfaceMuted pill behind it, label accentStrong. Lists get bottom padding so nothing hides behind the bar.                                                                                                                      |
| **DaySummary**             | Score (metric) left, sun arc right, wins line below                                                                                                        | Score is a number; the arc is time of day. Arc dots: success = done, accentStrong = priority, grey = to come. Tapping the arc scrolls the list to that time.                                                                                  |
| **PlanRow**                | 44 pt completion circle, title, meta line, NOW / NEXT / LATER label                                                                                        | Circle is the completion control. NOW = next timed item within 2 h or current; NEXT = following timed item; LATER = untimed or later. "Done today (n)" collapses finished items.                                                              |
| **PlanCard** (Plan screen) | Color stripe, title, time, optional PRIORITY                                                                                                               | Stripe: accent timed, accentStrong priority, grey untimed.                                                                                                                                                                                    |
| **FloatingActions**        | Voice (accent) and Add (ink), 56 round, above the tab bar                                                                                                  | Voice shows only when Voice is available (both flags + device).                                                                                                                                                                               |
| **Button**                 | Primary (ink), Accent (accent, dark text), Secondary (outline), Text                                                                                       | 54 high primary; 44 minimum for all. Labels name the outcome ("Add to Thursday").                                                                                                                                                             |
| **BottomSheet**            | Grab handle, title, content, actions                                                                                                                       | Used by Voice, Quick Log. Swipe down closes only when nothing is in progress.                                                                                                                                                                 |
| **Chip / Choice**          | Rounded pill; selected = ink fill                                                                                                                          | Used for AM/PM, dates, focus areas.                                                                                                                                                                                                           |
| **Toast**                  | Ink pill above the tab bar, icon, message, one action (View / Undo)                                                                                        | 4 s, or until the action. Announced to VoiceOver.                                                                                                                                                                                             |
| **Banner**                 | Offline (ink), success (successSoft), notice (dusk tint)                                                                                                   | One banner at a time, at the top of the content.                                                                                                                                                                                              |
| **Skeleton**               | Rounded shapes matching the real layout                                                                                                                    | Shimmer 1.2 s loop; static under Reduce Motion.                                                                                                                                                                                               |

**Added in RD-M1 (from the Pro pictures).** Built in `src/design-system/daylight/components`, shown in the dev gallery, light and dark.

| Component                          | Anatomy                                                                                            | Rules                                                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **TextField**                      | Label above, 54 high field, radius 16                                                              | 2 pt sunrise ring when focused; 2 pt danger ring and the message under the field when invalid; message is the field's hint and is announced |
| **DateStrip**                      | Previous and next arrows around five days; selected day is an ink tile                             | Day buttons are at least 44 pt; an accent dot marks days with items; labels come from the screen                                            |
| **DateTimePickerSheet**            | Daylight sheet, title, round close button, the native picker, one ink button that names the result | Restyled container only; the platform picker stays inside                                                                                   |
| **ScreenHeader**                   | Date and optional status dot, greeting, bell with unread dot, avatar                               | All text from the screen; bell label carries the unread count                                                                               |
| **ListRow / ListGroup**            | Icon tile (accent, dusk or neutral), title, subtitle, meta, chevron or unread dot or trailing text | Destructive variant uses danger for title and icon; rows are at least 56 high                                                               |
| **EmptyState**                     | Sun mark, title, one line, optional action                                                         | Sun sits low on the right: the day is done                                                                                                  |
| **StateCard**                      | Tinted icon tile, title, data-safe copy, one action, support line                                  | Error is an alert (red tile, refresh icon); notice has a dusk tile and clock icon; the support line is the existing "Support ID" text       |
| **ProgressBar**                    | Track and accent fill                                                                              | Progressbar role with a spoken value; fill grows on the soft spring unless Reduce Motion is on                                              |
| **App icon and splash (Daybreak)** | Three iOS icons, Android adaptive layers, splash marks in `assets/daybreak/`                       | Prepared in RD-M1, not wired; RD-M2 wires them with the launch                                                                              |

## Motion

Motion explains what changed; it never decorates or delays. Implement with react-native-reanimated (already installed) and expo-haptics. Every animation runs on the UI thread and can be interrupted by a new tap.

**Principles**

1. **Cause and effect:** each animation starts from the thing the user touched.
2. **Fast:** 150–300 ms for most changes; nothing blocks input for more than 300 ms.
3. **Natural:** springs for things that move, short ease-out fades for things that appear.
4. **One moment at a time:** completion gets the spotlight; nothing else animates during it.

**Timing tokens:** quick 150 ms, standard 240 ms, gentle 320 ms. Spring: damping 18, stiffness 220 (snappy); damping 22, stiffness 160 (soft, for sheets).

| Moment                          | What happens                                                                                                                                                            | Timing                                                                                 | Haptic                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------ |
| **Complete an item**            | Circle fills with a check (scale 0.8 → 1); row slides into "Done today"; its arc dot turns green; score counts up; Coach cross-fades to the next suggestion; Undo toast | Circle 150 ms; row 240 ms; score count 320 ms; Coach fade 240 ms after the row settles | Light impact                   |
| Undo                            | Everything reverses in the same order                                                                                                                                   | Same                                                                                   | None                           |
| Tab change                      | Selected pill slides to the new tab; content cross-fades (no sideways push)                                                                                             | Snappy spring; fade 150 ms                                                             | Selection                      |
| Open sheet (Voice, Quick Log)   | Sheet springs up; background dims to 40%                                                                                                                                | Soft spring                                                                            | None                           |
| Voice listening                 | Mic core breathes with input level (scale 1 → 1.08); two rings ripple outward every 1.6 s; words fade in as recognized                                                  | Continuous while listening                                                             | Medium on start, light on stop |
| Voice saved                     | Sheet closes; new row appears with accentSoft highlight that fades over 1.2 s; toast                                                                                    | 240 ms + 1.2 s                                                                         | Success notification           |
| Coach update                    | Old content fades out and up 4 px; new fades in                                                                                                                         | 240 ms                                                                                 | None                           |
| Sun arc                         | Sun moves to the current time on screen open and once a minute; arc fill draws in on first open of the day                                                              | Draw 600 ms, once a day                                                                | None                           |
| Screen push (item detail, form) | Native iOS push/modal transitions; no custom ones                                                                                                                       | System                                                                                 | None                           |
| Loading → content               | Skeleton cross-fades to content                                                                                                                                         | 150 ms                                                                                 | None                           |
| Error / blocked action          | Small horizontal shake on the control (3 × 4 px)                                                                                                                        | 240 ms                                                                                 | Error notification             |
| You're ready (onboarding)       | Sun rises from the horizon, rings fade in                                                                                                                               | 800 ms, once                                                                           | Success notification           |

**Reduce Motion (iOS setting):** all movement becomes simple cross-fades of 150 ms or less; no ripples, shakes, count-ups, arc drawing or sliding. The sun is placed directly. Haptics stay unless the user turned off system haptics.

**Performance budget:** 60 fps on iPhone 12 or newer. No animation may delay a save, a navigation or a VoiceOver announcement.

## Coach rules for the beta

In the beta the Coach is rule-based and uses only plan data. The backend's Today response already returns a recommendation; the rules below extend it, so iOS and Android show the same advice and it can be tested. An AI-written Coach is PRD Phase 2 and needs its own privacy review.

**Rules, checked in this order; the first match wins**

| #   | When                                               | Coach says (example)                                                                                | Action                                |
| --- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 1   | A timed item starts within 20 min                  | "Run starts in 15 min. Time to get ready."                                                          | Open item                             |
| 2   | A priority is later today with free time before it | "Protect 2–3 PM to prepare for your design review."                                                 | Block the time (opens prefilled form) |
| 3   | A timed item's start passed and it is not done     | "Design review was at 3. Done, or move it?"                                                         | Mark done / Move                      |
| 4   | 3+ timed items today and an untimed one            | "Buy groceries has no time on a busy day. Give it one?"                                             | Set a time                            |
| 5   | Everything for today is done                       | "All done for today. Plan tomorrow while it's fresh?"                                               | Open Plan for tomorrow                |
| 6   | Nothing planned today                              | "A clear day. What's the one thing you want done?"                                                  | Say it / Type it                      |
| 7   | Fewer than 2 items ever created                    | Still-learning variant: "Add one more item with a time, and I can start suggesting your next move." | Add                                   |

**Plan screen:** the same rules apply to the selected date, without the time-sensitive ones (1 and 3).

**Hard rules**

- The Coach never writes anything by itself. Every action opens a confirmation or a prefilled form.
- "Not now" hides that suggestion for the rest of the day.
- Every card shows its source line. No percentages, streaks or health claims the data can't support.
- Copy is plain and friendly; no "AI" wording in the beta.

## Screens and rebuild milestones

The rebuild starts after Voice (M5, M6) is merged. Each milestone follows the usual workflow: a prompt, Claude Code builds it on its own branch, review before merge, and founder test gates on the iPhone in light and dark mode.

**Delete as you go (founder rule, Dec 2026).** Each RD milestone deletes the old design-system pieces its screens no longer use; RD-M5 confirms nothing old remains. RD-M1 deletes nothing: it only adds.

0. **RD-M0 — Safety net (added Dec 4).** Function inventory of the current app, journey tests that find controls by label, before-screenshots of every screen and state. No visual changes.
1. **RD-M1 — Foundation.** Tokens, fonts (Manrope, Inter), the components above, motion and haptic helpers with Reduce Motion support. No screen changes yet. Exit: component tests, light and dark previews. Built beside the old design system in `src/design-system/daylight/`, with a dev-only gallery at `pos://dev/component-gallery`.
2. **RD-M2 — Today and Plan.** Header, CoachCard, DaySummary, PlanRow with completion animation and Undo, Plan date strip and cards, floating tab bar, floating actions. Exit: completion moment matches the motion table.
3. **COACH-M1 — Coach rules (backend).** Extend the Today recommendation with rules 1–7 and a Plan recommendation per date; content-free, tested. Can run alongside RD-M2.
4. **RD-M3 — Voice, Quick Log, item form, notifications, profile, privacy.** Restyle the VOICE-M4 sheet to the 6 designed steps; no behavior change. Exit: Voice acceptance gates still pass.
5. **RD-M4 — Account and onboarding.** Sign in, create account, verify, reset, the 8 steps. Keeps existing validation and the consent rules. Exit: Auth and onboarding gates pass.
6. **RD-M5 — States, dark mode and polish.** Loading, offline, error, Coach learning; dark mode review of every screen; contrast, Dynamic Type and VoiceOver audit. **Clean-up (added at RD-M1 approval):** confirm nothing old remains: the pre-Daylight tokens (`src/design-system/tokens`, the NativeWind theme variables built from them), the old components in `src/design-system/components` and `POSIcon` are gone (earlier milestones delete what their screens stop using), and `src/design-system/daylight/` is the design system. Exit: full device pass, then beta readiness.

**Screen inventory for the beta:** Today, Plan, new/edit item, item detail, Quick Log, Voice (explainer, listening, review, clarification, saving, added, not supported, unknown outcome), notifications, profile, privacy and data, sign in, create account, verify email, reset password, onboarding steps 1–8, and the four states. Focus and Review tabs stay hidden or show a short "coming soon" line until their modules exist.
