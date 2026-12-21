# Daybreak app icon and splash (RD-M1)

Prepared in RD-M1 from `docs/design/pro/png/pro-00-direction-icon--board.jpg` and `pro-01-launch--*`.
**Wired into `app.json` in RD-M2**, together with the launch animation. A native rebuild is needed to see
them (Expo Go cannot show an app icon).

| File                                            | Use                             | Notes                                                        |
| ----------------------------------------------- | ------------------------------- | ------------------------------------------------------------ |
| `icon-default.png`                              | iOS app icon                    | 1024 px, opaque. Dawn ink sky, arc, orange sun, horizon glow |
| `icon-dark.png`                                 | iOS dark icon                   | 1024 px, opaque near-black ground                            |
| `icon-tinted.png`                               | iOS 18 tinted icon              | 1024 px, greyscale only (iOS applies the tint)               |
| `adaptive-foreground.png`                       | Android adaptive foreground     | Transparent; arc and sun inside the 66% safe zone            |
| `adaptive-monochrome.png`                       | Android themed icon             | Transparent, one colour                                      |
| `splash-mark-light.png`, `splash-mark-dark.png` | Native splash mark (0 ms frame) | Transparent; sits on the theme ground                        |

Ground colors for the native splash: light `#F4F6F8`, dark `#12161D`. Android adaptive background: `#1D2430`.

## Wiring (done in RD-M2)

- `expo.icon` and `expo.ios.icon`: `icon-default.png` with `dark` and `tinted` variants.
- `expo.android.adaptiveIcon`: `adaptive-foreground.png`, `adaptive-monochrome.png`, background `#1D2430`.
- `expo-splash-screen` plugin: `splash-mark-light.png` on `#F4F6F8`, `dark` block `splash-mark-dark.png` on `#12161D`.
- `scripts/brand-validate.mjs` and `src/test/native-brand-assets.test.ts` check the references. The old
  `assets/brand` PNGs are deleted; its `source/` folder and generator go in the RD-M5 clean-up.

## Regenerating

`source/*.svg` is the artwork. `scripts/daybreak-assets.sh` renders the PNGs with a local headless Chrome
(no npm dependency). `src/test/daybreak-assets.test.ts` checks size, opacity, greyscale and safe zone.
