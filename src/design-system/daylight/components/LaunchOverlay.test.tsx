import { act, fireEvent } from '@testing-library/react-native';
import React from 'react';

import { reduceMotionPreference } from '../motion/accessibilityPreferences';
import { renderDaylight } from '../testSupport';
import { LaunchOverlay, launchTimeline } from './LaunchOverlay';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

beforeEach(() => {
  act(() => reduceMotionPreference.set(false));
  jest.useFakeTimers();
  jest.setSystemTime(0);
});
afterEach(() => jest.useRealTimers());

const run = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

test('waits on its first frame until ready, and never finishes by itself', () => {
  const onDone = jest.fn();
  const view = renderDaylight(<LaunchOverlay ready={false} onDone={onDone} />);
  run(3000);
  expect(onDone).not.toHaveBeenCalled();
  expect(view.getByTestId('launch-overlay', { includeHiddenElements: true })).toBeTruthy();
});

test('finishes exactly once, by 1.25 s, and is hidden from VoiceOver', () => {
  const onDone = jest.fn();
  const view = renderDaylight(<LaunchOverlay ready onDone={onDone} />);
  expect(
    view.getByTestId('launch-overlay', { includeHiddenElements: true }).props
      .accessibilityElementsHidden,
  ).toBe(true);
  run(launchTimeline.end - 50);
  expect(onDone).not.toHaveBeenCalled();
  run(100);
  expect(onDone).toHaveBeenCalledTimes(1);
  run(2000);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a tap ends it at once, once', () => {
  const onDone = jest.fn();
  const view = renderDaylight(<LaunchOverlay ready onDone={onDone} />);
  run(300);
  fireEvent.press(view.getByTestId('launch-overlay', { includeHiddenElements: true }));
  fireEvent.press(view.getByTestId('launch-overlay', { includeHiddenElements: true }));
  run(2000);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('Reduce Motion is a single 150 ms crossfade', () => {
  act(() => reduceMotionPreference.set(true));
  const onDone = jest.fn();
  renderDaylight(<LaunchOverlay ready onDone={onDone} />);
  run(launchTimeline.reducedCrossfade + 40);
  expect(onDone).toHaveBeenCalledTimes(1);
  act(() => reduceMotionPreference.set(false));
});
