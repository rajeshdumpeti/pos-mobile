import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import pngjs from 'pngjs';

const { PNG } = pngjs;
const root = path.resolve(__dirname, '../..');
const json = (file: string) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
// A native folder only counts when it is committed. A local dev-client build generates an
// untracked, git-ignored ios/ folder, which is fine.
const nativeProjectIsCommitted = (dir: string) => {
  if (!fs.existsSync(path.join(root, dir))) return false;
  try {
    return (
      execFileSync('git', ['ls-files', '--', dir], { cwd: root, encoding: 'utf8' }).trim() !== ''
    );
  } catch {
    return true; // Not a git checkout: stay strict.
  }
};
const png = (file: string) => PNG.sync.read(fs.readFileSync(path.join(root, file)));
const alphaRange = (image: InstanceType<typeof PNG>) => {
  let minimum = 255;
  let maximum = 0;
  for (let offset = 3; offset < image.data.length; offset += 4) {
    const alpha = image.data[offset] ?? 0;
    minimum = Math.min(minimum, alpha);
    maximum = Math.max(maximum, alpha);
  }
  return { minimum, maximum };
};

test('repository brand validator accepts the committed source and derived assets', () => {
  expect(() =>
    execFileSync(process.execPath, ['scripts/brand-validate.mjs'], { cwd: root }),
  ).not.toThrow();
});

test('resolved Expo inputs preserve identity and use separate platform assets', () => {
  const configured = json('app.json').expo;
  const app = JSON.parse(
    execFileSync(
      path.join(root, 'node_modules/.bin/expo'),
      ['config', '--type', 'public', '--json'],
      { cwd: root, encoding: 'utf8' },
    ),
  );
  expect(app).toMatchObject({
    name: 'POS',
    slug: 'personal-operating-system',
    scheme: 'pos',
    icon: './assets/daybreak/icon-default.png',
    ios: {
      bundleIdentifier: 'com.personaloperatingsystem.mobile',
      icon: {
        light: './assets/daybreak/icon-default.png',
        dark: './assets/daybreak/icon-dark.png',
        tinted: './assets/daybreak/icon-tinted.png',
      },
    },
    android: {
      package: 'com.personaloperatingsystem.mobile',
      adaptiveIcon: {
        foregroundImage: './assets/daybreak/adaptive-foreground.png',
        monochromeImage: './assets/daybreak/adaptive-monochrome.png',
        backgroundColor: '#1D2430',
      },
    },
    extra: { eas: { projectId: '7eda4110-a762-4d91-b02e-646e9ff2c1fa' } },
  });
  expect(app.plugins).toContainEqual([
    'expo-splash-screen',
    {
      image: './assets/daybreak/splash-mark-light.png',
      imageWidth: 260,
      backgroundColor: '#F4F6F8',
      resizeMode: 'contain',
      dark: { image: './assets/daybreak/splash-mark-dark.png', backgroundColor: '#12161D' },
    },
  ]);
  expect(app.ios.infoPlist.ITSAppUsesNonExemptEncryption).toBe(false);
  expect(JSON.stringify(app)).not.toContain('welcome.png');
  expect(configured.icon).toBe(app.icon);
});

test('native raster assets have platform-correct dimensions and alpha', () => {
  const appIcon = png('assets/daybreak/icon-default.png');
  const foreground = png('assets/daybreak/adaptive-foreground.png');
  const monochrome = png('assets/daybreak/adaptive-monochrome.png');
  const splash = png('assets/daybreak/splash-mark-light.png');
  for (const image of [appIcon, foreground, monochrome, splash]) {
    expect([image.width, image.height]).toEqual([1024, 1024]);
  }
  expect(alphaRange(appIcon)).toEqual({ minimum: 255, maximum: 255 });
  expect(alphaRange(foreground)).toEqual({ minimum: 0, maximum: 255 });
  expect(alphaRange(monochrome).minimum).toBe(0);
  expect(alphaRange(splash).minimum).toBe(0);
  const colors = new Set<string>();
  for (let offset = 0; offset < monochrome.data.length; offset += 4) {
    if ((monochrome.data[offset + 3] ?? 0) > 0)
      colors.add(
        `${monochrome.data[offset]},${monochrome.data[offset + 1]},${monochrome.data[offset + 2]}`,
      );
  }
  expect([...colors]).toEqual(['0,0,0']);
});

test('the retired native brand PNGs are gone and nothing in the app or tests refers to them', () => {
  for (const file of [
    'assets/brand/app-icon.png',
    'assets/brand/adaptive-icon-foreground.png',
    'assets/brand/adaptive-icon-monochrome.png',
    'assets/brand/splash-icon.png',
    'assets/brand/review',
  ]) {
    expect({ file, exists: fs.existsSync(path.join(root, file)) }).toEqual({ file, exists: false });
  }
  const retired = [
    'app-icon.png',
    'adaptive-icon-foreground.png',
    'adaptive-icon-monochrome.png',
    'splash-icon.png',
  ];
  const configuration = fs.readFileSync(path.join(root, 'app.json'), 'utf8');
  for (const name of retired) expect(configuration).not.toContain(name);
  const walk = (dir: string): string[] =>
    fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const relative = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(relative) : [relative];
    });
  for (const file of walk('src')
    .concat(walk('app'))
    .filter((f) => /\.(tsx?|json)$/.test(f))) {
    if (file.endsWith('native-brand-assets.test.ts')) continue;
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const name of retired)
      expect({ file, refers: text.includes(name) }).toEqual({ file, refers: false });
  }
});

test('branding creates no native project and retains separate source models', () => {
  expect(nativeProjectIsCommitted('ios')).toBe(false);
  expect(nativeProjectIsCommitted('android')).toBe(false);
  expect(fs.existsSync(path.join(root, 'assets/brand/source/pos-app-icon-master.png'))).toBe(true);
  expect(fs.readFileSync(path.join(root, 'assets/brand/source/pos-mark.svg'), 'utf8')).toContain(
    'POS geometric word mark',
  );
  expect(
    fs.readFileSync(path.join(root, 'assets/brand/source/pos-monochrome-mark.svg'), 'utf8'),
  ).toContain('single-color');
});
