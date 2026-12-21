# RD-M1 parity plan: Daylight Pro foundation

Status: **approved by the founder; built** (RD-M1). The table below is the plan as approved. "Decisions" records the answers and what changed from the draft.

## Milestone

- Milestone ID: RD-M1
- Branch: `rd/m1-foundation` from `develop` at `02e422e` (Daylight Pro pack, #57)
- Screens in scope: **none.** M1 changes no screen. The only new screen is a dev-only component gallery.
- Inventory areas in scope: `FI-X-01`, `FI-X-03`, `FI-X-04`, `FI-X-08`, `FI-DEBUG` (new gallery row). No `FI-COPY` item is touched.
- Design sources: `pro/png/pro-02-system--board.jpg`, `pro/png/pro-03-motion--board.jpg`, `pro/source/system.html`, `pro/source/motion.html`, and the "Daylight Pro" and "Design tokens", "Core components" and "Motion" sections of `daylight-spec.md`.

## How M1 avoids changing any screen

Today `Button` is used in 24 screen files, `Card` in 15, `Skeleton` in 3 and `BottomSheet` in 1 (the Voice sheet). Changing those components or the current token values would restyle every screen. So in M1:

1. **New tokens go beside the old ones.** `src/design-system/daylight/tokens.ts` holds every Daylight and Pro token for light and dark. `ThemeProvider` exposes them as `theme.daylight`. The current `lightColors` and `darkColors` and every existing token stay as they are. They are deleted at the end of RD-M5, once no screen uses them.
2. **New components go in their own folder.** `src/design-system/daylight/components/`, imported from `@/design-system/daylight`. Screens keep importing the current components from `@/design-system/components` until their own redesign milestone switches the import.
3. **Fonts load only where they are used.** In M1 only the gallery calls `useDaylightFonts()`. RD-M2 moves it to the root and holds the splash screen until the fonts are ready.
4. **No current call site changes.** The existing `useReducedMotion` in `features/today/motion.tsx` and the existing haptic calls stay. The new hooks live in `src/design-system/daylight/motion/`, because shared code cannot import from a feature.

## Component map

What each later screen needs, and what it replaces.

| New component (`daylight/`)                                                | Replaces (current design system or feature code)                                | First used in            | Inventory IDs it will carry later                                                  | M1 action                                         |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------- |
| Tokens (color, type, spacing, radii, elevation, motion)                    | `tokens/index.ts` values and `planningTypography`                               | RD-M2 onward             | FI-X-01                                                                            | new, beside the old ones                          |
| Fonts: Manrope 700/800, Inter 400/500/600/700/800                          | system font                                                                     | RD-M2                    | none                                                                               | new; gallery only                                 |
| `Button`: primary (ink), accent, secondary, text; disabled; loading        | `components/Button.tsx` (+ `buttonVisualStyle.ts`)                              | RD-M2                    | every button label (no label changes)                                              | new; old untouched                                |
| `Chip` / choice                                                            | ad-hoc pills in forms and onboarding (AM/PM, dates, focus areas, inbox filters) | RD-M2 / RD-M4            | FI-FORM, FI-ONB, FI-NOTIF filters                                                  | new                                               |
| `CoachCard` + still-learning variant                                       | `TodayVisuals` "Next best action" card (FI-TODAY-03)                            | RD-M2                    | FI-TODAY-03, FI-COPY-05 (copy is passed in, never written here)                    | new                                               |
| `DaySummary` (score + sun arc + wins line)                                 | Today score ring (`planningVisuals.ring*`)                                      | RD-M2                    | FI-TODAY score rows, FI-SCORE entry                                                | new                                               |
| `PlanRow` (44 pt circle, NOW/NEXT/LATER, done)                             | Today and Plan list rows                                                        | RD-M2                    | FI-TODAY rows, FI-PLAN rows                                                        | new                                               |
| `PlanCard` (stripe, title, time, PRIORITY)                                 | Plan list cards                                                                 | RD-M2                    | FI-PLAN rows                                                                       | new                                               |
| `FloatingActions` (Voice + Add, 56 round)                                  | Today quick actions and the tab bar's round add button                          | RD-M2                    | FI-TAB-05 "Open Quick Log" (see decision D9)                                       | new                                               |
| `FloatingTabBar` (glass, solid fallback)                                   | `features/app-shell/ShellTabBar.tsx`                                            | RD-M2                    | FI-TAB-01…04 (labels "Today", "Plan", "Focus", "Review", role tab, selected state) | new                                               |
| `Toast` (ink pill, icon, message, one action)                              | Voice added toast, completion confirmation                                      | RD-M2 / RD-M3            | FI-VOICE toast "View", FI-X-05 announcements                                       | new                                               |
| `Banner` (offline, success, notice)                                        | offline and notice panels on Today, Plan, item screens                          | RD-M2 onward             | FI-X-10, FI-X-11                                                                   | new                                               |
| `Skeleton` (shapes + 1.2 s shimmer, static under Reduce Motion)            | `components/Skeleton.tsx` (static)                                              | RD-M2                    | FI-X-04, loading states                                                            | new; old untouched                                |
| `BottomSheet` restyle                                                      | `components/BottomSheet.tsx`                                                    | Voice (RD-M3), Quick Log | FI-VOICE (behavior unchanged)                                                      | **see decision D3**                               |
| Motion tokens, `useReducedMotion`, `useReduceTransparency`, haptic helpers | `motionDuration`, `features/today/motion.tsx`                                   | RD-M2                    | FI-X-04, FI-X-08                                                                   | new; old untouched                                |
| Dev gallery route `(app)/dev/component-gallery`                            | none                                                                            | M1                       | new FI-DEBUG-02                                                                    | new, `__DEV__` only, redirects to Today otherwise |

Components the Pro board shows that the prompt does not list, so they are **not built in M1**: the text field with the 2 pt sunrise focus ring, the error shake, pull-to-refresh sun and the launch animation. CoachCard and DaySummary draw their own sun mark with `react-native-svg`.

## Parity table

| Inventory ID                        | Design picture                                        | Where it lives in M1                                            | Action       | Notes                                                              |
| ----------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------- | ------------ | ------------------------------------------------------------------ |
| FI-X-01 Light and dark              | system board                                          | every new component and the gallery, light and dark             | keep         | Old screens keep following the system appearance as today.         |
| FI-X-02 Dynamic Type layouts        | none                                                  | new components scale with Dynamic Type (cap no lower than 1.3×) | keep         | No screen layout changes in M1.                                    |
| FI-X-03 44 pt targets               | motion board ("44 pt hit area around a 26 pt circle") | every new control, checked in tests                             | keep         |                                                                    |
| FI-X-04 Reduce Motion               | motion board ("Reduce Motion 150 ms, opacity only")   | new hook; every animated component honors it                    | keep         | Today's existing hook stays in use by current screens.             |
| FI-X-05 VoiceOver announcements     | none                                                  | Toast announces its message                                     | keep         | Existing announcement strings are untouched.                       |
| FI-X-08 Haptics                     | motion board timing and haptics table                 | helper functions only, no new call sites                        | keep         | Current haptics stay. RD-M2/M3 switch them to the Pro values (D6). |
| FI-TAB-01…05                        | system board tab bar                                  | gallery only                                                    | not used yet | `ShellTabBar` is unchanged in M1.                                  |
| FI-DEBUG-01 Voice debug             | none                                                  | unchanged                                                       | keep         |                                                                    |
| FI-DEBUG-02 (new) Component gallery | system board                                          | `(app)/dev/component-gallery`                                   | new          | Dev builds only; added to the inventory.                           |

## Not in the picture

| Inventory ID | What                                | Where it goes                      | Founder OK |
| ------------ | ----------------------------------- | ---------------------------------- | ---------- |
| FI-X-04      | Static skeleton under Reduce Motion | `Skeleton` prop driven by the hook |            |
| FI-X-08      | Voice stop haptic (medium today)    | not changed in M1                  |            |

## Picture only

| Picture              | What                              | Decision                                                                                          |
| -------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| system board         | 26 SVG icons                      | built in M1 as one `Icon` component (D10)                                                         |
| motion board         | Undo in the completion toast      | Undo does not exist (FI-GAP-01/04). Toast supports one generic action; gallery shows "View" only. |
| spec Core components | Coach "Not now" hides for the day | CoachCard exposes `onNotNow`; storage is RD-M2 / COACH-M1.                                        |

## Labels that change

None. M1 changes no screen, label or journey test.

## Decisions (approved)

| #   | Answer                                                                             | Result in the code                                                                                         |
| --- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| D1  | Tokens beside the old ones; delete old tokens and components at the end (RD-M5).   | `src/design-system/daylight/tokens.ts`, `theme.daylight`. RD-M5 clean-up item added to `daylight-spec.md`. |
| D2  | New components in `daylight/`, same names as the old ones.                         | `Button`, `Skeleton` exist in both folders; screens still import the old ones.                             |
| D3  | BottomSheet gets an opt-in Daylight variant; Voice switches in RD-M3.              | `look="daylight"` prop; the default render is unchanged.                                                   |
| D4  | `expo-blur`, solid fallback under Reduce Transparency.                             | `expo-blur ~57.0.3`; `FloatingTabBar`. Needs a dev-client rebuild.                                         |
| D5  | Pro values win; screen padding stays 22; "Resolved values" table in the spec.      | Table added to `daylight-spec.md`.                                                                         |
| D6  | Haptics follow Pro (complete: light then success; voice start/stop: light, light). | `daylightHaptics`. No existing call site changed; RD-M3 applies voice.                                     |
| D7  | Fonts load in the gallery only.                                                    | `useDaylightFonts()` is called by the gallery only.                                                        |
| D8  | Screenshots via `xcrun simctl`.                                                    | `scripts/screenshots/gallery.sh`; QA account already signed in on the simulator.                           |
| D9  | Optional centre slot; Quick Log placement decided in RD-M2.                        | `FloatingTabBar` `center` and `centerIndex`.                                                               |
| D10 | One `Icon` component, if `react-native-svg` is installed.                          | It is (15.15.4). `Icon` with 26 Pro icons plus `chevDown`.                                                 |

Changes from the draft: the icon set is now in M1 (D10). Two shades differ from the Pro source for accessibility: dark `textTertiary` (#8A95A2 measured 4.498:1) and a new `onInkAccent` token for the Toast action. Both are in the "Resolved values" table.

## Check before asking for review

- [x] Every ID in scope appears above once.
- [x] No `FI-COPY` item changes.
- [x] Full suite and journeys pass (see the report).
- [x] Gallery screenshots light and dark (see the report).

## Addendum: the missing Pro components (RD-M1 completion)

Added after the first review, from `pro/png` and `pro/source`. Still no screen change: nothing imports them but the gallery.

| New component            | Pro picture                                         | Later screens that use it                 | Replaces                                        |
| ------------------------ | --------------------------------------------------- | ----------------------------------------- | ----------------------------------------------- |
| `TextField`              | `pro-11-plan--04`, `--05`                           | item form, sign in, create account, reset | `components/TextInput.tsx`                      |
| `DateStrip`              | `pro-11-plan--01`                                   | Plan                                      | the current date row                            |
| `DateTimePickerSheet`    | `pro-11-plan--03`                                   | Plan, item form                           | the picker modal container (native picker kept) |
| `ScreenHeader`           | `pro-10-today--01`, `--06`                          | Today                                     | `features/app-shell/ShellHeader.tsx` on Today   |
| `ListRow`, `ListGroup`   | `pro-13-everyday--02`, `--05`                       | Notifications, Profile, score breakdown   | inbox and profile rows                          |
| `EmptyState`             | `pro-13-everyday--03`                               | Notifications, empty Today and Plan       | `components/EmptyState.tsx`                     |
| `StateCard`              | `pro-10-today--06`, `--07`                          | Today and Plan error and timezone states  | `components/ErrorState.tsx`                     |
| `ProgressBar`            | `pro-10-today--08`                                  | score breakdown                           | `ScoreBreakdown` bar                            |
| Daybreak icon and splash | `pro-00-direction-icon--board`, `pro-01-launch--01` | RD-M2 launch                              | `assets/brand/*` (deleted in RD-M5)             |

Copy that differs from a picture on purpose: the state card's support line shows the existing "Support ID: <id>" text (FI-X-11), not the picture's "Reference:". Nothing was deleted in RD-M1.
