# Daylight Pro — picture index

Approved Daylight Pro screens, rendered from `../source/` (each source file has a light and a dark copy of every frame: the `sc-for` over themes renders `.lt` then `.dk`). Captions are the designer notes under each frame; they carry behavior rules — read them.

## Boards (whole page, JPEG)

- `pro-00-direction-icon--board.jpg`
- `pro-01-launch--board.jpg`
- `pro-02-system--board.jpg`
- `pro-03-motion--board.jpg`
- `pro-04-prototype--board.jpg`
- `pro-10-today--board.jpg`
- `pro-11-plan--board.jpg`
- `pro-12-voice--board.jpg`
- `pro-13-everyday--board.jpg`
- `pro-14-account--board.jpg`
- `pro-15-onboarding--board.jpg`

## Launch

| Picture                                                                 | Theme | Note                                                                                                                                                                |
| ----------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pro-01-launch--01-0-ms-native-splash-expo-splash-screen-sh--light.png` | light | 0 ms · NATIVE SPLASH expo-splash-screen shows the mark at the horizon on the theme ground. The JS overlay’s first frame is identical, so the hand-off is invisible. |
| `pro-01-launch--02-280-ms-arc-draws-the-day-s-fill-draws-fr--light.png` | light | 280 ms · ARC DRAWS The day’s fill draws from the left in sunrise orange while the sun rises with it. 640 ms, ease in-out (0.65, 0, 0.35, 1).                        |
| `pro-01-launch--03-640-ms-sun-arrives-the-sun-stops-where-t--light.png` | light | 640 ms · SUN ARRIVES The sun stops where the day is now (2 PM here; 6 AM sits low left, 9 PM low right in dusk indigo). A soft halo pulses once, 1 → 1.15 → 1.      |
| `pro-01-launch--04-820-ms-wordmark-pos-fades-in-and-rises-6--light.png` | light | 820 ms · WORDMARK POS fades in and rises 6 px, 180 ms ease-out. Light haptic (selection) when it settles. This is the only beat that plays on every cold start.     |
| `pro-01-launch--05-1040-ms-hand-off-the-mark-shrinks-and-tr--light.png` | light | 1040 ms · HAND-OFF The mark shrinks and travels up toward the score card’s arc while Today fades in beneath it. 220 ms, spring (damping 22, stiffness 160).         |
| `pro-01-launch--06-1250-ms-today-content-settles-in-order-h--light.png` | light | 1250 ms · TODAY Content settles in order: header, Coach (+60 ms), score (+120 ms), rows (+180 ms), each a 240 ms fade with a 4 px rise. Input is live from here.    |
| `pro-01-launch--07-live-looping--light.png`                             | light | LIVE · LOOPING                                                                                                                                                      |
| `pro-01-launch--08-0-ms-native-splash-expo-splash-screen-sh--dark.png`  | dark  | 0 ms · NATIVE SPLASH expo-splash-screen shows the mark at the horizon on the theme ground. The JS overlay’s first frame is identical, so the hand-off is invisible. |
| `pro-01-launch--09-280-ms-arc-draws-the-day-s-fill-draws-fr--dark.png`  | dark  | 280 ms · ARC DRAWS The day’s fill draws from the left in sunrise orange while the sun rises with it. 640 ms, ease in-out (0.65, 0, 0.35, 1).                        |
| `pro-01-launch--10-640-ms-sun-arrives-the-sun-stops-where-t--dark.png`  | dark  | 640 ms · SUN ARRIVES The sun stops where the day is now (2 PM here; 6 AM sits low left, 9 PM low right in dusk indigo). A soft halo pulses once, 1 → 1.15 → 1.      |
| `pro-01-launch--11-820-ms-wordmark-pos-fades-in-and-rises-6--dark.png`  | dark  | 820 ms · WORDMARK POS fades in and rises 6 px, 180 ms ease-out. Light haptic (selection) when it settles. This is the only beat that plays on every cold start.     |
| `pro-01-launch--12-1040-ms-hand-off-the-mark-shrinks-and-tr--dark.png`  | dark  | 1040 ms · HAND-OFF The mark shrinks and travels up toward the score card’s arc while Today fades in beneath it. 220 ms, spring (damping 22, stiffness 160).         |
| `pro-01-launch--13-1250-ms-today-content-settles-in-order-h--dark.png`  | dark  | 1250 ms · TODAY Content settles in order: header, Coach (+60 ms), score (+120 ms), rows (+180 ms), each a 240 ms fade with a 4 px rise. Input is live from here.    |
| `pro-01-launch--14-live-looping--dark.png`                              | dark  | LIVE · LOOPING                                                                                                                                                      |

## Today

| Picture                                                                | Theme | Note                                                                                                                       |
| ---------------------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------- |
| `pro-10-today--01-today-priority-now-row-44-pt-completion---light.png` | light | TODAY Priority NOW row, 44 pt completion circles, glass tab bar. Voice button shows only when Voice is available.          |
| `pro-10-today--02-today-evening-all-done-after-5-pm-the-ar--light.png` | light | TODAY · EVENING, ALL DONE After 5 PM the arc turns dusk indigo. Coach rule 5. Finished rows stay visible, struck through.  |
| `pro-10-today--03-today-empty-coach-rule-6-as-the-whole-sc--light.png` | light | TODAY · EMPTY Coach rule 6 as the whole screen. Say it opens Voice; Type it opens the item form.                           |
| `pro-10-today--04-today-loading-skeletons-match-the-real-l--light.png` | light | TODAY · LOADING Skeletons match the real layout; shimmer 1.2 s, static under Reduce Motion.                                |
| `pro-10-today--05-today-offline-last-known-plan-coach-acti--light.png` | light | TODAY · OFFLINE Last-known plan. Coach action dims (it would save). Voice still listens; Add waits.                        |
| `pro-10-today--06-today-error-data-safe-copy-one-action-re--light.png` | light | TODAY · ERROR Data-safe copy, one action, reference id for support.                                                        |
| `pro-10-today--07-today-timezone-unavailable-existing-stat--light.png` | light | TODAY · TIMEZONE UNAVAILABLE Existing state, restyled. Copy keeps your message; the Settings path is a suggested addition. |
| `pro-10-today--08-score-breakdown-opens-from-the-score-car--light.png` | light | SCORE BREAKDOWN Opens from the score card. Every item that counts, completed or not.                                       |
| `pro-10-today--09-today-priority-now-row-44-pt-completion---dark.png`  | dark  | TODAY Priority NOW row, 44 pt completion circles, glass tab bar. Voice button shows only when Voice is available.          |
| `pro-10-today--10-today-evening-all-done-after-5-pm-the-ar--dark.png`  | dark  | TODAY · EVENING, ALL DONE After 5 PM the arc turns dusk indigo. Coach rule 5. Finished rows stay visible, struck through.  |
| `pro-10-today--11-today-empty-coach-rule-6-as-the-whole-sc--dark.png`  | dark  | TODAY · EMPTY Coach rule 6 as the whole screen. Say it opens Voice; Type it opens the item form.                           |
| `pro-10-today--12-today-loading-skeletons-match-the-real-l--dark.png`  | dark  | TODAY · LOADING Skeletons match the real layout; shimmer 1.2 s, static under Reduce Motion.                                |
| `pro-10-today--13-today-offline-last-known-plan-coach-acti--dark.png`  | dark  | TODAY · OFFLINE Last-known plan. Coach action dims (it would save). Voice still listens; Add waits.                        |
| `pro-10-today--14-today-error-data-safe-copy-one-action-re--dark.png`  | dark  | TODAY · ERROR Data-safe copy, one action, reference id for support.                                                        |
| `pro-10-today--15-today-timezone-unavailable-existing-stat--dark.png`  | dark  | TODAY · TIMEZONE UNAVAILABLE Existing state, restyled. Copy keeps your message; the Settings path is a suggested addition. |
| `pro-10-today--16-score-breakdown-opens-from-the-score-car--dark.png`  | dark  | SCORE BREAKDOWN Opens from the score card. Every item that counts, completed or not.                                       |

## Plan

| Picture                                                               | Theme | Note                                                                                                          |
| --------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------- |
| `pro-11-plan--01-plan-date-strip-with-previous-next-day-m--light.png` | light | PLAN Date strip with previous/next day, month picker and Today. Coach for the selected date (rules 2, 4–7).   |
| `pro-11-plan--02-plan-empty-date-the-add-button-names-the--light.png` | light | PLAN · EMPTY DATE The add button names the date it adds to.                                                   |
| `pro-11-plan--03-plan-choose-date-restyled-container-arou--light.png` | light | PLAN · CHOOSE DATE Restyled container around the native date picker the app uses today.                       |
| `pro-11-plan--04-new-item-focused-field-gets-a-2-pt-sunri--light.png` | light | NEW ITEM Focused field gets a 2 pt sunrise ring. Save is idempotent, as today.                                |
| `pro-11-plan--05-new-item-validation-messages-sit-under-t--light.png` | light | NEW ITEM · VALIDATION Messages sit under the field they belong to; the save button waits until they’re fixed. |
| `pro-11-plan--06-edit-item-same-form-prefilled--light.png`            | light | EDIT ITEM Same form, prefilled.                                                                               |
| `pro-11-plan--07-item-detail-complete-edit-and-the-time-z--light.png` | light | ITEM DETAIL Complete, Edit and the time zone details row, as in code. No delete or undo yet.                  |
| `pro-11-plan--08-item-detail-completed-completed-state-wi--light.png` | light | ITEM DETAIL · COMPLETED Completed state with the time it was done.                                            |
| `pro-11-plan--09-item-unavailable-existing-copy-daylight---light.png` | light | ITEM UNAVAILABLE Existing copy, Daylight empty-state pattern.                                                 |
| `pro-11-plan--10-item-changed-elsewhere-existing-review-l--light.png` | light | ITEM CHANGED ELSEWHERE Existing review-latest flow, shown as a notice banner.                                 |
| `pro-11-plan--11-plan-date-strip-with-previous-next-day-m--dark.png`  | dark  | PLAN Date strip with previous/next day, month picker and Today. Coach for the selected date (rules 2, 4–7).   |
| `pro-11-plan--12-plan-empty-date-the-add-button-names-the--dark.png`  | dark  | PLAN · EMPTY DATE The add button names the date it adds to.                                                   |
| `pro-11-plan--13-plan-choose-date-restyled-container-arou--dark.png`  | dark  | PLAN · CHOOSE DATE Restyled container around the native date picker the app uses today.                       |
| `pro-11-plan--14-new-item-focused-field-gets-a-2-pt-sunri--dark.png`  | dark  | NEW ITEM Focused field gets a 2 pt sunrise ring. Save is idempotent, as today.                                |
| `pro-11-plan--15-new-item-validation-messages-sit-under-t--dark.png`  | dark  | NEW ITEM · VALIDATION Messages sit under the field they belong to; the save button waits until they’re fixed. |
| `pro-11-plan--16-edit-item-same-form-prefilled--dark.png`             | dark  | EDIT ITEM Same form, prefilled.                                                                               |
| `pro-11-plan--17-item-detail-complete-edit-and-the-time-z--dark.png`  | dark  | ITEM DETAIL Complete, Edit and the time zone details row, as in code. No delete or undo yet.                  |
| `pro-11-plan--18-item-detail-completed-completed-state-wi--dark.png`  | dark  | ITEM DETAIL · COMPLETED Completed state with the time it was done.                                            |
| `pro-11-plan--19-item-unavailable-existing-copy-daylight---dark.png`  | dark  | ITEM UNAVAILABLE Existing copy, Daylight empty-state pattern.                                                 |
| `pro-11-plan--20-item-changed-elsewhere-existing-review-l--dark.png`  | dark  | ITEM CHANGED ELSEWHERE Existing review-latest flow, shown as a notice banner.                                 |

## Voice

| Picture                                                                | Theme | Note                                                                                                                                   |
| ---------------------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `pro-12-voice--01-1-first-use-copy-from-copy-ts-voice-m6-w--light.png` | light | 1 · FIRST USE Copy from copy.ts (VOICE-M6), word for word. Then Apple’s prompts.                                                       |
| `pro-12-voice--02-2-listening-mic-core-breathes-with-input--light.png` | light | 2 · LISTENING Mic core breathes with input level (1 → 1.08); rings ripple every 1.6 s; words fade in as heard. Same in light and dark. |
| `pro-12-voice--03-3-working-it-out-the-sun-mark-pulses-gen--light.png` | light | 3 · WORKING IT OUT The sun mark pulses gently while the parser runs on device.                                                         |
| `pro-12-voice--04-4-review-question-every-field-editable-a--light.png` | light | 4 · REVIEW + QUESTION Every field editable. Add stays disabled until the time is answered (shown answered here).                       |
| `pro-12-voice--05-4b-review-with-a-note-parser-hints-appea--light.png` | light | 4b · REVIEW WITH A NOTE Parser hints appear as a quiet dusk note, never an error.                                                      |
| `pro-12-voice--06-5-adding-card-locked-one-request-retries--light.png` | light | 5 · ADDING Card locked, one request, retries; ‘Still trying’ appears after a delay.                                                    |
| `pro-12-voice--07-6-added-sheet-closes-new-row-glows-sunri--light.png` | light | 6 · ADDED Sheet closes, new row glows sunrise-soft and fades over 1.2 s, toast with View. Success haptic.                              |
| `pro-12-voice--08-can-t-do-rejection-copy-from-code-one-ta--light.png` | light | CAN’T DO Rejection copy from code: one task, past date, edit or complete requests, didn’t catch that.                                  |
| `pro-12-voice--09-unknown-outcome-honest-when-the-save-can--light.png` | light | UNKNOWN OUTCOME Honest when the save can’t be confirmed.                                                                               |
| `pro-12-voice--10-permission-off-open-settings-or-type-ins--light.png` | light | PERMISSION OFF Open Settings or type instead.                                                                                          |
| `pro-12-voice--11-offline-voice-still-listens-offline-add---light.png` | light | OFFLINE Voice still listens offline; Add waits.                                                                                        |
| `pro-12-voice--12-1-first-use-copy-from-copy-ts-voice-m6-w--dark.png`  | dark  | 1 · FIRST USE Copy from copy.ts (VOICE-M6), word for word. Then Apple’s prompts.                                                       |
| `pro-12-voice--13-2-listening-mic-core-breathes-with-input--dark.png`  | dark  | 2 · LISTENING Mic core breathes with input level (1 → 1.08); rings ripple every 1.6 s; words fade in as heard. Same in light and dark. |
| `pro-12-voice--14-3-working-it-out-the-sun-mark-pulses-gen--dark.png`  | dark  | 3 · WORKING IT OUT The sun mark pulses gently while the parser runs on device.                                                         |
| `pro-12-voice--15-4-review-question-every-field-editable-a--dark.png`  | dark  | 4 · REVIEW + QUESTION Every field editable. Add stays disabled until the time is answered (shown answered here).                       |
| `pro-12-voice--16-4b-review-with-a-note-parser-hints-appea--dark.png`  | dark  | 4b · REVIEW WITH A NOTE Parser hints appear as a quiet dusk note, never an error.                                                      |
| `pro-12-voice--17-5-adding-card-locked-one-request-retries--dark.png`  | dark  | 5 · ADDING Card locked, one request, retries; ‘Still trying’ appears after a delay.                                                    |
| `pro-12-voice--18-6-added-sheet-closes-new-row-glows-sunri--dark.png`  | dark  | 6 · ADDED Sheet closes, new row glows sunrise-soft and fades over 1.2 s, toast with View. Success haptic.                              |
| `pro-12-voice--19-can-t-do-rejection-copy-from-code-one-ta--dark.png`  | dark  | CAN’T DO Rejection copy from code: one task, past date, edit or complete requests, didn’t catch that.                                  |
| `pro-12-voice--20-unknown-outcome-honest-when-the-save-can--dark.png`  | dark  | UNKNOWN OUTCOME Honest when the save can’t be confirmed.                                                                               |
| `pro-12-voice--21-permission-off-open-settings-or-type-ins--dark.png`  | dark  | PERMISSION OFF Open Settings or type instead.                                                                                          |
| `pro-12-voice--22-offline-voice-still-listens-offline-add---dark.png`  | dark  | OFFLINE Voice still listens offline; Add waits.                                                                                        |

## Everyday

| Picture                                                                   | Theme | Note                                                                                                                       |
| ------------------------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------- |
| `pro-13-everyday--01-quick-log-say-it-and-type-it-work-today---light.png` | light | QUICK LOG Say it and Type it work today. ‘Coming later’ chips are display only.                                            |
| `pro-13-everyday--02-notifications-filters-all-today-plan-unr--light.png` | light | NOTIFICATIONS Filters All / Today / Plan, unread dots, mark all as read, load more. Tapping marks read and opens the item. |
| `pro-13-everyday--03-notifications-empty-sun-set-low-on-the-r--light.png` | light | NOTIFICATIONS · EMPTY Sun set low on the right: the day is done.                                                           |
| `pro-13-everyday--04-notification-permission-copy-from-code-r--light.png` | light | NOTIFICATION PERMISSION Copy from code. Reached only from a contextual entry (Notifications v1).                           |
| `pro-13-everyday--05-profile-only-rows-that-work-legal-links---light.png` | light | PROFILE Only rows that work: legal links and Log out. Name shown if the session has it.                                    |
| `pro-13-everyday--06-profile-sign-out-failed-existing-error-a--light.png` | light | PROFILE · SIGN-OUT FAILED Existing error, as a banner.                                                                     |
| `pro-13-everyday--07-privacy-data-needs-a-route-rd-d4-approve--light.png` | light | PRIVACY & DATA Needs a route (RD-D4). Approved privacy copy from the spec’s repo notes.                                    |
| `pro-13-everyday--08-focus-placeholder-rd-d5-tab-stays-short---light.png` | light | FOCUS · PLACEHOLDER RD-D5: tab stays, short coming-soon screen.                                                            |
| `pro-13-everyday--09-review-placeholder-same-pattern-dusk-tin--light.png` | light | REVIEW · PLACEHOLDER Same pattern, dusk tint for the evening tab.                                                          |
| `pro-13-everyday--10-quick-log-say-it-and-type-it-work-today---dark.png`  | dark  | QUICK LOG Say it and Type it work today. ‘Coming later’ chips are display only.                                            |
| `pro-13-everyday--11-notifications-filters-all-today-plan-unr--dark.png`  | dark  | NOTIFICATIONS Filters All / Today / Plan, unread dots, mark all as read, load more. Tapping marks read and opens the item. |
| `pro-13-everyday--12-notifications-empty-sun-set-low-on-the-r--dark.png`  | dark  | NOTIFICATIONS · EMPTY Sun set low on the right: the day is done.                                                           |
| `pro-13-everyday--13-notification-permission-copy-from-code-r--dark.png`  | dark  | NOTIFICATION PERMISSION Copy from code. Reached only from a contextual entry (Notifications v1).                           |
| `pro-13-everyday--14-profile-only-rows-that-work-legal-links---dark.png`  | dark  | PROFILE Only rows that work: legal links and Log out. Name shown if the session has it.                                    |
| `pro-13-everyday--15-profile-sign-out-failed-existing-error-a--dark.png`  | dark  | PROFILE · SIGN-OUT FAILED Existing error, as a banner.                                                                     |
| `pro-13-everyday--16-privacy-data-needs-a-route-rd-d4-approve--dark.png`  | dark  | PRIVACY & DATA Needs a route (RD-D4). Approved privacy copy from the spec’s repo notes.                                    |
| `pro-13-everyday--17-focus-placeholder-rd-d5-tab-stays-short---dark.png`  | dark  | FOCUS · PLACEHOLDER RD-D5: tab stays, short coming-soon screen.                                                            |
| `pro-13-everyday--18-review-placeholder-same-pattern-dusk-tin--dark.png`  | dark  | REVIEW · PLACEHOLDER Same pattern, dusk tint for the evening tab.                                                          |

## Account

| Picture                                                                  | Theme | Note                                                                                                                                       |
| ------------------------------------------------------------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `pro-14-account--01-welcome-the-launch-sunrise-continues-int--light.png` | light | WELCOME The launch sunrise continues into the welcome hero for signed-out users.                                                           |
| `pro-14-account--02-sign-in-show-hide-password-forgot-passwo--light.png` | light | SIGN IN Show/hide password, Forgot Password, Create Account link.                                                                          |
| `pro-14-account--03-sign-in-error-field-and-form-errors-anno--light.png` | light | SIGN IN · ERROR Field and form errors, announced to VoiceOver.                                                                             |
| `pro-14-account--04-create-account-existing-fields-the-15-ch--light.png` | light | CREATE ACCOUNT Existing fields, the 15-character rule and the two unchecked consent boxes. No 18+ box or strength meter (not in redesign). |
| `pro-14-account--05-verify-email-six-digit-code-resend-timer--light.png` | light | VERIFY EMAIL Six-digit code, resend timer, change email.                                                                                   |
| `pro-14-account--06-forgot-password-non-revealing-copy-kept--light.png`  | light | FORGOT PASSWORD Non-revealing copy kept.                                                                                                   |
| `pro-14-account--07-reset-link-sent-same-wording-whether-or---light.png` | light | RESET LINK SENT Same wording whether or not the address exists.                                                                            |
| `pro-14-account--08-reset-password-new-and-confirm-password---light.png` | light | RESET PASSWORD New and confirm password with the existing 15-character rule.                                                               |
| `pro-14-account--09-password-updated-back-to-sign-in--light.png`         | light | PASSWORD UPDATED Back to sign in.                                                                                                          |
| `pro-14-account--10-offline-auth-offline-state--light.png`               | light | OFFLINE Auth offline state.                                                                                                                |
| `pro-14-account--11-security-state-generic-safe-copy--light.png`         | light | SECURITY STATE Generic, safe copy.                                                                                                         |
| `pro-14-account--12-too-many-attempts-retry-period-countdown--light.png` | light | TOO MANY ATTEMPTS Retry period countdown; Try Again unlocks at 0:00.                                                                       |
| `pro-14-account--13-welcome-the-launch-sunrise-continues-int--dark.png`  | dark  | WELCOME The launch sunrise continues into the welcome hero for signed-out users.                                                           |
| `pro-14-account--14-sign-in-show-hide-password-forgot-passwo--dark.png`  | dark  | SIGN IN Show/hide password, Forgot Password, Create Account link.                                                                          |
| `pro-14-account--15-sign-in-error-field-and-form-errors-anno--dark.png`  | dark  | SIGN IN · ERROR Field and form errors, announced to VoiceOver.                                                                             |
| `pro-14-account--16-create-account-existing-fields-the-15-ch--dark.png`  | dark  | CREATE ACCOUNT Existing fields, the 15-character rule and the two unchecked consent boxes. No 18+ box or strength meter (not in redesign). |
| `pro-14-account--17-verify-email-six-digit-code-resend-timer--dark.png`  | dark  | VERIFY EMAIL Six-digit code, resend timer, change email.                                                                                   |
| `pro-14-account--18-forgot-password-non-revealing-copy-kept--dark.png`   | dark  | FORGOT PASSWORD Non-revealing copy kept.                                                                                                   |
| `pro-14-account--19-reset-link-sent-same-wording-whether-or---dark.png`  | dark  | RESET LINK SENT Same wording whether or not the address exists.                                                                            |
| `pro-14-account--20-reset-password-new-and-confirm-password---dark.png`  | dark  | RESET PASSWORD New and confirm password with the existing 15-character rule.                                                               |
| `pro-14-account--21-password-updated-back-to-sign-in--dark.png`          | dark  | PASSWORD UPDATED Back to sign in.                                                                                                          |
| `pro-14-account--22-offline-auth-offline-state--dark.png`                | dark  | OFFLINE Auth offline state.                                                                                                                |
| `pro-14-account--23-security-state-generic-safe-copy--dark.png`          | dark  | SECURITY STATE Generic, safe copy.                                                                                                         |
| `pro-14-account--24-too-many-attempts-retry-period-countdown--dark.png`  | dark  | TOO MANY ATTEMPTS Retry period countdown; Try Again unlocks at 0:00.                                                                       |

## Onboarding

| Picture                                                                     | Theme | Note                                                                |
| --------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------- |
| `pro-15-onboarding--01-1-promise-arc-and-sun-carry-over-from-la--light.png` | light | 1 · PROMISE Arc and sun carry over from launch.                     |
| `pro-15-onboarding--02-2-how-pos-works-the-daily-loop-one-pictu--light.png` | light | 2 · HOW POS WORKS The daily loop, one picture.                      |
| `pro-15-onboarding--03-3-improve-seven-areas-from-the-api-at-le--light.png` | light | 3 · IMPROVE Seven areas from the API; at least one required.        |
| `pro-15-onboarding--04-4-connect-preferences-only-nothing-conne--light.png` | light | 4 · CONNECT Preferences only. Nothing connects here (RD-D3).        |
| `pro-15-onboarding--05-5-goals-units-and-currency-confirmed-her--light.png` | light | 5 · GOALS Units and currency confirmed here (RD-D2).                |
| `pro-15-onboarding--06-5-goals-error-field-error-from-the-exist--light.png` | light | 5 · GOALS ERROR Field error from the existing rules.                |
| `pro-15-onboarding--07-6-notifications-preferences-only-no-ios---light.png` | light | 6 · NOTIFICATIONS Preferences only. No iOS prompt here (RD-D1).     |
| `pro-15-onboarding--08-6-offline-drafts-stay-nothing-marked-sav--light.png` | light | 6 · OFFLINE Drafts stay; nothing marked saved.                      |
| `pro-15-onboarding--09-7-pos-intelligence-preview-of-the-coach---light.png` | light | 7 · POS INTELLIGENCE Preview of the Coach card, labeled Learning.   |
| `pro-15-onboarding--10-8-you-re-ready-sun-rises-enter-pos-runs---light.png` | light | 8 · YOU’RE READY Sun rises; Enter POS runs the hand-off into Today. |
| `pro-15-onboarding--11-restoring-resume-on-the-saved-step--light.png`       | light | RESTORING Resume on the saved step.                                 |
| `pro-15-onboarding--12-setup-unavailable-safe-recovery--light.png`          | light | SETUP UNAVAILABLE Safe recovery.                                    |
| `pro-15-onboarding--13-1-promise-arc-and-sun-carry-over-from-la--dark.png`  | dark  | 1 · PROMISE Arc and sun carry over from launch.                     |
| `pro-15-onboarding--14-2-how-pos-works-the-daily-loop-one-pictu--dark.png`  | dark  | 2 · HOW POS WORKS The daily loop, one picture.                      |
| `pro-15-onboarding--15-3-improve-seven-areas-from-the-api-at-le--dark.png`  | dark  | 3 · IMPROVE Seven areas from the API; at least one required.        |
| `pro-15-onboarding--16-4-connect-preferences-only-nothing-conne--dark.png`  | dark  | 4 · CONNECT Preferences only. Nothing connects here (RD-D3).        |
| `pro-15-onboarding--17-5-goals-units-and-currency-confirmed-her--dark.png`  | dark  | 5 · GOALS Units and currency confirmed here (RD-D2).                |
| `pro-15-onboarding--18-5-goals-error-field-error-from-the-exist--dark.png`  | dark  | 5 · GOALS ERROR Field error from the existing rules.                |
| `pro-15-onboarding--19-6-notifications-preferences-only-no-ios---dark.png`  | dark  | 6 · NOTIFICATIONS Preferences only. No iOS prompt here (RD-D1).     |
| `pro-15-onboarding--20-6-offline-drafts-stay-nothing-marked-sav--dark.png`  | dark  | 6 · OFFLINE Drafts stay; nothing marked saved.                      |
| `pro-15-onboarding--21-7-pos-intelligence-preview-of-the-coach---dark.png`  | dark  | 7 · POS INTELLIGENCE Preview of the Coach card, labeled Learning.   |
| `pro-15-onboarding--22-8-you-re-ready-sun-rises-enter-pos-runs---dark.png`  | dark  | 8 · YOU’RE READY Sun rises; Enter POS runs the hand-off into Today. |
| `pro-15-onboarding--23-restoring-resume-on-the-saved-step--dark.png`        | dark  | RESTORING Resume on the saved step.                                 |
| `pro-15-onboarding--24-setup-unavailable-safe-recovery--dark.png`           | dark  | SETUP UNAVAILABLE Safe recovery.                                    |
