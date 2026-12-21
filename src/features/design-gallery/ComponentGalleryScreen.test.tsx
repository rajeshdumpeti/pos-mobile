import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import { ThemeProvider } from '@/design-system/theme';

import { ComponentGalleryScreen } from './ComponentGalleryScreen';
import { gallerySections } from './sections';

let mockParams: Record<string, string | undefined> = {};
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
jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');
// The gallery is checked at the normal text size; large-text layouts have their own tests.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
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
    'Bottom sheet', // BottomSheet
    'Screen header · status and unread', // ScreenHeader
    'Text field · focused', // TextField
    'Date strip · tap a day or an arrow', // DateStrip
    'Date picker container', // DateTimePickerSheet
    'Inbox rows · unread dots', // ListRow
    'Profile rows · chevron and destructive', // ListRow, ListGroup
    'Score breakdown · progress bar and rows', // ProgressBar
    'Empty state · all caught up', // EmptyState
    'State card · error with a support ID', // StateCard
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

describe('Forms, lists and states sections', () => {
  test('the date strip moves its selection and its week', async () => {
    mockParams = { mode: 'light', section: 'forms' };
    const view = await renderGallery();
    expect(
      view.getByRole('button', { name: 'Thu, December 17' }).props.accessibilityState,
    ).toMatchObject({
      selected: true,
    });
    fireEvent.press(view.getByRole('button', { name: 'Sat, December 19' }));
    expect(
      view.getByRole('button', { name: 'Sat, December 19' }).props.accessibilityState,
    ).toMatchObject({
      selected: true,
    });
    fireEvent.press(view.getByRole('button', { name: 'Next day' }));
    expect(view.queryByRole('button', { name: 'Wed, December 16' })).toBeNull();
    expect(view.getByRole('button', { name: 'Mon, December 21' })).toBeTruthy();
  });

  test('the filled field can be edited and the error field shows its message', async () => {
    mockParams = { mode: 'light', section: 'forms' };
    const view = await renderGallery();
    fireEvent.changeText(view.getByDisplayValue('Client call'), 'Client call 2');
    expect(view.getByDisplayValue('Client call 2')).toBeTruthy();
    expect(view.getByText('Add a title.')).toBeTruthy();
  });

  test('the date picker container opens, names the chosen day, and closes', async () => {
    mockParams = { mode: 'light', section: 'forms' };
    const view = await renderGallery();
    expect(view.queryByText('Show Thu, Dec 17', { hidden: true })).toBeNull();
    fireEvent.press(view.getByRole('button', { name: 'Choose Plan date' }));
    expect(view.getByText('Show Thu, Dec 17', { hidden: true })).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'Close', hidden: true }));
    expect(view.queryByText('Show Thu, Dec 17', { hidden: true })).toBeNull();
  });

  test('open=picker starts with the picker open', async () => {
    mockParams = { mode: 'light', section: 'forms', open: 'picker' };
    const view = await renderGallery();
    expect(view.getByText('Show Thu, Dec 17', { hidden: true })).toBeTruthy();
  });

  test('lists show unread rows, destructive Log out and the score breakdown', async () => {
    mockParams = { mode: 'dark', section: 'lists' };
    const view = await renderGallery();
    expect(
      view.getByRole('button', { name: /^Unread, Design review starts in 15 min/ }),
    ).toBeTruthy();
    expect(view.getByRole('button', { name: 'Log out' })).toBeTruthy();
    expect(view.getByRole('progressbar', { name: 'Score' }).props.accessibilityValue.now).toBe(25);
    expect(view.getByText('Completed')).toBeTruthy();
    expect(view.getAllByText('Incomplete')).toHaveLength(3);
  });

  test('states show the empty state and both state cards with one action each', async () => {
    mockParams = { mode: 'light', section: 'states' };
    const view = await renderGallery();
    expect(view.getByText('You’re all caught up')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Retry Today' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(view.getByText('Support ID: 7f3a-91c2')).toBeTruthy();
  });
});
