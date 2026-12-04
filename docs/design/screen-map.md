# POS redesign — screen map

One row per screen: the approved design, the current code, and what must keep working. Read with `daylight-spec.md`. Pictures are in `screens/png/`, exact values in `screens/source/` (open the HTML in a browser; each phone frame is a `div.ph`).

**Rule for every row:** the design decides the look; the current code decides the behavior. Every function in the "Must keep" column must still work after the rebuild, even when the picture doesn't show it. If a function has no obvious home in the design, place it in the Daylight style and list it in your report. Never delete a route, action, state or accessibility label without founder approval.

Generated Dec 4, 2026 against `pos-mobile` develop `db4c1a5`. RD-M0 turns the "Must keep" column into a full, verified inventory (`docs/design/function-inventory.md`).

## App screens

| Screen | Design (screens/png) | Route → code | Must keep (starting list) | Milestone |
| --- | --- | --- | --- | --- |
| Today | `batch1-core--01-today.png`; dark `batch3-dark--01-today-dark.png` | `app/(app)/(tabs)/index.tsx` → `src/features/today/TodayScreen` | Plan items for today, complete and undo, open item, add item, voice mic (only when available), notifications bell with unread count, profile, pull to refresh, offline banner, Today recommendation, entry to Quick Log | RD-M2 |
| Today, empty | `batch1-core--04-today-empty.png` | same | Empty state with Say it (voice, when available) and Type it | RD-M2 |
| Plan | `batch1-core--02-plan.png`; dark `batch3-dark--02-plan-dark.png` | `app/(app)/(tabs)/plan.tsx` → `src/features/plan/PlanScreen` | Date selection (selected-date rules in `docs/plan-selected-date.md`), back to Today, items for the date, open item, add to that date, voice for that date | RD-M2 |
| Tab bar | every screen with tabs | `app/(app)/(tabs)/_layout.tsx` → `src/features/app-shell/ShellTabBar` | Today, Plan, Focus, Review tabs; Focus and Review stay placeholders ("coming soon") | RD-M2 |
| Focus, Review | (placeholders) | `focus.tsx`, `review.tsx` → `app-shell/ShellScreens` | Placeholder screens only | RD-M2 |
| New / edit item | `batch1-core--03-new-item.png` | `plan-item-new.tsx`, `plan-item-edit.tsx` → `src/features/today/PlanItemFormScreen` | Title, date, time toggle, start, end, priority, validation messages, idempotent save, cancel, edit existing, prefill from Voice "Type it instead" | RD-M3 |
| Item detail | no picture: use PlanCard, Button and sheet patterns | `plan-item.tsx` → `src/features/today/PlanItemDetailScreen` | View, edit, complete/undo, delete with confirmation, every action it has today | RD-M3 |
| Quick Log | `batch3-screens--01-quick-log.png` | `quick-log.tsx` → `src/features/today/QuickActionsScreen` | Say it (voice), Type it, "coming later" chips are display only | RD-M3 |
| Voice: explainer | `batch1-voice--01-1-explainer.png` | `src/features/voice/sheet/*` | Copy from `copy.ts` (VOICE-M6), Continue / Not now, then iOS prompts | RD-M3 |
| Voice: listening | `batch1-voice--02-2-listening.png` | same | Live words, 30 s limit, Stop, Cancel, interruptions; caption copy from `copy.ts` | RD-M3 |
| Voice: review + clarify | `batch1-voice--03-3-clarify.png`; dark `batch3-dark--03-voice-review-dark.png` | same | Every field editable, AM/PM and other clarifications, Add disabled until answered, Cancel, "Heard" line | RD-M3 |
| Voice: saving | `batch1-voice--04-4-saving.png` | same | Card locked, single request, retries, still-trying text | RD-M3 |
| Voice: added | `batch1-voice--05-5-success.png` | same | Toast with View, new-row highlight | RD-M3 |
| Voice: can't do / unknown outcome / permission off / offline | `batch1-voice--06-6-can-t-do.png` (others: same pattern) | same | Rejection messages, Type it instead, Try again, Close, Open Settings, unknown-outcome copy, offline Add block | RD-M3 |
| Notifications inbox | `batch3-screens--02-notifications.png`; dark `batch3-dark--04-notifications-dark.png` | `notifications.tsx` → `src/features/notifications/InboxScreen` | Filters, unread, mark read, mark all read, open the linked item, every state the inbox has | RD-M3 |
| Notification permission | no picture: Daylight sheet style | `notification-permission.tsx` → `src/features/notification-permission/*` | Everything in `docs/notification-permission.md` (contextual entry only, Enable, Not now, settings path, limited states) | RD-M3 |
| Profile | `batch3-screens--03-profile.png` | `profile.tsx` → `src/features/app-shell/ShellScreens` | Log out; appearance setting. Show only rows that work today (see decisions) | RD-M3 |
| Privacy & data | `batch3-screens--04-privacy.png` | no route yet | Links to Terms and Privacy Policy. Export and delete account are not built (see decisions) | RD-M3 |
| Voice debug | none | `dev/voice-debug.tsx` | Leave unstyled; dev only | — |

## Account and onboarding

| Screen | Design | Route → code | Must keep | Milestone |
| --- | --- | --- | --- | --- |
| Welcome | no picture: use sign-in style | `(auth)/welcome.tsx` → `auth/screens/WelcomeScreen` | Everything it does today | RD-M4 |
| Sign in | `batch2-auth--01-sign-in.png` | `(auth)/sign-in.tsx` → `auth/screens/SignInScreen` | Validation, errors, forgot password, create account link, too-many-attempts and security states | RD-M4 |
| Create account | `batch2-auth--02-create-account.png` | `(auth)/create-account.tsx` | Password strength, three unchecked consent boxes, Terms and Privacy links from the registration policy, 18+ | RD-M4 |
| Verify email | `batch2-auth--03-verify.png` | `(auth)/verify-email.tsx` | Resend timer, different email, open mail | RD-M4 |
| Reset password | `batch2-auth--04-reset.png` | `forgot-password.tsx`, `reset-password.tsx`, `reset-link-sent.tsx`, `password-updated.tsx` | Non-revealing copy, every step it has today | RD-M4 |
| Auth states | no picture: use States board style | `offline.tsx`, `security-state.tsx`, `too-many-attempts.tsx` | All copy and recovery actions | RD-M4 |
| Onboarding | `batch2-onboarding--01…08` | `(onboarding)/index.tsx` → `src/features/onboarding/*` | Life areas (pick up to 3), goals, **unit system and currency confirmation** (exist in code, not in the pictures), completion, recovery and failure handling | RD-M4 |

## States (every screen that loads data)

| State | Design | Must keep | Milestone |
| --- | --- | --- | --- |
| Loading | `batch3-states--01-loading.png` | Skeletons, no full-screen spinner; static under Reduce Motion | RD-M5 |
| Offline | `batch3-states--02-offline.png` | Last-known data, offline banner, voice listens offline, Add waits | RD-M5 |
| Error | `batch3-states--03-error.png` | Try again, reference id, data-safe copy | RD-M5 |
| Coach still learning | `batch3-states--04-coach-learning.png` | Rule 7 of the Coach rules | RD-M5 / COACH-M1 |
| Dark mode | `batch3-dark--*` | Every screen in dark, 4.5:1 contrast | RD-M5 |

Batch 4 (`batch4-future-modules--*`) is reference only. Do not build.

## Open decisions for the founder (before the milestone that needs them)

| ID | Question | Recommendation | Needed by |
| --- | --- | --- | --- |
| RD-D1 | Onboarding step 6 ("Only the nudges that help") vs. Notifications v1, which asks only after the first timed item | Keep step 6 as information only ("we'll offer reminders when you add a timed item"); no iOS prompt during onboarding | RD-M4 |
| RD-D2 | Unit system and currency steps exist in code but not in the 8 designed steps | Keep both, styled like "Any goals to start with?" (step 5) | RD-M4 |
| RD-D3 | Onboarding step 4 "Connect your life" shows Apple Health and Calendar as "Coming later" | Keep as designed: display only, nothing to tap | RD-M4 |
| RD-D4 | Profile and Privacy & data show rows that aren't built (export data, delete account, change password, goals editing) | Show only working rows in the beta; account deletion gets its own milestone (it is an App Store requirement) | RD-M3 |
| RD-D5 | Focus and Review tabs | Keep tabs with a short "coming soon" screen | RD-M2 |
