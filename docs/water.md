# Water

Eight glasses a day, on one small card below the tasks on Today. Tap a glass and the water drop
flies over and pours. Tap a full glass to empty it. After the eighth the card becomes one line.

## Switches

Both must be on. With either one off the app looks and behaves as it did before Water.

| Where  | Setting                          | Default |
| ------ | -------------------------------- | ------- |
| App    | `EXPO_PUBLIC_WATER_ENABLED=true` | off     |
| Server | `WATER_ENABLED=true`             | off     |

- The user can hide the card, and bring it back, in Profile (`Water on Today`).
- Reminders also need `EXPO_PUBLIC_REMINDERS_ENABLED=true` (see `docs/reminders.md`).

## Structure: `src/features/water/`

- `components/`
  - `WaterCard.tsx`: the card, its words, the finished line and the one-time reminder question.
  - `WaterScene.tsx`: two rows of four. Each glass is its own button.
  - `WaterGlass.tsx`, `DropCharacter.tsx`: the drawing, with react-native-svg and Reanimated only.
  - `HistorySheet.tsx`: the last 7 days as 7 glasses.
  - `WaterSwitches.tsx`: the Profile section and the reminders switch.
  - `WaterLogTile.tsx`: one tap, one glass, in Quick Log.
- `data/`
  - `useWater.ts`: the server's answer, and `useWaterDay` for taps.
  - `preferences.ts`: two choices per account, on this phone only.
- `logic/`: the words, the pace, the reminders and the pouring sequence.
- `art.ts`: colours of the drawing. Text, cards and buttons use the design tokens.
- `WaterRuntime.tsx`: mounted once; keeps Water fresh and reminders matching.

## How a tap is saved

A tap counts and is saved at once; the pour is only a show, so closing POS in the middle loses
nothing. Quick taps join into one save, which replaces the whole day. If a save fails, the glasses
go back to what the server last confirmed and the card says so. Nothing is sent again by itself.

## Reminders

Type `water.nudge`, at 11 AM, 2 PM and 5 PM, today and tomorrow only. One is planned only when the
glasses so far would be behind at that time, and every glass plans them again. None after 5 PM,
none after 8 glasses. POS asks once, after the first glass; it never turns them on by itself.

The type is user-timed: the person turns it on, and the times are fixed. The reminder engine refuses
POS-timed types, so `logic.test.ts` sends the reminders through the real engine, and checks that they
stay inside its rule for quiet hours and at most three a day.

## Motion

The drop floats only while Today is open. With Reduce Motion nothing flies or pours: the glass is
simply full, and the words still change.

## Privacy

The server stores the date and which glasses are full. Nothing about them is logged, and reminders
carry no count. The privacy policy must mention water before other people use it.

## Removing Water

Turning a switch off is enough to hide it. To remove the code, revert the `feat/water` merge.
Outside its own folder, Water touches only: one line in Today, the signed-in layout and Profile, the
Quick Log tile, the API client's allowed paths, the contract and generated types, the env switch,
and one reminder type and tap target.
