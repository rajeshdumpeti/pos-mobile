# POS native brand assets

The app icon, Android adaptive icon and native splash are the **Daybreak** set in `assets/daybreak/`
(Daylight Pro, wired in RD-M2). See `assets/daybreak/README.md` for the files, colours and how they
are rendered from `assets/daybreak/source/*.svg` by `scripts/daybreak-assets.sh`.

## What `app.json` points at

- `expo.icon` and `expo.ios.icon`: `icon-default.png`, with `dark` and `tinted` variants.
- `expo.android.adaptiveIcon`: `adaptive-foreground.png`, `adaptive-monochrome.png`, background `#1D2430`.
- `expo-splash-screen` plugin: `splash-mark-light.png` on `#F4F6F8`, and a `dark` block with
  `splash-mark-dark.png` on `#12161D`.

`npm run brand:validate` and `src/test/native-brand-assets.test.ts` check these references, and that
the retired violet-glass PNGs are gone and unreferenced.

## Retired set

The earlier violet-glass icon set and its generator were deleted: the PNGs in RD-M2, and
`assets/brand/source/`, `scripts/generate-brand-assets.mjs` and the `brand:generate` script in RD-M5.
`brand:validate` fails if `assets/brand` comes back.

## Native build

Changing an icon, adaptive layer or splash image changes native resources and needs a new native
development or release build. Expo Go cannot show the installed POS icon. Android and
physical-iPhone builds remain founder-controlled later work; no EAS build is run here.
