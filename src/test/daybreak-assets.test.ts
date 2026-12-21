import fs from 'node:fs';
import path from 'node:path';

import { PNG } from 'pngjs';

const dir = path.resolve(__dirname, '../../assets/daybreak');
const read = (name: string) => PNG.sync.read(fs.readFileSync(path.join(dir, name)));
const alphaAt = (png: PNG, x: number, y: number) => png.data[(y * png.width + x) * 4 + 3]!;

const opaqueIcons = ['icon-default.png', 'icon-dark.png', 'icon-tinted.png'];
const transparent = [
  'adaptive-foreground.png',
  'adaptive-monochrome.png',
  'splash-mark-light.png',
  'splash-mark-dark.png',
];
const all = [...opaqueIcons, ...transparent];

describe('Daybreak icon and splash assets (RD-M1 prepared, RD-M2 wired)', () => {
  test.each(all)('%s is a 1024 x 1024 PNG with a source SVG', (name) => {
    const png = read(name);
    expect([png.width, png.height]).toEqual([1024, 1024]);
    expect(fs.existsSync(path.join(dir, 'source', name.replace('.png', '.svg')))).toBe(true);
  });

  test.each(opaqueIcons)('%s is fully opaque, as iOS requires', (name) => {
    const png = read(name);
    for (let i = 3; i < png.data.length; i += 4) {
      if (png.data[i] !== 255) throw new Error(`${name} has a transparent pixel at ${(i - 3) / 4}`);
    }
  });

  test('the tinted icon is greyscale, so iOS can tint it', () => {
    const png = read('icon-tinted.png');
    for (let i = 0; i < png.data.length; i += 4) {
      if (png.data[i] !== png.data[i + 1] || png.data[i + 1] !== png.data[i + 2]) {
        throw new Error(`colored pixel at ${i / 4}`);
      }
    }
  });

  test('the default icon is a dawn ink sky: dark at the top, warmer at the horizon', () => {
    const png = read('icon-default.png');
    const px = (x: number, y: number) => [0, 1, 2].map((c) => png.data[(y * 1024 + x) * 4 + c]!);
    const top = px(900, 20);
    const bottom = px(512, 1000);
    expect(Math.max(...top)).toBeLessThan(90);
    expect(bottom[0]!).toBeGreaterThan(top[0]!); // more red at the horizon
  });

  test.each(transparent)('%s has a transparent ground', (name) => {
    const png = read(name);
    expect(alphaAt(png, 2, 2)).toBe(0);
    expect(alphaAt(png, 1021, 1021)).toBe(0);
  });

  test('the Android foreground keeps its artwork inside the 66% safe zone', () => {
    const png = read('adaptive-foreground.png');
    const radius = (1024 * 0.66) / 2;
    let seen = 0;
    for (let y = 0; y < 1024; y += 1) {
      for (let x = 0; x < 1024; x += 1) {
        if (alphaAt(png, x, y) < 64) continue;
        seen += 1;
        if (Math.hypot(x - 512, y - 512) > radius)
          throw new Error(`pixel outside the safe zone at ${x},${y}`);
      }
    }
    expect(seen).toBeGreaterThan(10_000);
  });

  test('the Android monochrome layer is a single color', () => {
    const png = read('adaptive-monochrome.png');
    let visible = 0;
    for (let i = 0; i < png.data.length; i += 4) {
      if (png.data[i + 3]! === 0) continue;
      visible += 1;
      if (png.data[i] !== 0 || png.data[i + 1] !== 0 || png.data[i + 2] !== 0) {
        throw new Error('monochrome layer has a non-black pixel');
      }
    }
    expect(visible).toBeGreaterThan(5_000);
  });

  test('the splash marks carry the sun in the brand orange', () => {
    for (const name of ['splash-mark-light.png', 'splash-mark-dark.png']) {
      const png = read(name);
      let orange = 0;
      for (let i = 0; i < png.data.length; i += 4) {
        if (
          png.data[i + 3]! > 200 &&
          png.data[i]! > 230 &&
          png.data[i + 1]! > 140 &&
          png.data[i + 1]! < 165 &&
          png.data[i + 2]! < 100
        ) {
          orange += 1;
        }
      }
      expect({ name, orange: orange > 1_000 }).toEqual({ name, orange: true });
    }
  });

  test('is wired into app.json: icon variants, Android layers and the splash', () => {
    const app = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../app.json'), 'utf8')).expo;
    expect(app.ios.icon).toEqual({
      light: './assets/daybreak/icon-default.png',
      dark: './assets/daybreak/icon-dark.png',
      tinted: './assets/daybreak/icon-tinted.png',
    });
    expect(app.android.adaptiveIcon.foregroundImage).toBe(
      './assets/daybreak/adaptive-foreground.png',
    );
    expect(JSON.stringify(app.plugins)).toContain('./assets/daybreak/splash-mark-light.png');
  });
});
