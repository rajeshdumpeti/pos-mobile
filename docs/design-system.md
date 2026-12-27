# POS design system

The design system is the Daylight Pro system in `src/design-system/`. It is shared presentation
infrastructure: it does not own product behavior or feature-specific composition. The earlier
violet system (old tokens, old components, `POSIcon`, the illustration set and NativeWind) was
removed in RD-M5.

## Structure and dependency direction

```text
src/design-system/
  theme/      ThemeProvider, theme resolution, useTheme() -> { mode, isDark, daylight }
  daylight/   tokens, components, icons, motion, fonts, haptics (the whole system)
```

Imports flow one way: `daylight/tokens` → `theme` → `daylight/components` → feature screens → routes.
Tokens and the theme never import feature code. Components know nothing about nutrition, money,
focus or any other product domain.

## Rules

- Screens and components read colours, spacing, radii and type from `useTheme().daylight`. There are
  no hard-coded colours, shadows or inline images outside the token files (checked in RD-M5).
- Use `DayPressable`, never a style function on `Pressable` (`pressable.test.tsx` explains why).
- Light and dark are both required. Text is at least 4.5:1 and the edge of an input is at least 3:1
  (`tokens.test.ts` measures every pair in both modes).
- Touch targets are at least 44 pt (a 40 pt control adds a 2 pt hit slop). Text follows the system
  text size; only the floating tab bar labels are capped.
- Reduce Motion: every animation reads the setting; loading states are static shapes, never a
  full-screen spinner (`RestoringScreen`, skeletons).
- Icons are the Daylight icon set (`daylight/icons`), drawn with `react-native-svg`.

## Daylight Pro foundation (RD-M1)

`src/design-system/daylight/` holds the Daylight Pro design system. It was built beside the earlier system in RD-M1; screens adopted it in RD-M2 to RD-M4 and RD-M5 deleted the old tokens, components and `POSIcon`.

```text
src/design-system/daylight/
  tokens.ts     colors (light/dark), type, spacing, radii, sizes, elevation; names only in components
  fonts.ts      useDaylightFonts(): Manrope + Inter from the Expo Google Fonts packages
  motion/       duration/spring tokens, Reanimated helpers, useReducedMotion, useReduceTransparency, haptics
  icons/        Icon: the 26 Pro icons (+ chevDown) drawn with react-native-svg
  components/   Button, Chip, CoachCard, DaySummary, PlanRow, PlanCard, FloatingActions,
                FloatingTabBar, Toast, Banner, Skeleton, TextField, DateStrip, DateTimePickerSheet,
                ScreenHeader, ListRow/ListGroup, EmptyState, StateCard, ProgressBar, SunArcMark,
                InfoTip (the small "i" that explains a label; also `info` on SwitchRow)
                (+ DayText, DayPressable, CompletionCircle)
```

- **Tokens** reach components as `useTheme().daylight` (`colors`, `type`, `spacing`, `radii`,
  `sizes`, `elevation`). `theme.colors` and the other current tokens are unchanged.
- **Contrast** is verified in `tokens.test.ts` for every text pairing. Spec "Resolved values" in
  `docs/design/daylight-spec.md` lists where Pro replaced the v1.0 spec and the two shades changed
  for accessibility.
- **Reduce Motion** (`useReducedMotion`): movement stops and every change becomes a fade of 150 ms.
  **Reduce Transparency** (`useReduceTransparency`): `FloatingTabBar` uses a solid `surface`.
  Both read the iOS setting once at import and follow changes.
- **Haptics** (`daylightHaptics`) follow the Pro motion board and are best effort. They stay on
  under Reduce Motion.
- **Pressed styles.** Use `DayPressable` (or a plain style plus `onPressIn` state, as the current
  `Button` does), never a style function on `Pressable`. In this app a function passed as
  `Pressable` style was not applied on device: the control rendered with no fill, border or layout,
  while unit tests still passed. `pressable.test.tsx` fails if a Daylight component reintroduces it.
- **Metro watcher.** A Metro server started before new folders were added can serve a stale file map
  (the new `daylight/` folder was "unresolvable"); restart it (`--clear`) after adding files.
- **BottomSheet** has one look, the Daylight one (28 radius, grab handle, Pro scrim). Voice and the
  date and time picker use it. The old look and its `look` prop were removed in RD-M3.
- **Gallery** (`__DEV__` only): `pos://dev/component-gallery?mode=light|dark|both&section=<id>`.
  Sections: tokens, buttons, forms, header, lists, coach, rows, states, navigation, feedback, sheet, icons.
  Extra parameters: `y` scrolls, `open=1` opens the example sheet, `open=picker` opens the date picker
  container, `focus=1` focuses the first text field.
- **Native**: `expo-blur` (glass tab bar) needs a dev-client rebuild. The fonts are bundled JS
  assets and need no native change.

## Daybreak icon and splash assets

`assets/daybreak/` holds the Pro app icon (default, dark, tinted), the Android adaptive layers and the
native splash marks, rendered from `assets/daybreak/source/*.svg` by `scripts/daybreak-assets.sh`. They
are wired into `app.json` (RD-M2); `assets/daybreak/README.md` lists the wiring. The launch animation is
`LaunchOverlay` in `src/design-system/daylight/components/`, mounted in `app/_layout.tsx`.

## Everyday screens (RD-M3)

Voice, Quick Log, the item form and detail, the date and time picker, Notifications, Notification
permission and Profile are built only from `src/design-system/daylight/`. Added for them:
`RoundButton` (round Back and Close), `SegmentedControl` (Notifications filter), `CheckRow`
(checkbox row), `MicCore` and `WorkingMark` (Voice listening and working), plus `disabled` and
`accessibilityHint` on `ListRow`, `inputRef` on `TextField`, `confirmDisabled` and `onDismissed` on
`DateTimePickerSheet`. Removed: `PlanningCard` and `PlanningButton` (`TodayVisuals.tsx`),
`ErrorState`, and the old `BottomSheet` look. The notification permission screen has no entry point;
in a dev build open `pos:///dev/notification-permission-preview?state=denied` (states: not-asked,
granted, provisional, ephemeral, denied, unsupported, busy, failed).

## Account and onboarding (RD-M4)

Welcome, Sign in, Create account, Verify email, the password reset screens, the three auth state
screens and Onboarding are built only from `src/design-system/daylight/`. `AuthScaffold` is now a
Daylight page (round Back or Close, optional sun mark). `TextField` gained `trailingAccessory`
(show/hide password), `errorPrefix` (the existing "Error: " wording) and `hint`. Removed:
`Checkbox`, `Divider`, `IconButton`, `TextInput`, the old `Skeleton` and `EmptyState`, and the
illustration set. Still used by five non-account screens: `AppText`, `Button`, `Card`, `Screen`,
`Stack` (RD-M5). The offline, security and too-many-attempts screens have no entry point; in a dev
build open the gallery section "Previews" or `pos:///dev/auth-states-preview?state=offline`.
