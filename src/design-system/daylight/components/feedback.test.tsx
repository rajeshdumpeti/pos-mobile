import { act, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';

import { reduceMotionPreference } from '../motion/accessibilityPreferences';
import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { Banner } from './Banner';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Toast } from './Toast';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const style = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

let announce: jest.SpyInstance;
beforeEach(() => {
  act(() => reduceMotionPreference.set(false));
  announce = jest
    .spyOn(AccessibilityInfo, 'announceForAccessibility')
    .mockImplementation(() => undefined);
});
afterEach(() => {
  announce.mockRestore();
  jest.useRealTimers();
});

describe.each(daylightModes)('Toast, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('is an ink pill with the message, an icon chip and one action', () => {
    const onAction = jest.fn();
    const view = renderDaylight(
      <Toast
        visible
        message="Added to Today"
        actionLabel="View"
        onAction={onAction}
        testID="toast"
      />,
      mode,
    );
    expect(view.getByText('Added to Today')).toBeTruthy();
    expect(style(view.getByTestId('toast')).backgroundColor).toBe(colors.ink);
    fireEvent.press(view.getByRole('button', { name: 'View' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test('the action text passes contrast on the pill in both modes', () => {
    const view = renderDaylight(<Toast visible message="Saved" actionLabel="View" />, mode);
    expect(style(view.getByText('View')).color).toBe(colors.onInkAccent);
  });

  test('is announced to VoiceOver when it appears', () => {
    renderDaylight(<Toast visible message="Added to Today" />, mode);
    expect(announce).toHaveBeenCalledWith('Added to Today');
  });

  test('leaves after 240 ms in + 4 s + 240 ms out, then reports it is gone', () => {
    jest.useFakeTimers();
    const onDismiss = jest.fn();
    const view = renderDaylight(
      <Toast visible message="Added to Today" onDismiss={onDismiss} />,
      mode,
    );
    act(() => {
      jest.advanceTimersByTime(240 + 4000 + 239);
    });
    expect(view.queryByText('Added to Today')).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(view.queryByText('Added to Today')).toBeNull();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('stays when duration is null, and renders nothing while hidden', () => {
    jest.useFakeTimers();
    const view = renderDaylight(<Toast visible duration={null} message="Stays" />, mode);
    act(() => {
      jest.advanceTimersByTime(60000);
    });
    expect(view.getByText('Stays')).toBeTruthy();
    const hidden = renderDaylight(<Toast visible={false} message="Hidden" />, mode);
    expect(hidden.queryByText('Hidden')).toBeNull();
  });

  test('under Reduce Motion it still leaves, on a 150 ms fade', () => {
    jest.useFakeTimers();
    act(() => reduceMotionPreference.set(true));
    const onDismiss = jest.fn();
    renderDaylight(<Toast visible message="Quick" onDismiss={onDismiss} />, mode);
    act(() => {
      jest.advanceTimersByTime(240 + 4000 + 150);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe.each(daylightModes)('Banner, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('each variant uses its fill', () => {
    const fills = {
      offline: colors.ink,
      success: colors.successSoft,
      notice: colors.duskSoft,
      error: colors.dangerSoft,
    } as const;
    for (const variant of ['offline', 'success', 'notice', 'error'] as const) {
      const view = renderDaylight(
        <Banner variant={variant} message={`${variant} message`} testID="banner" />,
        mode,
      );
      expect(style(view.getByTestId('banner')).backgroundColor).toBe(fills[variant]);
      view.unmount();
    }
  });

  test('offline text is on-ink; the others use primary text', () => {
    const offline = renderDaylight(<Banner variant="offline" message="You’re offline." />, mode);
    expect(style(offline.getByText('You’re offline.')).color).toBe(colors.onInk);
    const notice = renderDaylight(<Banner variant="notice" message="Check this." />, mode);
    expect(style(notice.getByText('Check this.')).color).toBe(colors.textPrimary);
  });

  test('is announced, and an error is an alert', () => {
    renderDaylight(<Banner variant="error" message="Sign-out failed." testID="b" />, mode);
    expect(announce).toHaveBeenCalledWith('Sign-out failed.');
    const view = renderDaylight(
      <Banner variant="error" message="Sign-out failed." testID="b2" />,
      mode,
    );
    expect(view.getByTestId('b2').props.accessibilityRole).toBe('alert');
  });

  test('announcing can be turned off', () => {
    renderDaylight(<Banner variant="success" message="Saved." announce={false} />, mode);
    expect(announce).not.toHaveBeenCalled();
  });

  test('has an optional action that is a button', () => {
    const onAction = jest.fn();
    const view = renderDaylight(
      <Banner variant="error" message="Failed." actionLabel="Try again" onAction={onAction} />,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'Try again' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe.each(daylightModes)('Skeleton, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('a group is announced once as loading; its shapes are hidden from VoiceOver', () => {
    const view = renderDaylight(
      <SkeletonGroup accessibilityLabel="Loading Today">
        <Skeleton height={20} />
        <Skeleton circle height={26} />
      </SkeletonGroup>,
      mode,
    );
    const group = view.getByRole('progressbar', { name: 'Loading Today' });
    expect(group.props.accessibilityState).toMatchObject({ busy: true });
    expect(view.getAllByRole('progressbar')).toHaveLength(1);
  });

  test('shapes use the track color, a circle is square, radius comes from tokens', () => {
    const view = renderDaylight(
      <SkeletonGroup testID="g">
        <Skeleton height={26} circle />
        <Skeleton height={40} radius="card" width={120} />
      </SkeletonGroup>,
      mode,
    );
    const shapes = view.UNSAFE_root.findAll(
      (n) =>
        style(n as never)?.backgroundColor === colors.track &&
        typeof style(n as never)?.height === 'number',
    );
    expect(shapes.length).toBeGreaterThanOrEqual(2);
    const circle = shapes.find((s) => style(s as never).height === 26)!;
    expect(style(circle as never)).toMatchObject({ width: 26, borderRadius: 13 });
    const card = shapes.find((s) => style(s as never).height === 40)!;
    expect(style(card as never)).toMatchObject({ width: 120, borderRadius: 22 });
  });

  test('renders under Reduce Motion', () => {
    act(() => reduceMotionPreference.set(true));
    const view = renderDaylight(
      <SkeletonGroup>
        <Skeleton />
        <Text>after</Text>
      </SkeletonGroup>,
      mode,
    );
    expect(view.getByText('after')).toBeTruthy();
  });
});
