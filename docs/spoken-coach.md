# The coach speaks

After something big the coach says it out loud, for example "Well done, Sam. 5.3 miles. 41 minutes.
2 minutes faster than yesterday." Code: `src/features/spoken-coach/`, the sentences live in their
features, the voice in `modules/pos-voice/ios/PosSpeakerModule.swift`.

## When

- **Workout:** when the page "… is done" opens, within two minutes after the workout. How many
  exercises and how long; a walk, run or ride alone says its distance. Then what was better than the
  time before (`workout/logic/spoken.ts`). Time is kept in whole minutes, so there are no seconds.
- **Focus:** two seconds after the time is up, while POS is open. Minutes, today's total, and how much
  more than yesterday (`focus/logic/spoken.ts`). Quiet when sound is off in Focus.
- **Food:** when food that was just added reaches today's protein goal, once a day
  (`food/logic/reached.ts`).

Nothing else speaks: no task, no glass of water, no set.

## Rules

- **Off until the person says yes.** Asked once on the page after a workout; later it is a switch in
  Profile, App settings. It needs `EXPO_PUBLIC_PROFILE_ENABLED`, because the switch lives there.
- **Never out loud:** calories, grams, body weight, how heavy a weight was, or what a focus was about.
- **Only what is true.** "Faster" needs the same distance. Without an earlier time nothing is
  compared, and something worse is never mentioned.
- It is never the only way to know something: the same comparison stands on the page. With VoiceOver on, it is quiet.

## The voice

`AVSpeechSynthesizer`, the iPhone's own voice: free, on the phone, without internet. English (US), the
best one installed. The audio session is `.ambient` with `.duckOthers`: the silent switch keeps it
quiet, and music gets lower for a moment. While the microphone listens it never speaks, and opening
the microphone stops it. It stops when POS goes to the background; **a locked phone only gets the
Focus message**. No dependency was added. Android and a dev client from before this part have no
voice: the question and the switch are hidden.

A new iPhone build is needed. After changing Swift files, `npx expo prebuild -p ios` refreshes the
generated project first.

## On the phone

`@pos/spoken-coach/v1/<account>`: `on` or `off`. The sentences are never stored, logged or sent.
