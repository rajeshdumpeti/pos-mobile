# RD-M6 plan: Today in "Layered Glass"

Status: **confirmed (C1 to C4 yes) and built. Uncommitted on `rd/m6-glass`. Build results are at the end.**

## Milestone

- Milestone ID: RD-M6. Branch `rd/m6-glass`, created from `rd/m5-polish` (commit `4ae227d`, plus the three root-file deletions that are still uncommitted). After RD-M5 merges into `develop`, the founder rebases this branch onto `develop` (I do not run rebase).
- Scope: the look and feel of the Today screen only. Generic parts (`GlassBackground`, `GlassCard`, glass variants of `CoachCard`, `ScreenHeader`, `FloatingTabBar`) are built so Plan, Focus and Review can adopt them in a later milestone.
- Source: the Claude Design "Direction B, Layered Glass" board and its build prompt. **A mockup is not an approval**; the approved decisions below override it.
- Rules: behavior, copy, order, accessibility labels and navigation unchanged. No new features. No new package (`react-native-svg` and `expo-blur` are already installed). Journeys J01–J12 are not edited. No backend change. No new animation: the background is static, and Reduce Motion needs nothing extra.

## Founder decisions that shape this plan (already approved)

| #   | Decision                                                                                                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Gradients and blobs use `react-native-svg` only.                                                                                                                                                                                                |
| 2   | The code wins. Not added: "On track", a mic in the tab bar, new "Say it / Type it" copy, the "A clear day ahead" title, sample names or items. The current centre control is kept and styled as the raised orb. Existing copy stays everywhere. |
| 3   | Today only, built from generic components.                                                                                                                                                                                                      |
| 4   | Contrast wins over the mockup: text 4.5:1, non-text 3:1, measured on the worst case. Failing tokens may be adjusted and are listed here.                                                                                                        |
| 5   | Time of day changes only the blob colours, using the existing 5 PM dusk rule. No animation is added.                                                                                                                                            |
| 6   | Headings of 28 pt and larger are capped at 2.0× Dynamic Type. The greeting may wrap. Text uses `minHeight` and wrapping, never fixed heights.                                                                                                   |

## What exists today (so nothing is built twice)

- `FloatingTabBar` already uses `expo-blur`, a glass fill and the Reduce Transparency fallback (solid `surface`). The mockup changes its look; the mechanics stay.
- `EmptyState` on Today already has "Say it" and "Type it" buttons (voice when available). Only its style changes.
- `DayScreen` is a flat `background` colour. `ScreenHeader` already has the unread dot on the bell and an optional `statusText` that Today does not pass (so "On track" stays absent).
- The centre control in `ShellTabBar` is a grid icon in a soft-orange circle. It stays; it becomes the raised 58 pt orb.
- `useReduceTransparency()` already exists in `motion/accessibilityPreferences.ts`.

## Element map: mockup to code

| Mockup element                                    | Code today                        | Plan                                                                                                                                                                                        |
| ------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page: base colour plus four radial blobs          | `DayScreen` flat `background`     | New `GlassBackground` (SVG radial gradients, static). `DayScreen` gets an opt-in `glass` prop. Only Today passes it. Other screens are unchanged.                                           |
| Orange halo and two white rings behind the avatar | none                              | Part of `GlassBackground`'s header decoration, hidden from VoiceOver.                                                                                                                       |
| Header: date, greeting, bell, avatar              | `ScreenHeader`                    | Opt-in `glass` look: glass bell, greeting 32/35 (Today only, wraps), date row unchanged. No "On track".                                                                                     |
| Coach hero card with two ghost layers             | `CoachCard` (flat `coach` fill)   | `variant`-independent `glass` look: SVG navy gradient, corner glow (the two ghost layers were removed in the follow-up below). All copy, buttons and animation logic unchanged.             |
| Empty-day card                                    | `EmptyState`                      | Drawn on `GlassCard`. Same title, body, footnote and buttons.                                                                                                                               |
| Score card with arc                               | `DaySummary`                      | Drawn on `GlassCard`. Arc geometry unchanged; adds a 15 pt orange 30% under-stroke for glow. Score numeral grows from 34 to the largest size that fits (mockup 46, checked in screenshots). |
| DAILY STATUS block                                | text on the page                  | Unchanged position. In the mockup the score card sits under this label; in the code it is above. Code order wins.                                                                           |
| Up Next, Top Priorities, Today's Wins lists       | `TodayRow` lists on the page      | Each list sits in a `GlassCard`. The row whose existing label is `NOW` gets the raised-row look. Wins uses the success-tinted card.                                                         |
| Today's Progress card (not in the mockup)         | plain surface card                | `GlassCard`, same content.                                                                                                                                                                  |
| Floating tab bar, active capsule, orb             | `FloatingTabBar`, `ShellTabBar`   | New fills, border, active capsule and 58 pt raised orb. **Shared by every tab** (see C1).                                                                                                   |
| "+" button                                        | `FloatingActions` / `RoundButton` | Same 56 pt ink button, glass-safe shadow. Position unchanged.                                                                                                                               |
| Banner, StateCard, skeletons, sheets              | existing                          | Unchanged.                                                                                                                                                                                  |

## Contrast results (measured, not guessed)

Method: every colour is composited over the page base with each blob at its peak alpha, all blobs stacked. This is stricter than anything on screen, because the real blobs fade out and rarely overlap. Pairs below 4.5:1 (text) or 3:1 (non-text) must be fixed; the build adds a test that composites the real tokens the same way and fails on a regression. Script: scratchpad `m6/contrast.mjs`.

**Light, mockup values**

| Pair                                                           | Result                  |
| -------------------------------------------------------------- | ----------------------- |
| text, secondary, tertiary on glass card (fill 60%)             | 11.7 / 5.9 / 4.7, pass  |
| success text on glass                                          | 4.9, pass               |
| **accent text `#A4500F` on glass**                             | **4.22, fail**          |
| **secondary text bare on the header over blob and halo**       | **3.7 to 4.1, fail**    |
| completion ring on glass                                       | 3.35 worst, pass (3:1)  |
| tab bar labels, selected label on capsule                      | 4.5 or better, pass     |
| Coach: white, secondary text                                   | 7.6 and 4.95, pass      |
| **Coach: orange label and tertiary line over the corner glow** | **3.43 and 3.05, fail** |

**Dark, mockup values**

| Pair                                             | Result                                                     |
| ------------------------------------------------ | ---------------------------------------------------------- |
| **every text colour on the 7% white glass fill** | **fails, secondary 2.2:1** (white fill lifts the backdrop) |
| **text bare on the header over blob and halo**   | **secondary 2.6:1, fail**                                  |
| completion ring over the orange and ember blobs  | 1.1:1, fail (visible only over the plain base)             |
| **Coach lighter navy `#38486A`: orange label**   | **2.9 to 3.6, fail**                                       |
| tab bar labels, selected label on capsule        | 5.6 or better, pass                                        |

**Changes I will make (each listed in the final report)**

1. Light glass card fill 60% to 78% white: accent text 4.81, tertiary 5.40.
2. Light header: orange blob peak 45% to 30% and halo 60% to 35%: header secondary text 4.76.
3. Dark glass fill: replace the 7% white with a dark tint (`#0B0F15` at 65%): secondary text on cards 5.8, tertiary 5.0.
4. Dark raised row: a dark lift (`#1B2330` tint), not white 13%, so tertiary text stays at or above 4.5.
5. Dark header blobs: orange peak 30% to 16% and halo 40% to 20%: header secondary text 4.8.
6. Dark ring colour `#7C8896` to the existing `circleRing` `#6C7785`, on a dark row backing, so it stays above 3:1.
7. Dark Coach card keeps today's darker `coach` token (`#1F2733` start) instead of the lighter mockup navy. The light Coach card keeps the mockup gradient.
8. Coach corner glow moves away from the orange label (top-right) and drops to 10%. Coach tertiary line brightens one step (`#B4BEC9`, 5.1:1). The Daylight `coachTextTertiary` token is updated, so other Coach cards also get the brighter line (see C3).
9. Tab bar fills use the mockup alphas; no failures found, no change.

Final token values are set in the build against the real compositing test; if a number moves, the doc is updated and the change reported.

## Reduce Transparency and platform fallback

When `useReduceTransparency()` is true, or the platform is not iOS, every `BlurView` is replaced by a solid fill: **light `#FFFFFFE0`, dark `#1B2330F2`** (tab bar, glass cards, glass bell). The blobs stay (they are colour, not transparency) but are drawn at the reduced peaks above. Contrast is tested on both the blur and the solid versions.

## Dynamic Type

- Display, title and metric text (28 pt and larger) get `maxFontSizeMultiplier = 2`, set once in `DayText` by variant. That is the only place the cap lives, and it also applies to those headings on other screens (see C4).
- The greeting wraps. Rows, cards and buttons use `minHeight`; no fixed heights on text.
- Tab bar labels keep their existing 1.4 cap.
- Largest-text screenshots (light and dark) for Today are attached to the report.

## Where I cannot match the mockup (listed in advance)

1. **Frosted saturation.** The mockup uses blur 22 with saturate 1.5. `expo-blur` has no saturation control, so the glass looks slightly flatter. Intensity and tint are tuned to match as closely as possible.
2. **Shadow spread.** React Native shadows have no spread, so `y18 blur36 spread-22` is approximated with a shorter offset (as in the existing elevation tokens). One shadow per view on iOS.
3. **Inner top highlight.** Built as a 1 pt absolutely placed line, not a true inner shadow.
4. **Things not in the app** (decision 2): "On track", a mic in the tab bar, new empty-state words, the name "Razz", the sample plan items, "Design review" and so on.
5. **Section order.** The mockup shows the score card under the DAILY STATUS label; the code has it above. Code order is kept.
6. **Coach card in dark mode** is darker than the mockup (contrast, change 7). The Coach glow is smaller (change 8).
7. **Header and blobs in dark mode** are subtler than the mockup (change 5).
8. **Header name.** The greeting shows the account's real display name; if there is none the existing fallback stays.
9. **Android.** No blur; solid fills as in the fallback. Android is not tested in this milestone.

## Confirmations needed (my recommendation first)

| #   | Question                                                                                                                                                                                                       | Recommendation                                                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | The tab bar is one component shared by Today, Plan, Focus and Review. Restyling it changes the bar on every tab, while the rest of Plan, Focus and Review stays flat. Restyle it everywhere, or only on Today? | **Everywhere.** It is one bar; a bar that changes per tab would look broken. The other screens are only touched by the bar, not their content. |
| C2  | Today-only type changes: greeting 32/35, score numeral up to 46, section labels 12 pt at 0.16em.                                                                                                               | **Yes, on Today only**, checked in screenshots at normal and largest text.                                                                     |
| C3  | The brighter Coach tertiary line (`coachTextTertiary`) is a shared token, so Plan's insight card gets it too. OK?                                                                                              | **Yes.** It only raises contrast.                                                                                                              |
| C4  | The 2.0× heading cap lives in `DayText` and so also applies to titles on Plan, Focus and Review. OK?                                                                                                           | **Yes**, consistent with decision 6.                                                                                                           |

## Build steps (after confirmation)

1. Add tokens to the Daylight `tokens.ts` (page base, glass fills, raised row, mesh and halo colours per time of day, Coach gradient, shadows). No second tokens file.
2. Add `GlassBackground` and `GlassCard` in `daylight/components`, with tests.
3. Add the glass look to `CoachCard`, `ScreenHeader`, `DaySummary`, `EmptyState`, `FloatingTabBar`, the centre orb and the `NOW` raised row, behind opt-in props where the component is shared.
4. Refactor `TodayScreen` onto them. Behavior, copy and labels unchanged.
5. Add the compositing contrast test and the Reduce Transparency tests.
6. Run: `format:check`, `lint`, `typecheck`, `npm test -- --runInBand` (journeys untouched), `api:check`, `expo export`.
7. Screenshots on the simulator: Today light, dark, empty day, largest text, Reduce Transparency on.
8. Report in 10 lines, with the changes above and anything unmatched.

## Build results

- Gates: `format:check`, `lint`, `typecheck`, `api:check`, `brand:validate` pass. `npm test -- --runInBand`: **128 suites, 1349 tests, 2 todo, exit 0** (journeys J01–J12 untouched; `FloatingTabBar.test.tsx` and `Shell.test.tsx` updated for the new tab bar and orb). `npx expo export`: exit 0.
- New tests: `layered.test.ts` (55: stacked worst-case gate for glass surfaces, Coach and tab bar; real-position gate for bare header text), `glass.test.tsx` (16).
- Packages: none added. `tokens.ts` gains `layered` (no second tokens file).

### Contrast: stacked gate against real positions (the numbers asked for)

The hard stacked gate (all blobs and the halo at peak, stacked on one point) is kept for every glass surface. It cost these fills, compared with what the real blob positions would allow (lowest card fill that keeps text at 4.5:1 or better, worst of secondary, tertiary, accent and success text):

| Mode  | Needed by the stacked gate | Enough on the real screen | Used |
| ----- | -------------------------- | ------------------------- | ---- |
| Light | about 80% white            | about 60%                 | 88%  |
| Dark  | about 65% dark tint        | about 40%                 | 76%  |

So the gate makes cards about 28 points (light) and 36 points (dark) more opaque than the real screen needs. Bare header text cannot pass a stacked gate at all (secondary text would be 2.2 to 3.3:1 with every blob stacked), so it is gated on the real blob positions instead: secondary text 4.5 to 5.5:1 across morning, afternoon and evening, light and dark.

### Final token changes against the mockup

Light: card fill 88%, raised row 94%, success card 94%, tab bar 82%, header halo 26%, afternoon orange 26%, afternoon sky 28%, evening indigo 12%. Dark: card fill 76% dark tint, raised row a dark lift (82%), success card 86%, halo 20%, evening indigo 26%, brighter card edge and highlight lines. Coach: light keeps the mockup gradient; dark keeps today's darker navy; corner glow 5% and moved to the top right; `coachTextTertiary` is `#B4BEC9` in both modes (shared token).

### Not matched, as found in screenshots

- Dark glass looks flatter than the mockup: near-black cards with light edges, and the colour blobs barely show through the cards. This is the fill opacity above.
- No frosted saturation, shadow spread approximated, inner highlight is a 1 pt line, Android has no blur.
- Section labels (Up Next, Top Priorities, Today's Wins) are drawn in small capitals by style; the words are unchanged.

## Follow-up after device testing (2026-12-21)

- **Coach ghost layers removed.** On a real phone the two layers under the Coach card read as stray cards. The Coach card keeps its gradient, border and corner glow. The 20 pt extra bottom space they needed is gone, and the unused `coachGhost` token was deleted.
- **Bottom clearance on Today.** The scroll content now ends 32 pt higher than before (`contentBottomWithActions` + 32): the centre orb rises above the tab bar and the glass cards cast shadows, so the last row scrolls clear of the floating mic, "+" and the tab bar. Today only. No change to Plan, Focus or Review.
- Checks re-run; light and dark Today screenshots with a real Coach recommendation are in `qa-output/redesign/m6/` (`*--today-followup-*`).
