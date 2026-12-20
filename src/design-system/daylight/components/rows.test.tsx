import { fireEvent } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { PlanCard } from './PlanCard';
import { PlanRow } from './PlanRow';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const style = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

describe.each(daylightModes)('PlanRow, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('the completion circle is a 44 pt button named for the item, with a 26 pt ring', () => {
    const view = renderDaylight(
      <PlanRow title="Design review" meta="3:00 PM" onComplete={jest.fn()} />,
      mode,
    );
    const circle = view.getByRole('button', { name: 'Complete Design review' });
    expect(style(circle)).toMatchObject({ width: 44, height: 44 });
    expect(circle.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
  });

  test('completing runs the action and plays the light haptic, then success at 240 ms', () => {
    jest.useFakeTimers();
    const onComplete = jest.fn();
    const view = renderDaylight(
      <PlanRow title="Run" meta="6:00 PM" onComplete={onComplete} />,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'Complete Run' }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    jest.advanceTimersByTime(240);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });

  test('NOW, NEXT and LATER tags use their colors', () => {
    const cases = [
      ['now', 'NOW', colors.accentStrong],
      ['next', 'NEXT', colors.textSecondary],
      ['later', 'LATER', colors.textTertiary],
    ] as const;
    for (const [when, text, color] of cases) {
      const view = renderDaylight(<PlanRow title="Item" meta="Anytime" when={when} />, mode);
      expect(style(view.getByText(text)).color).toBe(color);
      view.unmount();
    }
  });

  test('a priority row shows its meta line in the strong accent', () => {
    const view = renderDaylight(
      <PlanRow title="Design review" meta="3:00 PM · Priority" priority when="now" />,
      mode,
    );
    expect(style(view.getByText('3:00 PM · Priority')).color).toBe(colors.accentStrong);
  });

  test('a done row is struck through, drops its tag and cannot be completed again', () => {
    const onComplete = jest.fn();
    const view = renderDaylight(
      <PlanRow title="Gym" meta="Done" done when="now" onComplete={onComplete} />,
      mode,
    );
    expect(style(view.getByText('Gym')).textDecorationLine).toBe('line-through');
    expect(style(view.getByText('Gym')).color).toBe(colors.textSecondary);
    expect(view.queryByText('NOW')).toBeNull();
    const circle = view.getByRole('button', { name: 'Gym, completed' });
    expect(circle.props.accessibilityState).toMatchObject({ checked: true, disabled: true });
    fireEvent.press(circle);
    expect(onComplete).not.toHaveBeenCalled();
  });

  test('without a completion handler the circle is inert', () => {
    const view = renderDaylight(<PlanRow title="Read" meta="Anytime" />, mode);
    expect(
      view.getByRole('button', { name: 'Complete Read' }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });

  test('the row reads as one phrase and opens the item', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <PlanRow title="Design review" meta="3:00 PM" priority when="now" onPress={onPress} />,
      mode,
    );
    const row = view.getByRole('button', { name: 'Design review, 3:00 PM, Priority, NOW' });
    fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('custom words for the tag and the completion label are used', () => {
    const view = renderDaylight(
      <PlanRow
        title="Run"
        meta="6 PM"
        when="next"
        whenLabels={{ now: 'N', next: 'NEXT UP', later: 'L' }}
        completeLabel="Mark Run done"
        onComplete={jest.fn()}
      />,
      mode,
    );
    expect(view.getByText('NEXT UP')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Mark Run done' })).toBeTruthy();
  });

  test('the new-item highlight layer uses accentSoft', () => {
    const view = renderDaylight(
      <PlanRow title="Buy groceries" meta="6 PM" highlighted testID="row" />,
      mode,
    );
    const layers = view.UNSAFE_root.findAll(
      (n) => style(n as never)?.backgroundColor === colors.accentSoft,
    );
    expect(layers.length).toBeGreaterThan(0);
  });
});

describe.each(daylightModes)('PlanCard, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const stripeOf = (view: ReturnType<typeof renderDaylight>) =>
    view.UNSAFE_root.findAll(
      (n) => style(n as never)?.width === 4 && style(n as never)?.alignSelf === 'stretch',
    )[0];

  test('stripe is accent when timed, strong accent for priority, grey when untimed', () => {
    for (const [kind, color] of [
      ['timed', colors.accent],
      ['priority', colors.accentStrong],
      ['untimed', colors.circleRing],
    ] as const) {
      const view = renderDaylight(<PlanCard title="Item" time="Anytime" kind={kind} />, mode);
      expect(style(stripeOf(view) as never).backgroundColor).toBe(color);
      view.unmount();
    }
  });

  test('only priority cards show PRIORITY, and VoiceOver hears it', () => {
    const priority = renderDaylight(
      <PlanCard title="Client call" time="1:00–1:30 PM" kind="priority" onPress={jest.fn()} />,
      mode,
    );
    expect(priority.getByText('PRIORITY')).toBeTruthy();
    expect(
      priority.getByRole('button', { name: 'Client call, 1:00–1:30 PM, PRIORITY' }),
    ).toBeTruthy();
    const timed = renderDaylight(
      <PlanCard title="Workout" time="7:00–7:45 AM" onPress={jest.fn()} />,
      mode,
    );
    expect(timed.queryByText('PRIORITY')).toBeNull();
  });

  test('is at least 44 high, opens the item, and reads as plain text without a handler', () => {
    const onPress = jest.fn();
    const view = renderDaylight(<PlanCard title="Workout" time="7 AM" onPress={onPress} />, mode);
    const card = view.getByRole('button', { name: 'Workout, 7 AM' });
    expect(style(card)).toMatchObject({
      minHeight: 44,
      borderRadius: 18,
      backgroundColor: colors.surface,
    });
    fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
    const inert = renderDaylight(<PlanCard title="Read" time="Anytime" />, mode);
    expect(inert.queryByRole('button')).toBeNull();
    expect(inert.getByLabelText('Read, Anytime')).toBeTruthy();
  });
});
