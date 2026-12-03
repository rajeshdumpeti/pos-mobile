# Privacy policy: Voice section (draft for the founder)

Status: DRAFT for the founder to publish wherever the privacy policy lives. This repo does not
host the policy text. Not legal advice; the founder decides the final wording.

## Where the policy lives (VOICE-M6 finding)

- `LegalBoundary.tsx` (sign-up screen) opens `privacyUrl`. That value comes from the backend:
  `GET /api/v1/auth/registration-policy` returns `privacy_url` and `privacy_version`, and
  `CreateAccountScreen.tsx` passes it in. Mobile has no privacy URL of its own and no env var
  for it.
- The backend takes it from the environment variables `CURRENT_PRIVACY_URL` and
  `CURRENT_PRIVACY_VERSION` (`pos-backend/app/config.py`, listed in `.env.example`). It is
  returned only when `AUTH_LEGAL_CONSENT_MODE` requires consent.
- On the local test backend the policy is in `deferred_nonproduction` mode, so the response has
  `privacy_url: null`. The real URL is whatever staging or production sets in
  `CURRENT_PRIVACY_URL`; it is not stored in either repo.
- The policy text itself is maintained at that external address (outside both repos). The
  founder publishes this section there. After publishing, raise `CURRENT_PRIVACY_VERSION` so
  people are asked to accept the new version. The URL was not changed by this milestone.

## Text to publish

> **Voice entry (iPhone).** When you add a task by voice, your iPhone turns your speech into text
> on the device using Apple's on-device speech recognition. POS does not record, store or send
> your audio. The text stays on your phone while you review it and is discarded if you cancel,
> leave it, or sign out. Only when you tap Add is the task (its title, date and time) sent to POS
> and saved to your plan, like a task you type. POS logs only that a task was added by voice,
> never what you said. iOS shows Apple's own notice when you allow speech access; Apple's
> handling of speech is covered by Apple's privacy policy. You can turn off microphone or speech
> access for POS in iOS Settings at any time.

## App Store privacy label: checklist for the founder (not a decision)

Expected result: Voice adds nothing new to the label. Please confirm each line in App Store
Connect before release.

- [ ] Audio Data: not collected. Audio is never recorded to a file, stored or sent
      (device check M6-5 found no audio files). Leave "Audio Data" unticked.
- [ ] Speech text: stays in memory on the phone until Add. Only the task the person confirms is
      sent, and that is the same data as a typed task.
- [ ] User Content ("Other User Content"): already declared for manually entered tasks. Confirm
      it is declared, and that its purpose (App Functionality) and linked-to-user answer cover
      voice-entered tasks too.
- [ ] Usage Data / Product Interaction: POS logs a content-free marker that a task came from
      voice (`entry_source`), with status and a latency bucket, on the server. Decide whether
      this counts as Product Interaction under Apple's definitions and whether your existing
      answers already cover it.
- [ ] Diagnostics, identifiers, location, contacts: no change. Voice adds none.
- [ ] Tracking: no change (no analytics or tracking SDKs).
- [ ] Info.plist purpose strings match the policy text above:
      `NSSpeechRecognitionUsageDescription` and `NSMicrophoneUsageDescription` in `app.json`.
- [ ] Apple's own speech notice shown by iOS (see VOICE-QA-02) is fixed OS wording; the
      in-app explainer says so ("The next screen shows Apple's standard notice").
