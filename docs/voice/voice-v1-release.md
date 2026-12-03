# Voice v1 release record (VOICE-M6)

Feature: Voice v1 (`POS-VOICE-PRD-001`). Date of device session: 2026-12-03, physical iPhone 16 Plus,
dev client rebuilt for this session. Backend: local, `VOICE_ENTRY_MODE=allowlist`.
Status: DRAFT for founder review. The go/no-go line at the end is for the founder to fill.

## 1. Gate results (VOICE-M6, Part C)

| Gate | What                                                                                                   | Result           | Evidence                                                                                                                                                                                                                                                                                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M6-1 | Explainer shows the new wording; Continue and Not now both visible (QA-01, QA-02)                      | YES              | Founder, fresh install. Sheet height now follows the window (`BottomSheet`), so content scrolls instead of clipping                                                                                                                                                                                                                                                    |
| M6-2 | iOS speech prompt shows the new purpose string (QA-02)                                                 | YES              | Founder. Apple's own "sent to Apple" line is fixed iOS wording and still appears above ours                                                                                                                                                                                                                                                                            |
| M6-3 | Airplane Mode: mic stays, listening and card work, Add blocked, then saves once (AC-19, QA-07)         | YES              | Founder. Backend: exactly 1 new row, 1 receipt, 1 `POST /api/v1/plan/items` (201) after the network returned, log `entry_source=voice`, no content                                                                                                                                                                                                                     |
| M6-4 | Microphone off: mic stays, message with Open Settings and Type it instead, no listening (AC-02, QA-08) | YES              | Founder                                                                                                                                                                                                                                                                                                                                                                |
| M6-5 | App data folder after use: no cached content, no audio, no test phrases (QA-09)                        | YES, with a note | `devicectl` download: no `fsCachedData`, 0 audio files, 0 matches for test phrases or `api/v1` in text or binary. `Library/Caches/<bundle>/Cache.db` exists but is empty (0 rows in all three cache tables, empty WAL). Stored app settings: `@pos/voice-explainer-seen` and `@pos/voice-flag-cache` (account id, boolean, time) only. Founder accepted the empty file |
| M6-6 | 15+ minute idle, then add by voice and by hand, still signed in (QA-06)                                | DEFERRED         | Founder decision: run after the screen redesign. The code fix is AUTH-M1; its unit and integration tests pass, but the 15-minute device check has not been done                                                                                                                                                                                                        |
| M6-7 | Kill switch (`VOICE_ENTRY_MODE=off` removes the mic after foreground; restore brings it back)          | DEFERRED         | Founder decision, not run in this session. It passed in VOICE-M5 (G-series) before the later changes                                                                                                                                                                                                                                                                   |

A defect found during M6-3 (not in the original table): when the API was unreachable the HTTP
client labelled the failure `unexpected` instead of `network` on the phone, because React Native
does not always reject `fetch` with a `TypeError`. The mic therefore hid offline even after
VOICE-M5-FIX. Fixed in `src/api/client/httpClient.ts` (any failure before a response is a network
failure) with tests, and re-checked on the device.

## 2. Defect table (VOICE-QA-01 to VOICE-QA-09, plus one new)

| ID                | Summary                                                                                                                  | Final status                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| VOICE-QA-01       | "Not now" clipped on the explainer                                                                                       | Fixed (sheet height). M6-1 YES. Largest Dynamic Type not separately signed off: deferred with G22                                       |
| VOICE-QA-02       | iOS shows Apple's "sent to Apple" line on the speech prompt                                                              | Fixed as far as POS controls: new purpose string and explainer text say so. Apple's line is OS wording. Accepted                        |
| VOICE-QA-03       | No hint when the microphone has no audio                                                                                 | Deferred to the redesign                                                                                                                |
| VOICE-QA-04       | A voice item with no time and no priority is not a row on Today                                                          | Deferred to the redesign (product decision)                                                                                             |
| VOICE-QA-05       | Recognition accuracy (for example "Water the plants")                                                                    | Accepted. The person edits the title on the card                                                                                        |
| VOICE-QA-06       | Access token rejected about every 10 minutes, signs the person out, can discard the card                                 | Fixed in code by AUTH-M1 (silent renewal, retry once with the same Idempotency-Key, 30-day sliding session). Device check M6-6 deferred |
| VOICE-QA-07       | Mic disappears offline                                                                                                   | Fixed (VOICE-M5-FIX last-known flag, plus the M6 HTTP client fix). M6-3 YES                                                             |
| VOICE-QA-08       | Mic hidden when microphone permission is off                                                                             | Fixed (VOICE-M5-FIX keeps the mic). M6-4 YES                                                                                            |
| VOICE-QA-09       | Item titles cached on the phone's disk                                                                                   | Fixed (native no-store URL cache). M6-5 YES                                                                                             |
| VOICE-QA-10 (new) | After deleting and reinstalling the app, the person is still signed in because the Keychain keeps the refresh credential | Open. Not a voice defect. Needs its own milestone (clear the stored credential on the first launch after install)                       |

## 3. Deferred to after the redesign

- G19 sign-out purge of the voice card.
- G17 incoming call during listening.
- G22 VoiceOver and Dynamic Type, including the explainer at the largest size.
- The 15-minute idle check (M6-6) and the kill switch re-check (M6-7).
- VOICE-QA-03, VOICE-QA-04, VOICE-QA-10.

## 4. Flag settings for the friends beta (recommendation; the founder decides)

- Staging backend: `VOICE_ENTRY_MODE=on` (only invited testers exist there).
- Staging mobile build: `EXPO_PUBLIC_VOICE_ENABLED=true`.
- Production backend: `VOICE_ENTRY_MODE=off`. Production mobile build: `EXPO_PUBLIC_VOICE_ENABLED=false`.
- Before the beta: publish the Voice section of the privacy policy
  (`docs/legal/privacy-voice-section.md`) and go through its App Store label checklist.
- The privacy URL comes from the backend (`CURRENT_PRIVACY_URL`), not from the app.

## 5. Test data

On 2026-12-03 the founder confirmed removal of the founder test account's VOICE-M5 session rows
(2 Dec, 00:00 to 03:00) and VOICE-M6 row (3 Dec, from 17:00). One guarded transaction deleted
exactly 16 `plan_creation_receipts` and 16 `plan_items`; it would have rolled back on any other
count. The account now has 38 items and 38 receipts: the October items, plus 4 items from the
2 Dec evening session with a friend, which the founder chose to keep.

## 6. Go / no-go

Decision: ______________________ Signed: ______________________ Date: ______________
