# POS Shared Voice Entry v1 — Product Requirements Document

Nov 18, 2026 · @Rajesh

## Document control

This PRD is version 1.0, approved by the founder on Nov 19, 2026. It replaces Voice PRD v0.2 and v0.3 as the single source of truth for Voice v1.

| Field           | Value                                                                    |
| --------------- | ------------------------------------------------------------------------ |
| ID              | POS-VOICE-PRD-001                                                        |
| Version         | 1.0 APPROVED (supersedes v0.2 of Nov 15 and v0.3 Reconciled)             |
| Status          | Approved by founder on Nov 19, 2026 (D1 to D15 as written; iPhone first) |
| Parent baseline | POS 02 Master PRD v1.0; POS 04 Core Technical Architecture v1.0          |
| Owner           | Founder (product and final approval)                                     |
| Engineering     | Claude (spec, implementation, validation), founder runs Git              |
| Repos verified  | pos-mobile develop f0a6860; pos-backend develop 0e284d3                  |

**What approval of this document authorizes:** milestones VOICE-M1 to VOICE-M4 (build behind a flag that is off by default). It does **not** authorize production enablement. That needs the separate gates in Rollout.

**Kept from earlier versions (already founder-approved):** Today and Plan only; one item per request; create only; editable review; explicit confirmation before every write; English only; 30-second maximum; no spoken responses.

## Executive summary

**Recommendation: build Voice v1 as a strictly on-device input method that never sends audio or text off the phone, and writes through the existing plan-item API.** It ships behind a server-controlled flag and rolls out in stages. A user taps the mic, says one thing ("workout tomorrow at 7 am"), sees an editable card, and taps Add. Nothing is saved until they do.

Why this design:

- **It removes the largest blockers.** Legal & Privacy is BLOCKED mainly on provider review, retention, subprocessors and processing regions. With no provider and no audio or transcript leaving the device, those questions largely go away.
- **It costs $0 to run.** Apple's on-device recognizer and a local parser need no paid API, consistent with the $0 staging rule.
- **The backend is already ready.** `POST /api/v1/plan/items` already has the fields, validation, idempotency and account isolation Voice needs. Manual entry and Quick Log already use it, so all three paths stay identical.
- **It fails safe.** When on-device recognition is not available, the mic is hidden or explained, and manual entry is always there. The app never quietly falls back to a cloud recognizer.

**Platform position:** Voice launches on **iOS 26 and later** using Apple's on-device SpeechAnalyzer. Android Voice follows once its on-device recognizer is proven on real devices. That fits the iOS-first release.

**What it changes in code:** one new POS-owned native module, one parser library, one review screen and three entry points on mobile. On the backend, one capability flag and one optional entry-source header. There is no new database table and no new create endpoint.

**Honest release note:** a production launch of POS is still blocked by things outside Voice. These are approved Terms and Privacy Policy, a legal entity and domain, a live staging environment and physical-iPhone acceptance. Voice can be built and tested in parallel, but it cannot reach real users before those close.

## Problem, goals and success metrics

Capturing a commitment takes a form today: open Add, type a title, pick a date, maybe pick a time, save. That friction is highest when the user is walking, driving or mid-task, which is exactly when a commitment is most likely to be forgotten. Voice cuts capture to one sentence and one tap, without giving up the trust rule that nothing is written without review.

**Goals**

1. Capture one Today or Plan item by voice in under 10 seconds from tap to saved.
2. Never create an item the user did not explicitly confirm, and never create a duplicate.
3. Keep speech private by design: audio and words never leave the device.
4. Produce exactly the same item that manual entry would produce.

**Non-goals for v1:** editing, completing or deleting by voice; several items in one sentence; recurrence; notes or details; Nutrition, Workout, Money, Health or Focus; wake words or background listening; spoken replies; languages other than English; Android at launch.

**Success metrics.** Release gates must pass before any real user gets Voice. Health metrics are watched during rollout, and those targets are proposed for approval.

| Metric                                                               | Type         | Target                         |
| -------------------------------------------------------------------- | ------------ | ------------------------------ |
| Duplicate items from one confirmation                                | Release gate | 0 across the full test plan    |
| Items written without confirmation                                   | Release gate | 0                              |
| Audio, transcript or item text in any log, analytics or crash report | Release gate | 0 (verified by audit)          |
| Parser accuracy on the golden test set                               | Release gate | at least 95% exact field match |
| Speech end to review card, p95, iPhone 12 or newer                   | Release gate | 2 seconds or less              |
| Voice sessions ending in a saved item                                | Health       | at least 70%                   |
| Saved items the user corrected before confirming                     | Health       | 30% or less                    |
| Sessions abandoned after the review card appears                     | Health       | 20% or less                    |

Health metrics use content-free counters only (see Privacy). If counters are not approved, the health metrics are measured in internal testing instead.

## Scope

v1 is one action: create one plan item by voice, from three places, on iOS 26 and later.

| Area           | v1                                          | Later                                                           |
| -------------- | ------------------------------------------- | --------------------------------------------------------------- |
| Action         | Create one plan item                        | Edit, complete, reschedule, delete by voice                     |
| Entry points   | Today, Plan, Quick Log                      | A global mic in the header, widgets, Siri / App Intents         |
| Fields         | Title, date, start time, end time, priority | Notes, recurrence, reminders                                    |
| Platforms      | iOS 26+ with on-device recognition          | Android once on-device is proven; older iOS                     |
| Language       | English (en-US)                             | Other English locales, then other languages                     |
| Recognition    | On-device only, fail closed                 | Cloud recognition only after a separate legal review            |
| Interpretation | Local rule-based parser                     | On-device language model, only if the parser misses the targets |
| Modules        | Today and Plan                              | Nutrition, Workout, Focus, Money, Health                        |

**Why there is no global header mic in v1:** every v1 entry point has a clear date context (today, or the selected Plan date). That removes the open question of what date to use when nothing is spoken and there is no context. A global mic can come later, once that rule is decided.

## User experience

The experience is tap, speak, check, add. The review card is the single moment of trust: everything POS understood is shown as editable values, and the only way to save is the Add button.

**Entry points.** A mic button sits beside the existing Add action on Today and on Plan, and as a second option on Quick Log. It opens the same Voice sheet everywhere. The context date is today on Today and Quick Log, and the selected date on Plan.

**The journey**

1. **First use.** A short POS screen explains: "Speak one task. It's turned into text on your iPhone. Audio and words never leave your device." Continue leads to the iOS microphone prompt, then the speech recognition prompt. Not now returns to the screen with nothing changed.
2. **Listening.** A bottom sheet shows a live waveform, the words as they are recognized, a 30-second countdown ring, and Done and Cancel. Listening ends on Done or at 30 seconds. A pause never ends it (founder decision, 2026-12-27; it used to end after about 1.5 seconds of silence).
3. **Review card.** It shows the title as a text field, a date chip, an optional time chip, a priority toggle, plus Add and Cancel. Each value can be tapped to edit with the same pickers as manual entry. A short line shows what was heard, so the user can spot a misrecognition.
4. **Clarify when needed.** When something is ambiguous, the card asks inline instead of guessing. For "at 7" it offers chips for 7 AM and 7 PM. Add stays disabled until it is answered.
5. **Saving.** Add turns into a spinner and cannot be tapped again. On success the sheet closes, the new item is highlighted in the list, and a toast says "Added to Today" (or the Plan date). The toast has View.
6. **If the save outcome is unknown.** The card says "Checking whether this was saved…" and retries quietly with the same request. It never says Saved until the server confirms. While a result is unknown, starting another voice entry is blocked.

&#91;embedded content: Voice session states · one write, only after Add\]

Every path before Add ends with nothing written; after Add, the only success is a server-confirmed save.

**Fallback is always one tap away.** Every failure state offers "Type it instead", which opens the manual form pre-filled with whatever was understood.

**Copy principles.** Plain, short and honest: say what happened and what the user can do. Never claim the item was saved before the server says so. Never use "AI" or "assistant" wording, because v1 is a dictation and parsing feature.

**Accessibility.** Every control has a VoiceOver label. Listening does not start until VoiceOver finishes speaking the sheet's opening announcement. The review card is fully operable without speech, and with Dynamic Type at the largest sizes. Haptics mark start, stop and success, and they are also announced.

## Functional requirements

There are 25 requirements: 22 Must Have and 3 Should Have. The "Was" column links each to the v0.2 IDs, so earlier approvals carry over.

| ID    | Requirement                                                                                                                                    | Priority | Was                 |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------- |
| VX-01 | Capture starts only from an explicit tap on a POS mic button. No wake word, no background or passive listening.                                | Must     | VOICE-001, 017      |
| VX-02 | While listening, show a recording indicator, live words, a countdown, Done and Cancel.                                                         | Must     | VOICE-001           |
| VX-03 | Stop listening on Done or at 30 seconds, never because of a pause (founder decision, 2026-12-27). Stopping never saves anything.               | Must     | VOICE-002           |
| VX-04 | Use on-device recognition only. If the device cannot guarantee it, do not listen; explain and offer manual entry. Never fall back to a server. | Must     | new                 |
| VX-05 | Recognize English (en-US) only. If the en-US on-device model is missing, explain that it needs to download in iOS Settings.                    | Must     | VOICE-016           |
| VX-06 | Turn the words into at most one create proposal. Several tasks, or edit, complete or delete requests, produce no proposal and a clear message. | Must     | VOICE-003, 010      |
| VX-07 | The proposal holds only title, date, start time, end time and priority, the fields of the existing create contract.                            | Must     | VOICE-004           |
| VX-08 | Every field on the review card is editable with the same controls and validation as manual entry.                                              | Must     | VOICE-005           |
| VX-09 | Nothing is written until the user taps Add on the current card. Any edit after Add is tapped is impossible because the card locks.             | Must     | VOICE-006, 007      |
| VX-10 | Ambiguous time (AM or PM), an impossible date or an unclear intent is resolved by an inline question, never by a guess.                        | Must     | VOICE-008           |
| VX-11 | A spoken date overrides the screen's date. Unspoken fields come from the screen context only.                                                  | Must     | VOICE-009           |
| VX-12 | Dates before today are rejected in v1, with a manual-entry option.                                                                             | Must     | new (was PD-06)     |
| VX-13 | Save through `POST /api/v1/plan/items` with one Idempotency-Key per confirmed card. Retries reuse the same key and identical body.             | Must     | VOICE-012, 019      |
| VX-14 | Show success only after the 201 response, and show the saved values from the response, not the card.                                           | Must     | VOICE-011           |
| VX-15 | When the outcome is unknown (timeout, connection drop), show "Checking", replay the same request, and block new voice entries until resolved.  | Must     | VOICE-012           |
| VX-16 | Cancel before Add writes nothing. After Add, Cancel is not offered, because cancellation cannot be promised.                                   | Must     | VOICE-013           |
| VX-17 | Sign-out, session expiry or account switch immediately discards any listening session, card or pending result.                                 | Must     | VOICE-014           |
| VX-18 | Audio, recognized words and the card exist in memory only, never in storage, caches, logs, analytics or crash reports.                         | Must     | VOICE-015           |
| VX-19 | An unconfirmed card is discarded after 10 minutes without interaction, when the app is killed, or after 5 minutes in the background.           | Must     | new (was PD-07, 08) |
| VX-20 | Phone calls, Siri, other audio or locking the phone stop listening safely with no write.                                                       | Must     | AC-14               |
| VX-21 | The mic button only shows when the server capability flag is on and the device supports on-device English recognition. Otherwise it is hidden. | Must     | VOICE-018           |
| VX-22 | Dates and times follow the existing rules: IANA timezone, explicit offsets, DST gaps rejected, DST overlaps clarified.                         | Must     | VOICE-020           |
| VX-23 | "Type it instead" opens the manual form pre-filled with the understood values.                                                                 | Should   | VOICE-016           |
| VX-24 | Common words can be biased for recognition ("today", "tomorrow", weekdays, "priority") using on-device contextual strings.                     | Should   | new                 |
| VX-25 | Send an `X-POS-Entry-Source: voice` header on create, so the server can count voice-created items without any content.                         | Should   | new                 |

## Interpretation rules

Words become a proposal through a small, versioned, rule-based parser that runs on the phone. The same words and the same clock always give the same result. Anything outside these rules becomes a question or a manual-entry offer, never a guess.

**Resolution order:** detect unsupported or multiple requests → extract priority → extract time → extract date → what remains, minus the lead-in words, is the title.

| Rule                      | Behavior                                                                                      | Example                         | Result                       |
| ------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------- |
| Lead-in words             | Removed: add, create, put, schedule, plan, remind me to, I need to, to my list / today / plan | "Add buy groceries to today"    | Title: Buy groceries · Today |
| No date spoken            | The screen's date: today on Today and Quick Log, the selected date on Plan                    | "Call mom" on Plan, Nov 21      | Nov 21, no time              |
| Relative dates            | today, tonight, tomorrow, day after tomorrow, in N days                                       | "Dentist in 3 days"             | Today + 3                    |
| Weekday                   | The next occurrence, counting today. "Next Friday" offers the two candidate dates as chips.   | "Gym Friday" said on Wed Nov 18 | Fri Nov 20                   |
| Absolute date             | Month and day, or ordinal day. The next occurrence that is not in the past.                   | "Pay rent on the 1st"           | Dec 1                        |
| Past date                 | Rejected with "Voice can't add items to past days yet" and Type it instead                    | "Yesterday call Sam"            | No proposal                  |
| Time with AM or PM        | Exact start time                                                                              | "Workout tomorrow at 7 am"      | Tomorrow · 7:00 AM           |
| Time without AM or PM     | Clarify with two chips, unless "tonight", "morning", "afternoon" or "evening" settles it      | "Meeting at 3"                  | Chips: 3 AM / 3 PM           |
| Noon                      | 12:00 PM                                                                                      | "Lunch with Ana at noon"        | 12:00 PM                     |
| Midnight                  | Clarify, because it is ambiguous about the date                                               | "Submit at midnight"            | Question                     |
| Range                     | Start and end                                                                                 | "Deep work 9 to 11 am"          | 9:00 to 11:00 AM             |
| Duration with a start     | End = start + duration                                                                        | "Run at 6 pm for 45 minutes"    | 6:00 to 6:45 PM              |
| Duration without a start  | Dropped, with a hint on the card that a start time is needed                                  | "Read for 30 minutes"           | Unscheduled                  |
| Time already passed today | Clarify: keep it or move to tomorrow                                                          | "Gym at 7 am" said at 9 am      | Question                     |
| Priority words            | important, priority, high priority, urgent → priority on; removed from the title              | "Urgent: send invoice"          | Send invoice · Priority      |
| Unsupported action        | delete, remove, cancel, complete, mark done, move, reschedule, change → no proposal           | "Mark gym as done"              | Message + Type it instead    |
| Two requests              | A second date or time phrase, or list words ("two things", "and also", "then") → no proposal  | "Gym at 7 and dentist at 3"     | "One task at a time for now" |
| Empty title               | Ask for the title on the card                                                                 | "Tomorrow at 5 pm"              | Title field focused          |
| Title length              | Trimmed to 1 to 200 characters, matching the backend; first letter capitalized                | —                               | —                            |

**Not split:** "Buy bread and milk" stays one item, because it has one date and no list words.

**Domain words are not routed.** "Workout tomorrow at 7 am" is a plan item, not a Workout session, matching AC-05.

**Timezone:** proposals use the timezone the Today and Plan screens already use. That is the device's IANA timezone, which the app already syncs to the account through `PUT /api/v1/account/timezone`. The card shows the timezone only when it differs from the account's.

**Day change before Add:** dates are fixed when listening ends and shown as real dates ("Thu, Nov 19"), not as "tomorrow". If midnight passes while the card is open, the card says so and needs a fresh Add.

**DST:** a time that does not exist (spring forward) is rejected on the card. A repeated time (fall back) asks which one, by offset.

## Architecture

Voice is a new input adapter in front of the existing create path. Everything speech-related lives on the phone. The only thing that reaches the server is the same create request that manual entry already sends.

&#91;embedded content: Voice v1 architecture · on-device capture, existing create path\]

The shaded box is the privacy boundary: the only arrow that leaves it is the create request, sent after Add.

| Component                 | Where                                                     | What it does                                                                                                                                                                                                                                                                                    | New or existing        |
| ------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `pos-voice` native module | pos-mobile `modules/pos-voice` (Expo Module, Swift)       | Opens the mic and streams it into Apple's SpeechAnalyzer with the DictationTranscriber module for en-US. Returns live and final text. Reports availability. Writes no audio file. Android returns "unavailable" in v1.                                                                          | New                    |
| Voice parser              | `src/features/voice/parser` (TypeScript, no dependencies) | Applies the Interpretation rules. Pure function: (text, context date, timezone, now) → proposal, question or rejection. Carries a grammar version.                                                                                                                                              | New                    |
| Voice session             | `src/features/voice`                                      | In-memory state machine: idle, consent, listening, parsing, review, clarifying, saving, unknown outcome, done, failed. Owns the idempotency key.                                                                                                                                                | New                    |
| Review card               | `src/features/voice`                                      | Reuses the existing schedule fields, pickers and validation from `src/features/today`.                                                                                                                                                                                                          | New UI, existing parts |
| Create path               | `usePlanMutations` → `POST /api/v1/plan/items`            | Same call, key handling and error mapping as manual entry and Quick Log.                                                                                                                                                                                                                        | Existing               |
| Capability flag           | pos-backend Today read model `capabilities.actions`       | Adds `voice_entry.create` when the server allows Voice for this account. Amended Nov 25, 2026: served by a new GET /api/v1/features endpoint ({voice\_entry: {enabled}}), not Today capabilities, because the app validates Today strictly and a new action value would break installed builds. | Small change           |
| Entry-source header       | pos-backend create route                                  | Optional `X-POS-Entry-Source` (manual, quick\_log, voice). Counted in a content-free log event. Not part of the idempotency hash.                                                                                                                                                               | Small change           |

**Why POS owns the native module.** The popular community wrapper (expo-speech-recognition) is built on the older SFSpeechRecognizer. That API can send audio to Apple's servers unless a flag is set and honored. The Mobile Feasibility review also flagged a reported silent-fallback issue. Apple's newer SpeechAnalyzer runs on-device only, with no server path. Owning a small, single-purpose Swift module gives POS a guarantee it can audit and test: if on-device is not available, nothing listens. Using the community package pinned to an exact version stays as the fallback option, only if a physical-device test proves it fails closed.

**Availability check (all must pass for the mic to show):** iOS 26 or later; DictationTranscriber supports en-US; the en-US model is installed (if it is not, explain and point to Settings); microphone and speech permissions are not denied; the server capability is present; the client build flag is on.

**Kill switch, two keys.** The server flag `VOICE_ENTRY_MODE` = off, allowlist or on, plus an account allowlist for staged rollout. Turning it off hides the mic on the next feature-flag refresh, with no app release. The client build flag `EXPO_PUBLIC_VOICE_ENABLED` defaults to false, so a build without it can never show Voice, whatever the server says. Both must be on. This meets the Legal requirement that Voice "cannot be silently enabled through configuration".

**What does not change:** no new table, no migration, no new create endpoint, no new background job, no third-party service, no new paid infrastructure. The app's minimum iOS version stays as it is; Voice checks iOS 26 at runtime.

**Native build impact:** a new native module means a new development client build and EAS build. Expo Go cannot run Voice. Info.plist gains `NSMicrophoneUsageDescription` and `NSSpeechRecognitionUsageDescription`, through the module's config plugin.

## Privacy, security and legal

The privacy rule is simple: speech stays on the phone and lives only in memory. The only data POS keeps is the plan item the user chose to add, under the normal item retention. This adopts every Legal & Privacy restriction from the Nov 17 report as a requirement.

**Data inventory for Voice**

| Data                               | Where it exists                                | How long                                      | Leaves the device                          |
| ---------------------------------- | ---------------------------------------------- | --------------------------------------------- | ------------------------------------------ |
| Microphone audio                   | Memory buffer inside the native module         | Until listening ends                          | Never                                      |
| Recognized words                   | Memory, in the voice session                   | Until the card is added, cancelled or expires | Never                                      |
| Proposal (card values)             | Memory                                         | Same as above                                 | Only as the create request, after Add      |
| Saved plan item                    | POS backend                                    | Normal plan-item retention                    | Yes, it is the item                        |
| Idempotency key and confirmed body | Memory                                         | Until a definite outcome or sign-out          | Only as the create request and its retries |
| Entry-source counter               | Backend log event: source, outcome, no content | Normal operational log retention              | Yes, content-free                          |

**Rules**

- No audio file is ever written. No words or card values go into AsyncStorage, SecureStore, SQLite, the React Query persisted cache, navigation state restoration, logs, analytics or crash reports.
- Error messages and diagnostics carry only codes (for example `voice.unavailable.model_missing`), never content.
- No voiceprints, speaker identification or voice authentication.
- No training, human review or support access to speech, because POS never has it.
- Sign-out, session expiry and account switch purge the voice session at once (VX-17).

**Disclosure and consent.** A first-use POS screen comes before the iOS prompts (see User experience). Proposed purpose strings: microphone, "POS uses the microphone only while you're adding a task by voice." Speech recognition, "Your speech is turned into text on this iPhone to create the task you ask for. It isn't sent to POS or anyone else."

**Policy and store updates needed before real users get Voice:**

1. Privacy Policy: a short Voice section stating on-device processing, no audio or transcript retention, and that only the confirmed item is stored.
2. App Store privacy label: Apple treats data processed only on the device as not collected. The label does not change for Voice, but this must be confirmed during release review.
3. Subprocessor register: no new entry, because there is no provider.

**Effect on the Legal blockers.** With on-device-only processing, BLK-05 (processor review) and the provider questions in BLK-06 no longer apply. The general POS blockers remain: Terms, Privacy Policy, entity, domain and counsel review. Those block every production launch, not only Voice. Legal & Privacy must re-assess and record the new status; this PRD does not clear itself.

**Security.** Voice adds no new endpoint and no new stored data. The create path keeps its Bearer auth, account isolation and validation. The entry-source header is allow-listed: an unknown value is ignored, not stored.

## Reliability, performance and observability

The hard rule is exactly-once creation: one Add produces at most one item, whatever the network does.

**Exactly-once write**

1. The idempotency key is created when Add is tapped, not when listening starts. It is a random UUID v4, which fits the backend's 1 to 128 safe-character rule.
2. The confirmed body is frozen with the key. Retries always send the same key and the same bytes.
3. On timeout or a dropped connection: up to 3 automatic replays with backoff (1 s, 3 s, 9 s), each with an 8-second timeout. Then the card shows "Couldn't confirm. Check Today before adding it again", with View Today and Try again (same key).
4. A `409 plan_item_idempotency_conflict` means a bug: show a generic error and record a content-free error code. Never retry with a new key.
5. If the app is killed while a result is unknown, the key is lost by design, because nothing is persisted. On next open the item either exists in Today or it does not. This is accepted for v1 and listed as a risk.

**Error mapping** (reuses the existing planning error mapping)

| Response                   | Voice behavior                                                                    |
| -------------------------- | --------------------------------------------------------------------------------- |
| 201                        | Success toast with the saved values                                               |
| 401                        | Discard the card, follow the normal session-expired flow                          |
| 403                        | Discard, show the existing account-not-eligible message                           |
| 422                        | Back to the card with the field errors                                            |
| 409                        | Generic error, no retry with a new key                                            |
| 503, 500, timeout, offline | Unknown-outcome flow above; offline before Add disables Add with "You're offline" |

**Performance budgets** (measured on an iPhone 12 or newer)

| Step                             | Budget                                          |
| -------------------------------- | ----------------------------------------------- |
| Tap mic to listening             | 500 ms or less, p95                             |
| Speech end to review card        | 2 s or less, p95                                |
| Parser run                       | 20 ms or less, p95                              |
| Add to success (healthy network) | follows the existing create path, no added work |

The native module releases the mic and recognizer as soon as listening ends. It holds no audio session while the card is open, so music or calls resume.

**Observability** (content-free only)

- Server side: one structured log event per create with `entry_source`, HTTP status and latency bucket. This shows voice share and voice error rate per day, with no new analytics vendor.
- Client side: no analytics SDK is added. LP-011 says no analytics provider is approved. Outcome codes appear only in development builds, on screen and in the console.
- Crash reports: none in v1, matching the current app. When a crash reporter is approved later, the voice module must scrub to codes only.

## Acceptance criteria and test plan

Voice is accepted when all 22 criteria pass on a physical iPhone, and the automated suites pass in CI. AC-01 to AC-18 carry over from v0.2, adjusted for this design. AC-19 to AC-22 are new.

| ID    | Given / when                                               | Then                                                                                                        | Verified by                |
| ----- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------- |
| AC-01 | First tap on the mic                                       | POS disclosure, then the iOS prompts; listening only after both are granted                                 | Device                     |
| AC-02 | Permission denied or revoked in Settings                   | No listening; the message links to Settings; manual Add works                                               | Device                     |
| AC-03 | User keeps talking                                         | Listening stops at 30 s; a card or a message, never a saved item                                            | Device, unit               |
| AC-04 | "Add buy groceries to today" on Today                      | One card: Buy groceries, today, no time                                                                     | Parser, device             |
| AC-05 | "Workout tomorrow at 7 am" on Plan                         | A plan item card for tomorrow 7:00 AM, not a Workout session                                                | Parser                     |
| AC-06 | "Meeting at 3"                                             | AM / PM chips; Add disabled until chosen                                                                    | Parser, component          |
| AC-07 | User edits the card to an end time before the start        | The same validation error as manual entry                                                                   | Component                  |
| AC-08 | Cancel on the card                                         | Nothing created                                                                                             | Component, device          |
| AC-09 | Add tapped five times fast                                 | Exactly one item                                                                                            | Component, backend, device |
| AC-10 | "Delete gym", "Mark gym done", "Gym at 7 and dentist at 3" | No proposal, clear message, no request sent                                                                 | Parser, component          |
| AC-11 | Successful save                                            | The toast and list show the server's saved values and date                                                  | Component                  |
| AC-12 | Network cut right after Add, then restored                 | "Checking" state; replay with the same key; one item                                                        | Component, device          |
| AC-13 | Sign out or switch account with a card open                | The card is gone; the new account never sees it                                                             | Component, device          |
| AC-14 | Phone call, Siri or lock screen during listening           | Listening stops; no write; the app recovers cleanly                                                         | Device                     |
| AC-15 | Offline before Add, or recognizer error                    | Add disabled or failure message; Type it instead works; no false success                                    | Component, device          |
| AC-16 | Full voice flow with logging on                            | No audio, words or card values in device logs, server logs or network traffic other than the create request | Privacy audit              |
| AC-17 | VoiceOver on; largest Dynamic Type                         | Every step usable; announcements in order; nothing cut off                                                  | Device                     |
| AC-18 | Card open across midnight; DST gap and overlap times       | The midnight notice appears; DST gap rejected; overlap clarified                                            | Parser, component          |
| AC-19 | Airplane mode on                                           | Listening and the card work fully; only Add needs the network                                               | Device                     |
| AC-20 | Device without on-device en-US support (simulated)         | No mic button shown                                                                                         | Unit, device               |
| AC-21 | Server flag off                                            | The mic disappears after the next Today refresh, with no app update                                         | Backend, device            |
| AC-22 | Card left idle 10 min, or app in background 5 min          | The card is discarded; nothing is saved                                                                     | Component, device          |

**Test layers**

1. **Parser golden set:** at least 400 utterances, including accents written as text, filler words ("um", "uh"), numbers as words, and adversarial cases. It runs in CI and is versioned with the grammar. The release gate is 95% exact match or better.
2. **Unit and component tests (Jest, React Native Testing Library):** state machine transitions, the key lifecycle, error mapping, purge on sign-out.
3. **Backend tests (pytest):** the capability flag per mode, header handling, no change to idempotency behavior.
4. **Native module tests (XCTest):** availability reporting, fail-closed behavior, no file written.
5. **Founder device gates:** one gate at a time with YES/NO checks, in the existing Testing format, on a physical iPhone running the current iOS.
6. **Privacy audit:** proxy capture of all traffic during listening (it must show none), a search of logs for the spoken test phrases, and a check of the app sandbox for new files.

## Rollout and milestones

There are six milestones, each with its own spec, validation report, manual checks and separate Git and PR step, as in the current workflow. The riskiest one, the native on-device proof, goes first: if it fails, the plan changes before any UI is built.

1. **VOICE-M1 — On-device proof (mobile, native).** Build the `pos-voice` module and a hidden debug screen. Exit: on a physical iPhone, it transcribes with airplane mode on, reports "unavailable" when the en-US model is missing, writes no file, and stops on a phone call.
2. **VOICE-M2 — Parser and golden set (mobile, TypeScript).** Can run alongside M1. Exit: at least 400 cases, 95% or better exact match, in CI.
3. **VOICE-M3 — Backend capability and entry source.** Add `voice_entry.create` with `VOICE_ENTRY_MODE` and the allowlist, plus the optional header. Exit: pytest green, OpenAPI updated, mobile contract regenerated.
4. **VOICE-M4 — Voice experience (mobile).** The sheet, card, clarifications, entry points, error flows and purge rules, behind both flags. Exit: AC-03 to AC-15, AC-18 and AC-20 to AC-22 pass in component tests.
5. **VOICE-M5 — Device acceptance and privacy audit (QA).** Founder device gates and the audit. Exit: all 22 AC pass on a physical iPhone; zero duplicates; zero content in logs or traffic.
6. **VOICE-M6 — Release clearance.** Privacy Policy Voice section; purpose strings approved; Legal & Privacy re-assessment recorded; founder go decision.

**Staged enablement after M6.** The server flag controls each stage, so no app release is needed between them.

1. Founder account only, on staging.
2. Internal TestFlight testers, on the allowlist.
3. All iOS 26+ users at production launch, if the health metrics hold for two weeks of internal use.

**Rollback:** set `VOICE_ENTRY_MODE=off`. The mic disappears on the next Today refresh. Items already created are ordinary plan items and need no clean-up.

**Dependency outside Voice:** stage 3 also needs the general POS launch gates. These are approved Terms and Privacy, the entity and domain, a live staging environment and physical-device acceptance of the rest of the app. Voice does not move those; it is built in parallel with them.

## Decisions, risks and sources

All fifteen decisions were approved by the founder on Nov 19, 2026. Each closes an open question from the ChatGPT-era logs. Together they approve this PRD and authorize VOICE-M1 to VOICE-M4.

| ID  | Decision                                                                                                             | Closes                 | Decision |
| --- | -------------------------------------------------------------------------------------------------------------------- | ---------------------- | -------- |
| D1  | On-device recognition only. If it isn't available, no Voice and no cloud fallback.                                   | OPEN-06, Mobile FE-D44 | Approved |
| D2  | Voice launches on iOS 26+. Android follows after on-device proof on real devices.                                    | OPEN-11 for Voice      | Approved |
| D3  | POS owns a small native module on Apple SpeechAnalyzer, instead of a community wrapper.                              | Mobile FE-D49          | Approved |
| D4  | A local rule-based parser; no language model or AI provider in v1.                                                   | ADR-VOICE-001          | Approved |
| D5  | Entry points: Today, Plan and Quick Log. No global header mic in v1.                                                 | PD-03, OQ-03           | Approved |
| D6  | No spoken date → the screen's date, shown on the card and editable.                                                  | PD-02, OQ-04           | Approved |
| D7  | Timezone = the device timezone Today already uses and syncs to the account.                                          | PD-01, OQ-02           | Approved |
| D8  | No spoken time → unscheduled. A start time alone is fine; an end needs a start.                                      | PD-04, OQ-06           | Approved |
| D9  | No notes or details in v1.                                                                                           | PD-05, OQ-05           | Approved |
| D10 | No items on past days by voice in v1.                                                                                | PD-06                  | Approved |
| D11 | Memory only. The card expires after 10 min idle or 5 min in the background. Nothing survives an app restart.         | PD-07, PD-08           | Approved |
| D12 | Unknown outcome: 3 replays with the same key, then "check Today". New voice entries blocked meanwhile.               | OQ-08, PD-09           | Approved |
| D13 | Two-key kill switch (server flag plus build flag) and staged rollout.                                                | REL-01, REL-02         | Approved |
| D14 | Count voice use server-side from a content-free header. No client analytics SDK.                                     | Metrics                | Approved |
| D15 | Adopt all Legal & Privacy restrictions (no audio, no transcripts, no voiceprints, disclosure first) as requirements. | PRIV-01 to 05          | Approved |

**Risks**

| Risk                                                      | Impact                                  | Mitigation                                                        |
| --------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------- |
| The en-US on-device model isn't installed on some iPhones | The mic is hidden for those users       | Explain and link to Settings; measure in testing                  |
| Recognition errors on names or in noise                   | Wrong title                             | The review card shows the heard words and every field is editable |
| App killed while a save is unknown                        | A user might add the item twice by hand | Rare; the card tells the user to check Today; accepted for v1     |
| Natural phrasings the parser misses                       | More clarifications or abandons         | Grow the golden set from tester notes; the grammar is versioned   |
| iOS updates change SpeechAnalyzer behavior                | Voice breaks after an iOS release       | XCTest plus a device gate on each new iOS major                   |
| Expo SDK upgrades break the native module                 | Build failures                          | A small module with an upgrade checklist                          |
| Scope creep into other modules                            | Delay                                   | The v1 grammar is frozen; new domains need a new PRD              |

**Out of this PRD's authority:** production launch, Terms and Privacy content, the legal entity, and Android release. These stay with their own workstreams.

**Sources** (as of Nov 18, 2026)

- [Fora Soft: iOS speech recognition in 2026](https://forasoft.com/blog/article/speech-recognition-with-neural-networks-on-ios-1621): SpeechAnalyzer is on-device only with no server fallback; SFSpeechRecognizer may route to Apple servers without `requiresOnDeviceRecognition`; iOS 27 shipped Sep 14, 2026 on iPhone 11 and later.
- [Android on-device speech recognition, SpeechRecognizer to Android 16 ASR](https://xckevin.github.io/en/blog/android-on-device-speech-recognition/): on Android 15 and earlier the on-device recognizer often fails offline; Android 16 ships a built-in engine.
- pos-backend `app/api/planning_schemas.py` and `app/domain/planning.py` at 0e284d3: the create contract and validation rules.
- pos-mobile `src/features/today/QuickActionsScreen.tsx` at f0a6860: Quick Log opens the same create form.
