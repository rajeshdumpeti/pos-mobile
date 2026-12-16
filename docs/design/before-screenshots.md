# "Before" screenshots (RD-M0)

Status: **method proposed, nothing captured yet.** The proposed tool (Maestro) is not installed on this Mac, and RD-M0 says to stop and ask before installing it. No screenshots or zip exist. See "Decisions needed".

## Goal

Every screen and state in `screen-map.md`, in light, dark and the largest Dynamic Type size, taken the same way every time, so each redesign milestone can show before and after side by side.

Names: `<screen>--<state>--<light|dark|xl>.png` (for example `today--default--dark.png`). Folder: `qa-output/redesign/<label>/` (git-ignored), then zipped to `qa-output/redesign/<label>.zip`.

## The method

1. **Simulator.** One iPhone simulator, booted, with the dev client built for it. Two are booted now (iPhone 16 Pro on iOS 18.6, iPhone 18 Pro on iOS 27.0). Pick one and use it for every set. iOS 27 is the one most likely to run on-device speech for Voice; unverified.
2. **Backend.** The local backend and a **dedicated QA account** (never the founder's test account, which holds real device-test data). The API has no delete, so a separate account keeps the data clean.
3. **Seed.** `scripts/screenshots/seed.mjs` signs in as the QA account, finishes onboarding if needed, sets the time zone to America/New_York, and creates the same seven plan items (five today, two tomorrow, one already done) with fixed times and per-day idempotency keys, so running it twice changes nothing. It refuses non-local hosts and never prints credentials.
4. **Look.** `xcrun simctl ui <device> appearance light|dark` and `content_size large|accessibility-extra-extra-extra-large`; `xcrun simctl status_bar … override` fixes the clock at 9:41 so shots compare cleanly. (All of these ship with Xcode.)
5. **Drive.** Maestro flows in `.maestro/` (sign in, then tap by the same accessibility labels the journey tests use) take each screenshot with `takeScreenshot`. `scripts/screenshots/capture.sh` loops the three looks, runs every flow, names the files, and zips the folder.
6. **What flows cannot reach.** `scripts/screenshots/manifest.json` lists all 72 planned shots and how each is taken: 22 by Maestro, 37 by hand, 13 that need a hook or a different device (see below). Hand shots use `xcrun simctl io booted screenshot <name>.png` and the same names.

### Honest limits

- **Voice listening, review and failure states** need real speech. Maestro cannot speak to the on-device recognizer. They are "manual" in the manifest. Only the explainer is automatic.
- **True offline** (the "Offline · showing…" banner, voice Add blocked, offline form draft) needs NetInfo to report offline. A simulator shares the Mac's network, so stopping the backend only produces the "Refresh failed" variants. The real offline states are marked "needs-hook" and are best taken on a physical iPhone in airplane mode.
- **Loading and skeleton states** last milliseconds. They need a slowed backend or a debug hook to hold them. Also "needs-hook".
- **Unreachable screens** (the three auth state screens, Notification permission, not-found, the app error screen) can only be opened by URL or a forced error. Listed as "needs-hook".
- **Notifications with items** only appear after the backend worker creates them.
- The Maestro flows and the capture script were **written without Maestro installed and have not been run**. Expect a round of fixes on first run (for example label matching when the keyboard is up).

## Decisions needed

1. **Install Maestro?** It needs Java 17+ and the Maestro CLI (`curl -Ls "https://get.maestro.mobile.dev" | bash`; check maestro.mobile.dev for the current command). It is a developer tool outside the repo; no dependency in `package.json` changes. If no: the fallback is to take all 216 shots by hand with `xcrun simctl io` (about three passes of 72), slower and less repeatable.
2. **A QA account.** Create one in the app on the local backend (for example `rd-before@example.com`), read the code with `python -m app.infrastructure.authentication.local_email inspect-latest` (needs `AUTH_LOCAL_EMAIL_INSPECTION_ENABLED=true` in the backend `.env`), and give me the address through `POS_QA_EMAIL` and `POS_QA_PASSWORD` environment variables only. I will not create accounts or write to your device-test database on my own.
3. **Which simulator,** and whether I may build the dev client for it (`npx expo run:ios` on the simulator; local, no EAS).
4. **Voice server flag.** The backend `.env` has `VOICE_ENTRY_MODE=off` by default; the mic and voice explainer only appear with `on` (or an allowlist containing the QA account) and `EXPO_PUBLIC_VOICE_ENABLED=true` in the app build.

## Run (after the decisions)

```bash
# backend running locally, simulator booted, dev client installed, Metro running
export POS_QA_EMAIL=...  POS_QA_PASSWORD=...
scripts/screenshots/capture.sh before "iPhone 16 Pro"
# -> qa-output/redesign/before.zip
```

Do the hand shots from `manifest.json` afterwards, with the same three looks, into the same folder, then zip again.

## After the redesign

Run the same script with the label `after-RD-M2` (and so on). Because the seed, the simulator, the status bar and the file names are fixed, the two folders line up one to one for side-by-side review.
