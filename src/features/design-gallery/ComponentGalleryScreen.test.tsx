import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import { ThemeProvider } from '@/design-system/theme';

import { ComponentGalleryScreen } from './ComponentGalleryScreen';
import { gallerySections } from './sections';

let mockParams: { mode?: string; section?: string } = {};
const mockSetParams = jest.fn();
const mockRedirect = jest.fn();
let mockFontsReady = true;

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ setParams: mockSetParams }),
  Redirect: (props: { href: string }) => {
    mockRedirect(props.href);
    return null;
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/design-system/daylight/fonts', () => ({ useDaylightFonts: () => mockFontsReady }));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
jest.mock('expo-blur', () => {
  const { View } = jest.requireActual('react-native');
  return { BlurView: (props: object) => <View {...props} /> };
});

/** Renders and lets the sheet's async Reduce Motion read settle inside act. */
async function renderGallery() {
  const view = render(
    <ThemeProvider preference="light">
      <ComponentGalleryScreen />
    </ThemeProvider>,
  );
  await act(async () => undefined);
  return view;
}

const globalWithDev = globalThis as unknown as { __DEV__: boolean };
const originalDev = globalWithDev.__DEV__;
afterEach(() => {
  globalWithDev.__DEV__ = originalDev;
});

beforeEach(() => {
  mockRedirect.mockClear();
  mockParams = {};
  mockFontsReady = true;
  mockSetParams.mockClear();
});

test('shows every section in both light and dark by default', async () => {
  const view = await renderGallery();
  expect(view.getByTestId('gallery-panel-light')).toBeTruthy();
  expect(view.getByTestId('gallery-panel-dark')).toBeTruthy();
  for (const section of gallerySections) {
    expect(view.getAllByText(section.title).length).toBeGreaterThanOrEqual(2);
  }
});

test('covers every Daylight component the milestone lists', async () => {
  const view = await renderGallery();
  for (const text of [
    'Add to Today', // Button
    'All', // Chip
    'COACH · NEXT BEST ACTION', // CoachCard
    'COACH · STILL LEARNING', // CoachCard, still learning
    'Today’s score', // DaySummary
    'Design review', // PlanRow
    'Workout', // PlanCard
    'Floating actions · voice and add', // FloatingActions
    'Floating tab bar · glass (solid under Reduce Transparency)', // FloatingTabBar
    'Toast · static', // Toast
    'Banners', // Banner
    'Skeleton · Today loading', // Skeleton
    'Bottom sheet · Daylight look (opt-in)', // BottomSheet
  ]) {
    expect({
      text,
      found: view.queryAllByText(new RegExp(text.replace(/[()·]/g, '.'), 'i')).length > 0,
    }).toEqual({
      text,
      found: true,
    });
  }
});

describe.each(gallerySections.map((s) => s.id))('section %s', (id) => {
  test.each(['light', 'dark'])('renders alone in %s', async (mode) => {
    mockParams = { mode, section: id };
    const view = await renderGallery();
    expect(view.getByTestId(`gallery-panel-${mode}`)).toBeTruthy();
    expect(view.queryByTestId(`gallery-panel-${mode === 'light' ? 'dark' : 'light'}`)).toBeNull();
  });
});

test('the mode and section chips update the URL parameters', async () => {
  const view = await renderGallery();
  fireEvent.press(view.getByRole('radio', { name: 'Dark' }));
  expect(mockSetParams).toHaveBeenCalledWith({ mode: 'dark' });
  fireEvent.press(view.getByRole('radio', { name: 'Coach' }));
  expect(mockSetParams).toHaveBeenCalledWith({ section: 'coach' });
});

test('an unknown section or mode falls back to everything in both', async () => {
  mockParams = { mode: 'sepia', section: 'nope' };
  const view = await renderGallery();
  expect(view.getByTestId('gallery-panel-light')).toBeTruthy();
  expect(view.getByTestId('gallery-panel-dark')).toBeTruthy();
  expect(view.getAllByText('Tokens').length).toBeGreaterThanOrEqual(2);
});

test('waits for the fonts before drawing anything', async () => {
  mockFontsReady = false;
  const view = await renderGallery();
  expect(view.getByLabelText('Loading fonts')).toBeTruthy();
  expect(view.queryByTestId('component-gallery')).toBeNull();
});

test('the live toast demo appears and then leaves on its own', async () => {
  jest.useFakeTimers();
  mockParams = { mode: 'light', section: 'feedback' };
  const view = await renderGallery();
  expect(view.getAllByText('Added to Today')).toHaveLength(1);
  fireEvent.press(view.getByRole('button', { name: 'Show toast' }));
  expect(view.getAllByText('Added to Today')).toHaveLength(2);
  act(() => {
    jest.advanceTimersByTime(240 + 4000 + 240);
  });
  expect(view.getAllByText('Added to Today')).toHaveLength(1);
  jest.useRealTimers();
});

test('the sheet demo opens and closes', async () => {
  mockParams = { mode: 'light', section: 'sheet' };
  const view = await renderGallery();
  expect(view.queryByText('Add a task by voice', { hidden: true })).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Open sheet' }));
  expect(view.getByText('Add a task by voice', { hidden: true })).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Not now', hidden: true }));
  expect(view.queryByText('Add a task by voice', { hidden: true })).toBeNull();
});

describe('outside __DEV__', () => {
  test('redirects to Today and draws no gallery', async () => {
    globalWithDev.__DEV__ = false;
    const view = await renderGallery();
    expect(mockRedirect).toHaveBeenCalledWith('/(app)/(tabs)');
    expect(view.queryByTestId('component-gallery')).toBeNull();
    expect(view.queryByTestId('gallery-panel-light')).toBeNull();
    expect(view.queryByTestId('gallery-panel-dark')).toBeNull();
  });

  test('redirects even when the URL names a mode and section', async () => {
    globalWithDev.__DEV__ = false;
    mockParams = { mode: 'dark', section: 'coach' };
    const view = await renderGallery();
    expect(mockRedirect).toHaveBeenCalledWith('/(app)/(tabs)');
    expect(view.queryByText('Coach')).toBeNull();
  });

  test('does not redirect in __DEV__', async () => {
    globalWithDev.__DEV__ = true;
    const view = await renderGallery();
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(view.getByTestId('component-gallery')).toBeTruthy();
  });
});
