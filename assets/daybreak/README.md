# Daybreak app icon and splash (RD-M1)

Prepared in RD-M1 from `docs/design/pro/png/pro-00-direction-icon--board.jpg` and `pro-01-launch--*`.
**Not wired into `app.json`.** RD-M2 wires them with the launch animation, and that needs a new native
build (Expo Go cannot show an app icon).

| File                                            | Use                             | Notes                                                        |
| ----------------------------------------------- | ------------------------------- | ------------------------------------------------------------ |
| `icon-default.png`                              | iOS app icon                    | 1024 px, opaque. Dawn ink sky, arc, orange sun, horizon glow |
| `icon-dark.png`                                 | iOS dark icon                   | 1024 px, opaque near-black ground                            |
| `icon-tinted.png`                               | iOS 18 tinted icon              | 1024 px, greyscale only (iOS applies the tint)               |
| `adaptive-foreground.png`                       | Android adaptive foreground     | Transparent; arc and sun inside the 66% safe zone            |
| `adaptive-monochrome.png`                       | Android themed icon             | Transparent, one colour                                      |
| `splash-mark-light.png`, `splash-mark-dark.png` | Native splash mark (0 ms frame) | Transparent; sits on the theme ground                        |

Ground colors for the native splash: light `#F4F6F8`, dark `#12161D`. Android adaptive background: `#1D2430`.

## Wiring in RD-M2 (do not do it in RD-M1)

- `expo.icon`: an object with `light`, `dark` and `tinted` paths (Expo SDK 57 icon variants), pointing at the three
  `icon-*.png` files.
- `expo.android.adaptiveIcon`: `foregroundImage` = `adaptive-foreground.png`, `monochromeImage` =
  `adaptive-monochrome.png`, `backgroundColor` = `#1D2430`.
- `expo-splash-screen` plugin: `image` = `splash-mark-light.png`, `backgroundColor` = `#F4F6F8`, and a `dark` block
  with `splash-mark-dark.png` and `#12161D`.
- Update `scripts/brand-validate.mjs` and `src/test/native-brand-assets.test.ts`, which currently pin the
  `assets/brand/*` files. Delete the old `assets/brand` set when nothing refers to it (RD-M5 clean-up).

## Regenerating

`source/*.svg` is the artwork. `scripts/daybreak-assets.sh` renders the PNGs with a local headless Chrome
(no npm dependency). `src/test/daybreak-assets.test.ts` checks size, opacity, greyscale and safe zone.
