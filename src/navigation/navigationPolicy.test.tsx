import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderHook } from '@testing-library/react-native';

import { NavigationAccessProvider, useNavigationAccess } from './NavigationAccessProvider';
import {
  resolveEntryDestination,
  resolveUnknownRouteDestination,
  shouldRedirectAuthRoute,
} from './navigationPolicy';
import { routes } from './routes';

test.each([
  ['checking', null],
  ['signedOut', routes.auth.welcome],
  ['onboarding', routes.onboarding.index],
  ['signedIn', routes.app.index],
] as const)('resolves %s root entry without a redirect loop', (status, expected) => {
  expect(resolveEntryDestination(status)).toBe(expected);
});

test('the production access boundary defaults safely to signed out and has no mutation port', () => {
  const defaultAccess = renderHook(useNavigationAccess);
  expect(defaultAccess.result.current).toBe('signedOut');

  const signedIn = renderHook(useNavigationAccess, {
    wrapper: ({ children }) => (
      <NavigationAccessProvider status="signedIn">{children}</NavigationAccessProvider>
    ),
  });
  expect(signedIn.result.current).toBe('signedIn');
  expect(typeof signedIn.result.current).toBe('string');
});

test('central policy redirects signed-in entry routes but preserves recovery routes', () => {
  expect(shouldRedirectAuthRoute('signedIn', '/welcome')).toBe(true);
  expect(shouldRedirectAuthRoute('signedIn', routes.auth.signIn)).toBe(true);
  expect(shouldRedirectAuthRoute('signedIn', '/create-account')).toBe(true);
  expect(shouldRedirectAuthRoute('signedIn', '/google-new')).toBe(true);
  expect(shouldRedirectAuthRoute('signedIn', routes.auth.googleConnect)).toBe(true);
  expect(shouldRedirectAuthRoute('signedIn', '/reset-password')).toBe(false);
  expect(shouldRedirectAuthRoute('signedOut', '/welcome')).toBe(false);
});

test('unknown routes recover only to allow-listed internal destinations', () => {
  expect(resolveUnknownRouteDestination('signedOut')).toBe(routes.auth.welcome);
  expect(resolveUnknownRouteDestination('checking')).toBe(routes.auth.welcome);
  expect(resolveUnknownRouteDestination('onboarding')).toBe(routes.onboarding.index);
  expect(resolveUnknownRouteDestination('signedIn')).toBe(routes.app.index);
  expect(Object.values(routes.auth).every((route) => route.startsWith('/(auth)/'))).toBe(true);
  expect(routes.app.index.startsWith('/(app)')).toBe(true);
});

test('route inventory contains only the authorized root, auth, and protected files', () => {
  const appRoot = path.resolve(__dirname, '../../app');
  const files = fs
    .readdirSync(appRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.tsx'))
    .map((entry) => path.relative(appRoot, path.join(entry.parentPath, entry.name)))
    .sort();

  expect(files).toEqual(
    [
      '(app)/_layout.tsx',
      '(app)/(tabs)/_layout.tsx',
      '(app)/(tabs)/index.tsx',
      '(app)/(tabs)/plan.tsx',
      '(app)/(tabs)/life.tsx',
      '(app)/(tabs)/review.tsx',
      '(app)/focus.tsx',
      '(app)/review-pictures.tsx',
      '(app)/profile.tsx',
      '(app)/privacy.tsx',
      '(app)/notifications.tsx',
      '(app)/notification-permission.tsx',
      '(app)/settings/_layout.tsx',
      '(app)/settings/about.tsx',
      '(app)/settings/app.tsx',
      '(app)/settings/licenses.tsx',
      '(app)/settings/delete.tsx',
      '(app)/settings/delete-confirm.tsx',
      '(app)/settings/help.tsx',
      '(app)/settings/index.tsx',
      '(app)/settings/notifications.tsx',
      '(app)/settings/password.tsx',
      '(app)/settings/privacy.tsx',
      '(app)/settings/tour.tsx',
      '(app)/settings/you.tsx',
      '(app)/food/_layout.tsx',
      '(app)/food/add.tsx',
      '(app)/food/goals.tsx',
      '(app)/food/index.tsx',
      '(app)/programs/_layout.tsx',
      '(app)/programs/check-in.tsx',
      '(app)/programs/form.tsx',
      '(app)/programs/habit.tsx',
      '(app)/programs/home.tsx',
      '(app)/programs/index.tsx',
      '(app)/programs/week.tsx',
      '(app)/quick-log.tsx',
      '(app)/workout/_layout.tsx',
      '(app)/workout/day.tsx',
      '(app)/workout/details.tsx',
      '(app)/workout/exercise.tsx',
      '(app)/workout/exercises.tsx',
      '(app)/workout/finished.tsx',
      '(app)/workout/history.tsx',
      '(app)/workout/index.tsx',
      '(app)/workout/plan.tsx',
      '(app)/workout/questions.tsx',
      '(app)/workout/session.tsx',
      '(app)/workout/training.tsx',
      '(app)/workout/week.tsx',
      '(app)/plan-item.tsx',
      '(app)/plan-item-new.tsx',
      '(app)/plan-item-edit.tsx',
      '(app)/dev/auth-states-preview.tsx',
      '(app)/dev/component-gallery.tsx',
      '(app)/dev/notification-permission-preview.tsx',
      '(app)/dev/reminders-debug.tsx',
      '(app)/dev/voice-debug.tsx',
      '(auth)/_layout.tsx',
      '(auth)/create-account.tsx',
      '(auth)/forgot-password.tsx',
      '(auth)/google-connect.tsx',
      '(auth)/google-new.tsx',
      '(auth)/offline.tsx',
      '(auth)/password-updated.tsx',
      '(auth)/reset-link-sent.tsx',
      '(auth)/reset-password.tsx',
      '(auth)/security-state.tsx',
      '(auth)/sign-in.tsx',
      '(auth)/too-many-attempts.tsx',
      '(auth)/verify-email.tsx',
      '(auth)/welcome.tsx',
      '(onboarding)/_layout.tsx',
      '(onboarding)/index.tsx',
      '+not-found.tsx',
      '_layout.tsx',
      'index.tsx',
    ].sort(),
  );
});

test('Privacy and data is a protected route: it lives in the (app) group behind the sign-in boundary', () => {
  expect(routes.app.privacy).toBe('/(app)/privacy');
  expect(routes.app.privacy.startsWith('/(app)/')).toBe(true);
  expect(Object.values(routes.app).every((route) => route.startsWith('/(app)'))).toBe(true);
  const layout = fs.readFileSync(path.resolve(__dirname, '../../app/(app)/_layout.tsx'), 'utf8');
  expect(layout).toContain('ProtectedAppBoundary');
  expect(layout).toContain('name="privacy"');
  expect(fs.existsSync(path.resolve(__dirname, '../../app/(app)/privacy.tsx'))).toBe(true);
  // It opens over the Profile side panel, so it is the same kind of panel (a transparent modal
  // that animates itself). A plain card pushed over a transparent modal left the app stuck.
  const privacy = layout.slice(layout.indexOf('name="privacy"'));
  const options = privacy.slice(0, privacy.indexOf('/>'));
  expect(options).toContain("presentation: 'transparentModal'");
  expect(options).toContain('gestureEnabled: false');
  const profile = layout.slice(layout.indexOf('name="profile"'));
  expect(profile.slice(0, profile.indexOf('/>'))).toContain("presentation: 'transparentModal'");
  expect(
    fs.readFileSync(path.resolve(__dirname, '../../app/(app)/privacy.tsx'), 'utf8'),
  ).not.toContain('ModalGlassField');
  // Signed-out people are sent to Welcome by the boundary, and no auth entry lists the route.
  expect(shouldRedirectAuthRoute('signedOut', routes.app.privacy)).toBe(false);
  expect(resolveUnknownRouteDestination('signedOut')).toBe(routes.auth.welcome);
});

test('navigation source contains no API, session persistence, token logging, or external redirect', () => {
  const navigationRoot = path.resolve(__dirname);
  const source = fs
    .readdirSync(navigationRoot)
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\./.test(name))
    .map((name) => fs.readFileSync(path.join(navigationRoot, name), 'utf8'))
    .join('\n');

  expect(source).not.toMatch(
    /AsyncStorage|SecureStore|useMutation|useQuery|fetch\s*\(|axios|console\.(?:log|info|warn|error)/,
  );
  expect(source).not.toMatch(/https?:\/\//);
});
