# RD-M4 parity plan: Account and onboarding in Daylight Pro

Status: **approved by the founder (D1 to D8 as recommended; D3 with a copy check; D7 with an import-search result; where the screen map and the code differ, the code wins). Built.**

## Milestone

- Milestone ID: RD-M4. Branch `rd/m4-account` from `develop` at `7b10f1f` (RD-M3 merged, #61).
- Screens in scope: Welcome, Sign in, Create account, Verify email, Forgot password, Reset link sent, Reset password, Password updated, the three auth state screens (offline, security state, too many attempts), and Onboarding (8 steps, restoring, unavailable, failure, conflict review).
- Inventory areas: `FI-WELC` (3), `FI-SIGNIN` (9), `FI-CREATE` (11), `FI-VERIFY` (8), `FI-FORGOT` (2), `FI-RESET` (5), `FI-AUTHSTATE` (4), `FI-ONB` (12): 54 IDs, plus `FI-COPY-03, 06, 08`.
- Pictures (`docs/design/pro/png/`): `pro-14-account--01…24`, `pro-15-onboarding--01…24`.
- Rule check: behavior unchanged (session, silent renewal, signed out on fresh install, validation, consent rules); no accessibility label and no `FI-COPY` text changes; the 12 journeys are not edited; no backend change; no new features.

## Findings that shape this plan

1. **The request and the code disagree in four places.** The request mentions three consent boxes, an 18+ rule and a password strength meter, and "pick up to 3" life areas. The code has **two** consent boxes (Terms, Privacy), **no** age rule, a local **length guide** (not a strength score), and **no cap** on areas. The Pro picture itself says "two unchecked consent boxes. No 18+ box or strength meter". `FI-GAP-13` records the cap as "not in redesign". All four are decisions below (D1, D2).
2. **Welcome has a Pro picture** (`pro-14-account--01`, the launch sunrise continuing into the hero), so it is built from the picture and not from the sign-in style (D6).
3. **Step 4 "Connect your life" is tappable today.** Its cards toggle interest and save `integration_preferences`; J11 walks past it with "Skip for now". RD-D3 says display only, which would change behavior (D3).
4. **The three auth state screens are unreachable and "Try Again" is disabled** (`FI-GAP-14`). The Pro "too many attempts" picture shows a live countdown that unlocks at 0:00, which the code does not have (D5).
5. **The journeys pin these labels, all kept:** `Email`, `Password`, `Sign In`, `Continue with Email`, `Back`, `Continue`, `Skip for now`, `Enter POS`, `Step 1 of 8` (progress), the 8 step titles (`The POS Promise`, `How POS Works`, `What do you want to improve?`, `Connect your life`, `Your goals`, `Smart notifications that work for you`, `Meet POS Intelligence`, `You’re Ready`), `/^Health/`, `/^Sleep/`, `Metric`, `USD`, `Log Out`.
6. **Old design-system pieces:** after this milestone nothing should import `AppText`, `Button`, `Card`, `Screen`, `Stack`, `TextInput`, `Checkbox`, `IconButton`, `Skeleton`, `LoadingIndicator`, `EmptyState` (old), `Divider`, `Box`, or the illustration set. I will check by search and delete what is truly unused (D7).

## Decisions needed (D1 to D8, my recommendation first)

| #   | Question                                                                                                                                                         | Recommendation                                                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Create account: build a third consent box, an 18+ rule and a strength meter as the request says? None exist in code or in the server policy.                     | **No.** Keep the two unchecked boxes (Terms, Privacy) from the policy, no age rule (new behavior and needs a server and legal decision). Restyle the existing local length guide, same wording.                      |
| D2  | Onboarding life areas: add a "pick up to 3" cap?                                                                                                                 | **No cap**, as code and `FI-GAP-13` say. Continue stays disabled until at least one is picked.                                                                                                                       |
| D3  | Step 4 "Connect your life": the request says nothing tappable. Today the cards toggle interest and save `integration_preferences`.                               | **Keep tapping as it is** (behavior unchanged, J11 still passes), restyled with the existing "Connections come later." line. If you want display only, say so and I will make it read-only and save all as deferred. |
| D4  | Verify email "open mail" (`FI-GAP-12`).                                                                                                                          | **Not built.** New behavior; left out.                                                                                                                                                                               |
| D5  | Auth state screens: Pro shows a countdown that unlocks Try Again at 0:00. Code shows a static "— : —" and a disabled Try Again, and nothing opens these screens. | **Restyle only**: static "— : —", Try Again stays as it is today. No countdown (it needs a real retry period). Seen through the dev link in the gallery.                                                             |
| D6  | Welcome: build from the Pro picture (sunrise hero) rather than the sign-in style.                                                                                | **Yes**, picture exists. Existing copy and buttons, sun arc hero instead of the old illustration.                                                                                                                    |
| D7  | Delete the old design-system pieces and the old illustration set once nothing uses them?                                                                         | **Yes**, after a search shows no remaining importer, with their tests. Old tokens and theme stay until RD-M5.                                                                                                        |
| D8  | Step 7 "Meet POS Intelligence": Pro shows a Coach card labeled Learning. Code is text only.                                                                      | **Show a Learning Coach card** built only from the existing step text (no numbers, nothing invented). Back and Continue unchanged.                                                                                   |

## Parity table

Action words: **keep**, **restyle** (same function and accessible name, new look), **picture only**, **not built**, **not in picture** (stays, drawn in the closest Daylight pattern).

### Welcome, Sign in (`pro-14-account--01…03`, `13…15`)

| Inventory ID | Design picture / component                           | Action  | Notes                                                                         |
| ------------ | ---------------------------------------------------- | ------- | ----------------------------------------------------------------------------- |
| FI-WELC-01   | Welcome hero: `SunArcMark`, caption, title, subtitle | restyle | Copy unchanged ("PERSONAL OPERATING SYSTEM", "Welcome to POS", subtitle). D6. |
| FI-WELC-02   | `Button` primary "Continue with Email"               | restyle | Same label and route.                                                         |
| FI-WELC-03   | `Button` text "Create Account" under "New to POS?"   | restyle |                                                                               |
| FI-SIGNIN-01 | title and subtitle                                   | restyle | "Sign In", "Welcome to POS. Make space for what matters."                     |
| FI-SIGNIN-02 | `RoundButton` Back                                   | restyle | Label "Back".                                                                 |
| FI-SIGNIN-03 | `TextField` "Email"                                  | restyle | Email keyboard and autofill kept; validation on blur.                         |
| FI-SIGNIN-04 | `TextField` "Password" with show/hide                | restyle | Switch label "Password visibility" kept.                                      |
| FI-SIGNIN-05 | `Button` "Sign In" (loading)                         | restyle |                                                                               |
| FI-SIGNIN-06 | `Button` text "Forgot Password?"                     | restyle |                                                                               |
| FI-SIGNIN-07 | `Button` text "Create Account"                       | restyle |                                                                               |
| FI-SIGNIN-08 | `Banner variant="success"` (alert)                   | restyle | "Email verified—sign in to continue."                                         |
| FI-SIGNIN-09 | `Banner variant="error"` (alert)                     | restyle | Mapped messages unchanged (`FI-COPY-03`); `pro-14-account--03`.               |

### Create account, Verify email (`pro-14-account--04, 05`, `16, 17`)

| Inventory ID         | Design picture / component                                | Action    | Notes                                                                                                                        |
| -------------------- | --------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| FI-CREATE-01         | title and subtitle                                        | restyle   |                                                                                                                              |
| FI-CREATE-02         | `TextField` x4, password show/hide, length guide          | restyle   | "Full name", "Email", "Password", "Confirm password"; error copy unchanged. Length guide = 4-segment bar, same wording (D1). |
| FI-CREATE-03, 04     | `Banner` / `StateCard` with retry                         | restyle   | Policy loading (alert) and failure, same copy.                                                                               |
| FI-CREATE-05         | consent card: `CheckRow` x2 and two link rows             | restyle   | Both unchecked; Create Account disabled until both checked; link hints kept (D1).                                            |
| FI-CREATE-06         | none                                                      | keep      | Deferred policy: no legal card, same behavior.                                                                               |
| FI-CREATE-07, 10     | `Banner variant="error"` (alert)                          | restyle   | Link failure and create failure.                                                                                             |
| FI-CREATE-08, 09     | `Button` "Create Account", text "Sign In"                 | restyle   |                                                                                                                              |
| FI-CREATE-11         | none (logic)                                              | keep      | Password fields cleared on unmount.                                                                                          |
| FI-VERIFY-01         | title, subtitle with masked email                         | restyle   | Old illustration replaced by `SunArcMark` (D7).                                                                              |
| FI-VERIFY-02         | six boxes + hidden field                                  | restyle   | Field label "Six-digit verification code", hint and "N of 6 digits entered" kept; boxes get the 2 pt sunrise focus ring.     |
| FI-VERIFY-03, 04, 05 | `Button` "Continue", `Banner` alert                       | restyle   | Server failure copy and missing-context message unchanged.                                                                   |
| FI-VERIFY-06         | `Button` secondary "Resend Code" / "Resend Code in Ns"    | restyle   | Countdown from the server deadline unchanged.                                                                                |
| FI-VERIFY-07         | `Button` text "Change Email", `TextField`, "Update Email" | restyle   |                                                                                                                              |
| FI-VERIFY-08         | `RoundButton` Back                                        | restyle   |                                                                                                                              |
| (open mail)          | none                                                      | not built | D4.                                                                                                                          |

### Reset password and auth states (`pro-14-account--06…12`, `18…24`)

| Inventory ID    | Design picture / component                                            | Action  | Notes                                                                                       |
| --------------- | --------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------- |
| FI-FORGOT-01    | modal, `RoundButton` "Close"                                          | restyle | Title and subtitle unchanged.                                                               |
| FI-FORGOT-02    | `TextField` "Email", `Button` "Request Reset Instructions", note card | restyle | Non-revealing copy "If that address is eligible, instructions will be sent." exactly as is. |
| FI-RESET-01     | "Check your email" page, `SunArcMark`, "Back to Sign In"              | restyle | Same wording whether or not the address exists.                                             |
| FI-RESET-02     | `TextField` "New password", "Confirm password", length guide          | restyle | Rule min 15 and "Passwords must match." unchanged.                                          |
| FI-RESET-03     | `StateCard` / `Banner`                                                | restyle | Expired or unavailable link copy unchanged.                                                 |
| FI-RESET-04     | "Password updated" page, `Button` "Back to Sign In"                   | restyle |                                                                                             |
| FI-RESET-05     | `RoundButton` Back (clears the in-memory token)                       | restyle |                                                                                             |
| FI-AUTHSTATE-01 | `StateCard notice` icon wifi                                          | restyle | "You're offline", body, "Try Again" (disabled as today).                                    |
| FI-AUTHSTATE-02 | `StateCard` + retry card                                              | restyle | "Too many attempts", "— : —" with label "Retry time unavailable". D5.                       |
| FI-AUTHSTATE-03 | `StateCard error`                                                     | restyle | "Something went wrong", body, "Try Again" (disabled as today).                              |
| FI-AUTHSTATE-04 | none                                                                  | keep    | Session restore failure shows nothing on screen.                                            |

### Onboarding (`pro-15-onboarding--01…12`, `13…24`)

| Inventory ID | Design picture / component          | Action  | Notes                                                                                                                                                                                                      |
| ------------ | ----------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (frame)      | progress bar, Back, Continue footer | restyle | Progress keeps label "Step N of 8" and the announcement; `ProgressBar`.                                                                                                                                    |
| FI-ONB-01    | `01` promise: `SunArcMark`          | restyle | "The POS Promise", "We help you become your best self."                                                                                                                                                    |
| FI-ONB-02    | `02` how it works                   | restyle | "How POS Works", "Everything connects. Not just another tracker."                                                                                                                                          |
| FI-ONB-03    | `03` areas: `ListRow` check cards   | restyle | Seven areas from the API, "Selected"/"Optional", no maximum (D2); Continue disabled with none.                                                                                                             |
| FI-ONB-04    | `04` connect                        | restyle | Cards stay tappable as today (D3); "Skip for now" kept.                                                                                                                                                    |
| FI-ONB-05    | `05`, `06` goals, units, currency   | restyle | "Unit system" (Metric, Imperial) and "Currency" (USD, INR, CAD, GBP, EUR, AUD) as `Chip role="radio"`-style choices, goal `TextField`s with per-field errors; disclaimers unchanged (`FI-COPY-08`). RD-D2. |
| FI-ONB-06    | `07`, `08` notifications            | restyle | Topic cards, "Skip for now", offline draft banner "Drafts stay; nothing marked saved". No iOS prompt (RD-D1).                                                                                              |
| FI-ONB-07    | `09` intelligence                   | restyle | Learning `CoachCard` from the existing text only (D8).                                                                                                                                                     |
| FI-ONB-08    | `10` ready: sun rises               | restyle | "You're Ready", "Enter POS" disabled until the server says ready; sun rise off under Reduce Motion.                                                                                                        |
| FI-ONB-09    | `11` restoring                      | restyle | "Restoring your setup…" with `Skeleton`/progress.                                                                                                                                                          |
| FI-ONB-10    | `12` unavailable                    | restyle | "Setup is temporarily unavailable", "Your choices remain unchanged.", "Try again".                                                                                                                         |
| FI-ONB-11    | `Banner variant="error"` (alert)    | restyle | Failure map copy unchanged (`FI-COPY-04`), rate-limit seconds line kept.                                                                                                                                   |
| FI-ONB-12    | `Banner notice` + `Button`          | restyle | "I reviewed the refreshed setup".                                                                                                                                                                          |

## Dev-only preview and deletions

- **Auth states preview:** a dev-only section in the component gallery (and route `dev/auth-states-preview?state=offline|security|too-many-attempts`) shows the three unreachable screens. Not reachable in a release build; the route-inventory test gets the new line, as in RD-M3.
- **Deleted at the end (D7), after a search proves no importer:** old `AppText`, `Box`, `Button`, `Card`, `Checkbox`, `Divider`, `EmptyState`, `IconButton`, `LoadingIndicator`, `Screen`, `Skeleton`, `Stack`, `TextInput`, `buttonVisualStyle`, the illustration set (`src/design-system/illustrations`), and their tests. The old tokens and `POSIcon` wait for RD-M5.

## Order of work

1. Component additions (auth `Scaffold`, code boxes, length bar, option cards) with tests. 2. Welcome and Sign in. 3. Create account and Verify email. 4. Forgot and Reset. 5. Auth states and the dev preview. 6. Onboarding. 7. Deletions. 8. Self-check (journeys J1, J11, J12 and the rest, all gates).

## Result: import search for D7 (RD-M4 build)

Deleted (no importer outside the old design-system folder): `Checkbox`, `Divider`, `IconButton`, `TextInput` (and its test), the old `Skeleton`, the old `EmptyState`, and the whole illustration set `src/design-system/illustrations` (registry, assets, test). `ErrorState` was already gone in RD-M3.

Kept because something still imports it:

| Old piece                                                 | Still imported by                                                                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppText`, `Card`, `Screen`, `Stack`, `Button`            | `VoiceDebugScreen` (dev only, left unstyled by the screen map), `FoundationScreen`, `NavigationBoundaries`, `AppErrorBoundary`, `app/+not-found.tsx` |
| `Box`, `LoadingIndicator`, `buttonVisualStyle`, `POSIcon` | each other (`Card`, `Stack`, `Button`)                                                                                                               |
| `BottomSheet`                                             | `VoiceSheet`, the date and time picker sheet, the gallery (it is the Daylight sheet since RD-M3)                                                     |

These five screens are outside RD-M4 (error boundary, not-found, navigation boundary pages, a dev debug screen and a foundation placeholder). Restyling or deleting them, and the old tokens, is for RD-M5.

## Step 4 copy check (D3): exact visible strings and saved state

Nothing says or implies a service is connected, with one wording risk to decide on.

- Title `Connect your life`; subtitle `Choose preferences only. Connections come later.`; buttons `Continue`, `Skip for now`, `Back`.
- Cards (one per identifier the server returns): `Apple Health`, `Health Connect`, `Apple Watch`, `Calendar`, `Reminders`, `Wearables`, each with a status word `Selected` or `Optional`.
- Saved: `integration_preferences` with `interested` (card selected) or `deferred` (not selected, or Skip). Nothing connects and no permission is requested.
- **Possible misreading:** `Selected` beside `Apple Health` or `Calendar` could be read as "connected" or "turned on". The subtitle says preferences only, but the status word is the thing under the eye. Not changed. A safer word would say it is a preference (for example "Interested"), which needs your approval because it is visible copy.
