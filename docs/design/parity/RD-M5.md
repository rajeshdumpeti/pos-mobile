# RD-M5 plan: states, dark mode, polish and old design system removal

Status: **draft for founder review. No code is written until this is approved.**

## Milestone

- Milestone ID: RD-M5. Branch `rd/m5-polish` from `develop` at `0470a68` (RD-M4 merged, #62).
- Scope: every screen that loads data (states), dark mode, accessibility gaps, and deleting the old design system.
- Boards used: `docs/design/screens/png/batch3-states--board.png` (loading, offline, error, Coach learning), `batch3-dark--*`, `pro/png/pro-03-motion--board.jpg`, `pro/png/pro-02-system--board.jpg`.
- Rule check: behavior unchanged; no FI-COPY text or accessibility label changes unless a gap in (d) needs it (each is listed); no new features; the 12 journeys are not edited; no backend change. Where the screen map, the pictures and the code differ, the code wins.

## Findings that shape this plan

1. **Dark mode is already clean in source.** A scan of every non-test file found **zero** hard-coded hex or rgb colours, named colours, shadows or inline images outside the token files. What is left is token contrast, native controls (the keyboard) and the old design system itself.
2. **Contrast was measured from the tokens** (66 text and surface pairs, light and dark). Text passes everywhere except the cases in (d). Orange `accent` is used as text only on the dark Coach card, where it passes.
3. **The state pictures carry copy the code does not have.** For example "You're offline. Showing your day as of 2:10 PM…", "Reference: req-7f3a", "Today didn't load / Your plan is safe", "1 of 2" under the Coach. The code has pinned copy (J9 pins "Offline · showing previously confirmed information") and the rule is that the code wins. These are decisions D2 and D3.
4. **Five places still draw a full-screen spinner**, against the "no full-screen spinner" rule: the app-wide "Preparing POS…" restoring screen, the theme "Restoring appearance" screen, the onboarding "Restoring your setup…" screen, plus two error and 404 screens that use the old components.
5. **The old design system has 5 remaining importers**, listed in (c). Nothing is deleted until the search shows zero importers.

## Decisions needed (D1 to D8, my recommendation first)

| #   | Question                                                                                                                                                                                                                                                           | Recommendation                                                                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | NativeWind and Tailwind are used only by the old components. Once those are gone, nothing uses `className`. Remove NativeWind from `babel.config.js`, `metro.config.js`, `global.css`, `tailwind.config.js` and `nativewind-env.d.ts`, and uninstall the packages? | **Yes to both**, but the uninstall needs your approval of the exact packages: `nativewind@4.2.6` and `tailwindcss@3.4.19` (plus their `package.json` and `package-lock.json` lines). Without that approval I remove the config and leave the two packages installed and unused. |
| D2  | State copy from the pictures that the code does not have ("Showing your day as of 2:10 PM", "Reference:", "Your plan is safe", "Voice still listens offline. Add waits until you reconnect.", score placeholder).                                                  | **Not used.** Keep today's pinned copy and "Support ID". Voice and Add already behave this way; I will not add a sentence about it.                                                                                                                                             |
| D3  | Coach still learning (rule 7). The data has `next_best_action.state = insufficient_data`. The picture's text ("Add one more item with a time…") and "1 of 2" progress are not in the data (that is backend COACH-M1).                                              | **Show the learning Coach card on Today** when that state is returned and the day is not empty, using the existing recommendation title and reason only, label "COACH · STILL LEARNING". No progress line, no invented sentence.                                                |
| D4  | Dynamic Type: 10 places cap text growth at 1.4× or 1.5× (`maxFontSizeMultiplier`: header title, buttons, chips, plan cards, score card, date strip, tab bar). At the largest accessibility sizes that text stops growing.                                          | **Remove the caps** so text follows the largest size, and let those layouts wrap. Keep the cap only on the floating tab bar labels, which cannot grow in a fixed bar.                                                                                                           |
| D5  | Non-text contrast: text field and code-box borders are 1.16:1 (light) and 1.40:1 (dark) on the page, below the 3:1 for the edge of an input.                                                                                                                       | **Add one `fieldBorder` token at 3:1 for text inputs and code boxes only.** Card and row borders stay as the Pro design has them.                                                                                                                                               |
| D6  | Dark avatar initial: `onDusk` on `dusk` is 4.23:1 (the small initial in the header avatar needs 4.5).                                                                                                                                                              | **Darken the dark `dusk` token slightly** so the initial reaches 4.5:1. It is a design-token change; the large Profile initial is unaffected.                                                                                                                                   |
| D7  | The keyboard stays light in dark mode (`keyboardAppearance` is never set).                                                                                                                                                                                         | **Set it from the theme** on every text input, so the keyboard follows dark mode. No copy or label change.                                                                                                                                                                      |
| D8  | The brand generator leftovers (`assets/brand/source/*`, `scripts/generate-brand-assets.mjs`, `npm run brand:generate`) were kept in RD-M2 until now.                                                                                                               | **Delete them**, with their doc lines. `brand:validate` and the Daybreak assets stay.                                                                                                                                                                                           |

## (a) State coverage

"Today" means what the screen shows now. "Board" means the state board and Pro pictures. Marks: **ok** matches, **gap** needs work, **not built** the data cannot support it.

| Screen                      | Loading                                | Offline                                            | Error                                                      | Empty                              | Coach learning                   |
| --------------------------- | -------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------- | -------------------------------- |
| Today                       | skeletons, ok                          | banner and last-known data, ok                     | `StateCard` with Support ID, ok                            | `EmptyState` (rule 6), ok          | **gap**, D3 (state exists)       |
| Plan                        | skeletons, ok                          | banner and last-known data, ok                     | `StateCard` with Support ID, ok                            | `EmptyState`, ok                   | not built (Plan rules, COACH-M1) |
| Item detail                 | skeletons, ok                          | banner, ok                                         | banner with Support ID, ok                                 | "Item unavailable" `StateCard`, ok | n/a                              |
| Item form (edit load)       | skeleton, ok                           | banner, ok                                         | banner with Support ID, ok                                 | n/a                                | n/a                              |
| Quick Log                   | skeleton, ok                           | banner, ok                                         | failure banner and "Reload supported actions", ok          | plain text line, ok                | n/a                              |
| Notifications               | skeletons, ok                          | banner, ok                                         | banner with Support ID, ok                                 | `EmptyState`, ok                   | n/a                              |
| Score breakdown             | none (data from Today)                 | follows Today                                      | follows Today                                              | no score text, ok                  | n/a                              |
| Notification permission     | skeleton, ok                           | n/a (device setting)                               | banner, ok                                                 | n/a                                | n/a                              |
| Create account (policy)     | banner text, ok                        | **gap**: no offline message (shows policy failure) | banner and retry, no Support ID (policy call carries none) | n/a                                | n/a                              |
| Profile (legal rows)        | rows hide until loaded, ok             | rows stay hidden, ok                               | link failure banner, ok                                    | n/a                                | n/a                              |
| Onboarding                  | **gap**: spinner and text, full screen | failure banner (drafts stay), ok                   | failure banner and "Try again", ok                         | n/a                                | step 7 card, ok                  |
| App boot ("Preparing POS…") | **gap**: full-screen spinner           | n/a                                                | n/a                                                        | n/a                                | n/a                              |
| Theme restore               | **gap**: full-screen spinner           | n/a                                                | n/a                                                        | n/a                                | n/a                              |
| App error boundary          | n/a                                    | n/a                                                | **gap**: old components                                    | n/a                                | n/a                              |
| Not found                   | n/a                                    | n/a                                                | **gap**: old components                                    | n/a                                | n/a                              |
| Voice sheet                 | "Working it out…" mark, ok             | listens offline, Add waits, ok                     | `Banner` per failure, ok                                   | n/a                                | n/a                              |

Reduce Motion: skeletons, the working mark, the mic core, the launch overlay and the other animation files already read the setting. A scan of every file that animates found none without a check.

## (b) Dark mode

| Area                                          | Finding                                                                                                                                                                                                               | Fix                                                  |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Hard-coded colours, shadows, images in source | **None** found outside token files (scanned `src` and `app`).                                                                                                                                                         | none                                                 |
| Text on every surface                         | All pairs pass 4.5:1 in dark except `onDusk` on `dusk` (4.23).                                                                                                                                                        | D6                                                   |
| Input and code-box borders                    | 1.40:1 in dark, 1.16:1 in light, below 3:1.                                                                                                                                                                           | D5                                                   |
| Keyboard                                      | Always light.                                                                                                                                                                                                         | D7                                                   |
| Native date picker                            | Follows the theme (`themeVariant`), but its selected-day colour is set by iOS (known since RD-M1).                                                                                                                    | report only                                          |
| Glass tab bar blur, sheet scrim, status bar   | Already follow the mode.                                                                                                                                                                                              | verify in screenshots                                |
| Old screens still on old tokens               | The app-wide restoring screen, error boundary, 404 page, the dev Voice debug screen, `ShellModalPanel` spacing.                                                                                                       | port in (c)                                          |
| Screens to photograph in dark                 | Welcome, Sign in, Create account, Verify, Forgot, Reset, Today, Plan, item form and detail, Quick Log, Voice (all steps), Notifications, Profile, Onboarding (8 steps), the three auth states, the permission screen. | Founder screenshots; I run the pairs check in tests. |

## (c) Old design system: importers and replacements

Search run on this branch. "Old" means the old theme fields (`theme.colors`, `theme.spacing`, `theme.radii`, `theme.typography`, `theme.controlSizes`, `theme.motionDuration`, `theme.accessibility`, `theme.shadows`, `theme.opacity`), the old tokens module, `NativeWind`, and the old components.

**Old components (`AppText`, `Button`, `Card`, `Screen`, `Stack`, plus `Box`, `LoadingIndicator`, `buttonVisualStyle`, `POSIcon` that they use):**

| Importer                                                    | What it is                                 | Replacement                                                                                |
| ----------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `src/features/foundation/FoundationScreen.tsx` (+ its test) | No route uses it; only test mocks name it. | **Delete**, and update the two tests that mock it.                                         |
| `src/features/voice/debug/VoiceDebugScreen.tsx`             | Dev only voice test screen                 | Port to `DayScreen`, `DayText`, `Button`, `ListGroup`. No behavior change.                 |
| `src/navigation/NavigationBoundaries.tsx`                   | App-wide "Preparing POS…" screen           | Static Daylight mark and skeleton, same label "Restoring access" and text (D2, finding 4). |
| `src/components/feedback/AppErrorBoundary.tsx`              | "POS could not finish starting"            | `StateCard` and `Button`, same words and retry.                                            |
| `app/+not-found.tsx`                                        | 404 screen                                 | `StateCard` and `Button`, same words and destinations.                                     |

**Old theme fields read outside the old folders (non-test):** `NativePicker` (accent colour of the picker), `AuthEntrance` (`motionDuration`), `ShellModalPanel` (`spacing.sm`), `ComponentGalleryScreen`, `NavigationBoundaries`, `ThemeProvider` itself, and the three `_layout.tsx` files (`contentStyle` background). Each moves to `theme.daylight` values.

**Old tokens, NativeWind, icons:** `src/design-system/tokens`, `src/design-system/nativewind`, `src/design-system/icons` (`POSIcon`), `global.css`, `tailwind.config.js`, `nativewind-env.d.ts`, the `jsxImportSource: 'nativewind'` in Babel and `withNativeWind` in Metro. After the five importers move, the only users are each other. D1 covers the packages.

**Tests that read old tokens** (updated, not journeys): `ThemeProvider.test`, `tokens.test`, `nativewind.test`, `Button.test`, `navigation-shell.test`, `NavigationBoundaries.test`, `Shell.test`, `auth.test`.

**Theme API after removal:** `useTheme()` and `createTheme()` stay, returning `{ mode, isDark, daylight }`. The `daylight` name stays so every screen keeps working.

**Gate:** I run this search before the first delete and again after the last one. The report shows both results. Nothing is deleted while any importer remains.

**Dead assets and styles to remove (D8):** `assets/brand/source/*`, `scripts/generate-brand-assets.mjs`, the `brand:generate` script, its lines in `docs/native-brand-assets.md`.

## (d) Accessibility gaps

| Area                 | Finding                                                                                                                                               | Fix                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Largest Dynamic Type | 10 text styles cap at 1.4× or 1.5×. No `allowFontScaling={false}` anywhere. No `numberOfLines` truncation outside the dev gallery.                    | D4; then check each screen at the largest size in screenshots.                         |
| Contrast, text       | One failure: dark `onDusk` on `dusk` 4.23:1 (small avatar initial).                                                                                   | D6.                                                                                    |
| Contrast, non-text   | Input and code-box edges 1.16:1 / 1.40:1.                                                                                                             | D5.                                                                                    |
| Touch targets        | Every pressable is 44 pt (40 pt controls add a 2 pt hit slop on each side). Static "coming later" chips are not controls.                             | none                                                                                   |
| VoiceOver labels     | The three pressables without a role or label are intentional (hidden backdrop, wrapper, hidden launch overlay). Every screen has a header-role title. | none; reading order needs a device check                                               |
| VoiceOver order      | Cannot be proven from code.                                                                                                                           | **Unverified until you run VoiceOver** on Today, Plan, form, Voice, Inbox, Onboarding. |
| Reduce Motion        | Every animation file checks it. Full-screen spinners (finding 4) are replaced by static shapes.                                                       | remove the spinners.                                                                   |
| Labels that change   | None planned. `FI-X-03` and `FI-X-08` in the inventory still name old tokens and the old voice haptic; those doc lines are updated.                   | doc only                                                                               |

## Order of work

1. Token changes (D5, D6) and keyboard (D7), with contrast tests. 2. Static loading states replace the full-screen spinners. 3. Coach learning card (D3). 4. Dynamic Type caps (D4). 5. Port the five importers (c). 6. Importer search, delete, search again. 7. Remove NativeWind config (and packages if D1 approves). 8. Dead assets (D8), docs, inventory lines. 9. Self-check, all gates.
