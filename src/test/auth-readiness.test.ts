import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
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
const json = (file: string) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

test('Expo and EAS own the required development-build foundation', () => {
  const app = json('app.json').expo;
  const eas = json('eas.json');
  const pkg = json('package.json');
  expect(app.scheme).toBe('pos');
  // Expo Doctor owns SDK version compatibility; readiness requires the dependency.
  expect(pkg.dependencies['expo-dev-client']).toEqual(expect.stringMatching(/\S/));
  expect(eas.build.development).toMatchObject({
    developmentClient: true,
    distribution: 'internal',
    environment: 'development',
  });
  expect(eas.build['development-simulator']).toMatchObject({
    developmentClient: true,
    distribution: 'internal',
    environment: 'development',
    ios: { simulator: true },
  });
  expect(eas.submit).toBeUndefined();
  expect(app.ios.associatedDomains).toBeUndefined();
  expect(app.android.intentFilters).toBeUndefined();
});

test('readiness remains environment-driven and creates no native projects', () => {
  const apiConfig = fs.readFileSync(path.join(root, 'src/api/client/apiConfig.ts'), 'utf8');
  expect(apiConfig).toContain('EXPO_PUBLIC_API_BASE_URL');
  expect(apiConfig).not.toMatch(/(?:api[_-]?key|password|secret)=/i);
  expect(nativeProjectIsCommitted('ios')).toBe(false);
  expect(nativeProjectIsCommitted('android')).toBe(false);
});

test('acceptance runbook contains every gate and sanitized ownership fields', () => {
  const runbook = fs.readFileSync(
    path.join(root, 'docs/authentication-acceptance-runbook.md'),
    'utf8',
  );
  for (let gate = 1; gate <= 15; gate += 1) expect(runbook).toContain(`Gate ${gate}`);
  expect(runbook).toContain('AUTH-XX — Short title');
  expect(runbook).toContain('frontend issue → `pos-mobile`');
  expect(runbook).toContain('backend issue → backend handoff');
  expect(runbook).not.toMatch(/Authorization:\s+Bearer\s+\S+/i);
});
