import { fireEvent } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';

let mockFontScale = 2;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}));
import { EmptyState } from './EmptyState';
import { ListGroup, ListRow } from './ListRow';
import { ProgressBar } from './ProgressBar';
import { ScreenHeader } from './ScreenHeader';
import { StateCard } from './StateCard';
import { SunArcMark } from './SunArcMark';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const style = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const colorOf = (node: { props: { style?: unknown } }) => style(node).color;

describe.each(daylightModes)('ScreenHeader, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const header = (props = {}) => (
    <ScreenHeader
      dateText="Wednesday, Dec 16"
      greeting="Good afternoon, Razz"
      bellLabel="Open Notifications, 2 unread"
      profileLabel="Open Profile"
      initial="R"
      {...props}
    />
  );

  test('shows the date, the greeting and the avatar initial from the screen', () => {
    const view = renderDaylight(header(), mode);
    expect(view.getByText('Wednesday, Dec 16')).toBeTruthy();
    expect(view.getByText('Good afternoon, Razz')).toBeTruthy();
    expect(view.getByText('R')).toBeTruthy();
    expect(view.getByText('Good afternoon, Razz').props.accessibilityRole).toBe('header');
  });

  test('the status shows a green dot and success-colored text only when given', () => {
    const plain = renderDaylight(header(), mode);
    expect(plain.queryByText('On track')).toBeNull();
    const view = renderDaylight(header({ statusText: 'On track' }), mode);
    expect(colorOf(view.getByText('On track'))).toBe(colors.success);
    const dots = view.UNSAFE_root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        style(n as never)?.backgroundColor === colors.success &&
        style(n as never)?.width === 7,
    );
    expect(dots).toHaveLength(1);
  });

  test('RD-M7: a title-only header centres the title, bell and avatar on one line', () => {
    // Jest's default text scale (2) stacks the header; use normal text for the one-row layout.
    mockFontScale = 1;
    const view = renderDaylight(header({ dateText: undefined, greeting: 'Plan' }), mode);
    const row = view.UNSAFE_root.findAll(
      (n) => typeof n.type === 'string' && style(n as never)?.justifyContent === 'space-between',
    )[0]!;
    expect(style(row as never)?.alignItems).toBe('center');
    // With a date above the greeting (Today) the controls stay top-aligned.
    const today = renderDaylight(header(), mode);
    const todayRow = today.UNSAFE_root.findAll(
      (n) => typeof n.type === 'string' && style(n as never)?.justifyContent === 'space-between',
    )[0]!;
    expect(style(todayRow as never)?.alignItems).toBe('flex-start');
    mockFontScale = 2;
  });

  test('RD-M7: a hidden title is not drawn but stays the heading for VoiceOver', () => {
    const view = renderDaylight(
      header({ dateText: undefined, greeting: 'Plan', hideTitle: true }),
      mode,
    );
    const title = view.getByRole('header', { name: 'Plan' });
    const flat = style(title as never);
    expect([flat?.position, flat?.width, flat?.height]).toEqual(['absolute', 1, 1]);
  });

  test('RD-M7: the bell and avatar have the same outer size', () => {
    const view = renderDaylight(header(), mode);
    const bell = style(view.getByRole('button', { name: 'Open Notifications, 2 unread' }) as never);
    const avatar = style(view.getByRole('button', { name: 'Open Profile' }) as never);
    expect([bell?.width, bell?.height]).toEqual([avatar?.width, avatar?.height]);
  });

  test('the bell and avatar are labelled 44 pt round buttons', () => {
    const onBellPress = jest.fn();
    const onProfilePress = jest.fn();
    const view = renderDaylight(header({ onBellPress, onProfilePress }), mode);
    const bell = view.getByRole('button', { name: 'Open Notifications, 2 unread' });
    const avatar = view.getByRole('button', { name: 'Open Profile' });
    expect(style(bell)).toMatchObject({
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surface,
    });
    expect(style(avatar)).toMatchObject({
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.dusk,
    });
    fireEvent.press(bell);
    fireEvent.press(avatar);
    expect(onBellPress).toHaveBeenCalledTimes(1);
    expect(onProfilePress).toHaveBeenCalledTimes(1);
  });

  test('the unread dot is an accent dot with a surface ring, drawn only when there is unread', () => {
    expect(
      renderDaylight(header(), mode).queryByTestId('screen-header-unread-dot', { hidden: true }),
    ).toBeNull();
    const view = renderDaylight(header({ hasUnread: true }), mode);
    expect(style(view.getByTestId('screen-header-unread-dot', { hidden: true }))).toMatchObject({
      backgroundColor: colors.accent,
      borderColor: colors.surface,
    });
  });

  test('the avatar initial is white on dusk', () => {
    const view = renderDaylight(header(), mode);
    expect(colorOf(view.getByText('R'))).toBe(colors.onDusk);
  });
});

describe.each(daylightModes)('ListRow, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('an inbox row has a tinted 48 pt tile, title, subtitle, meta and an unread dot', () => {
    const view = renderDaylight(
      <ListRow
        title="Design review starts in 15 min"
        subtitle="It’s your priority for today."
        meta="Today · 2:45 PM"
        leadingIcon="sun"
        leadingTone="accent"
        unread
        onPress={jest.fn()}
      />,
      mode,
    );
    expect(view.getByText('It’s your priority for today.')).toBeTruthy();
    expect(view.getByText('Today · 2:45 PM')).toBeTruthy();
    expect(view.getByTestId('list-row-unread-dot', { hidden: true })).toBeTruthy();
    const tiles = view.UNSAFE_root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        style(n as never)?.width === 48 &&
        style(n as never)?.backgroundColor === colors.accentSoft,
    );
    expect(tiles).toHaveLength(1);
    expect(style(tiles[0] as never)).toMatchObject({ height: 48, borderRadius: 16 });
  });

  test('the dusk tone tints the tile with duskSoft', () => {
    const view = renderDaylight(
      <ListRow title="2 items left today" leadingIcon="cal" leadingTone="dusk" />,
      mode,
    );
    const tiles = view.UNSAFE_root.findAll(
      (n) => typeof n.type === 'string' && style(n as never)?.backgroundColor === colors.duskSoft,
    );
    expect(tiles).toHaveLength(1);
  });

  test('is spoken as one phrase and says Unread first', () => {
    const view = renderDaylight(
      <ListRow
        title="Tomorrow has 3 items"
        subtitle="Workout is first, at 7:00 AM."
        meta="Plan · Yesterday"
        unread
        onPress={jest.fn()}
      />,
      mode,
    );
    expect(
      view.getByRole('button', {
        name: 'Unread, Tomorrow has 3 items, Workout is first, at 7:00 AM., Plan · Yesterday',
      }),
    ).toBeTruthy();
  });

  test('a read row has no unread dot and no Unread in its name', () => {
    const view = renderDaylight(<ListRow title="Read item" onPress={jest.fn()} />, mode);
    expect(view.queryByTestId('list-row-unread-dot', { hidden: true })).toBeNull();
    expect(view.getByRole('button', { name: 'Read item' })).toBeTruthy();
  });

  test('a glass profile row has a 38 pt tile, a 16 pt title and is at least 54 high', () => {
    const view = renderDaylight(
      <ListGroup glass testID="group">
        <ListRow glass title="Privacy and data" leadingIcon="shield" size="compact" testID="row" />
      </ListGroup>,
      mode,
    );
    const flat = (node: { props: { style?: unknown } }) =>
      Object.assign({}, ...[node.props.style].flat(3).filter(Boolean));
    expect(flat(view.getByTestId('row')).minHeight).toBeGreaterThanOrEqual(54);
    expect(flat(view.getByText('Privacy and data')).fontSize).toBe(16);
    let node = view.getByTestId('daylight-icon-shield', { includeHiddenElements: true }).parent;
    while (node && flat(node).width !== 38) node = node.parent;
    expect(flat(node!)).toMatchObject({ width: 38, height: 38 });
    // The group is a glass card, not the plain bordered card.
    expect(
      view.queryAllByTestId(/glass-card-(blur|solid)/, { includeHiddenElements: true }).length,
    ).toBeGreaterThan(0);
  });

  test('a profile row has a compact 40 pt neutral tile, a chevron, and is at least 44 tall', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <ListRow
        title="Privacy & data"
        leadingIcon="shield"
        size="compact"
        trailing="chevron"
        onPress={onPress}
      />,
      mode,
    );
    const row = view.getByRole('button', { name: 'Privacy & data' });
    expect(style(row).minHeight).toBeGreaterThanOrEqual(44);
    const tiles = view.UNSAFE_root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        style(n as never)?.width === 40 &&
        style(n as never)?.backgroundColor === colors.surfaceMuted,
    );
    expect(tiles).toHaveLength(1);
    expect(view.getByTestId('daylight-icon-chev', { hidden: true })).toBeTruthy();
    fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('destructive uses danger for the title and the icon', () => {
    const view = renderDaylight(
      <ListRow
        title="Log out"
        leadingIcon="out"
        destructive
        trailing="chevron"
        size="compact"
        onPress={jest.fn()}
      />,
      mode,
    );
    expect(colorOf(view.getByText('Log out'))).toBe(colors.danger);
    expect(view.UNSAFE_getAllByType(Svg).some((s) => s.props.stroke === colors.danger)).toBe(true);
  });

  test('trailing text, in success or secondary, reads as part of the row', () => {
    const view = renderDaylight(
      <View>
        <ListRow title="Design review" trailingText="Completed" trailingTextTone="success" />
        <ListRow title="Run" trailingText="Incomplete" />
      </View>,
      mode,
    );
    expect(colorOf(view.getByText('Completed'))).toBe(colors.success);
    expect(colorOf(view.getByText('Incomplete'))).toBe(colors.textSecondary);
    expect(view.getByLabelText('Design review, Completed')).toBeTruthy();
  });

  test('a divider draws a hairline under the row, and without a handler it is plain text', () => {
    const divided = renderDaylight(<ListRow title="A" divider testID="row" />, mode);
    expect(style(divided.getByTestId('row'))).toMatchObject({
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    });
    expect(divided.queryByRole('button')).toBeNull();
  });

  test('a ListGroup is a rounded bordered card on the surface', () => {
    const view = renderDaylight(
      <ListGroup testID="group">
        <ListRow title="A" />
      </ListGroup>,
      mode,
    );
    expect(style(view.getByTestId('group'))).toMatchObject({
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    });
  });
});

describe.each(daylightModes)('EmptyState, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('shows the sun mark, a header title and the explanation, centred on a surface card', () => {
    const view = renderDaylight(
      <EmptyState
        title="You’re all caught up"
        body="Notifications from Today and Plan will appear here."
        testID="empty"
      />,
      mode,
    );
    expect(view.getByText('You’re all caught up').props.accessibilityRole).toBe('header');
    expect(view.getByText('Notifications from Today and Plan will appear here.')).toBeTruthy();
    expect(view.getByTestId('sun-arc-mark', { hidden: true })).toBeTruthy();
    expect(style(view.getByTestId('empty'))).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: 22,
      alignItems: 'center',
    });
  });

  test('the one action is optional', () => {
    const none = renderDaylight(<EmptyState title="T" body="B" />, mode);
    expect(none.queryByRole('button')).toBeNull();
    const onAction = jest.fn();
    const view = renderDaylight(
      <EmptyState title="T" body="B" actionLabel="Add a plan item" onAction={onAction} />,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'Add a plan item' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe.each(daylightModes)('SunArcMark, %s', (mode) => {
  test('is decorative, with an accent sun on the arc', () => {
    const view = renderDaylight(<SunArcMark />, mode);
    const svg = view.getByTestId('sun-arc-mark', { hidden: true });
    expect(svg.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(view.UNSAFE_getAllByType(Circle)[0]!.props.fill).toBe(tokensFor(mode).colors.accent);
  });

  test('the sun sits on the arch and moves with sunAt, clamped to the feet', () => {
    const onArch = ({ cx, cy }: { cx: number; cy: number }) =>
      ((cx - 68) / 56) ** 2 + ((cy - 72) / 64) ** 2;
    for (const at of [0, 0.25, 0.5, 0.8, 1]) {
      const view = renderDaylight(<SunArcMark sunAt={at} />, mode);
      const sun = view.UNSAFE_getAllByType(Circle)[0]!.props;
      expect(onArch(sun as { cx: number; cy: number })).toBeCloseTo(1, 5);
    }
    const left = renderDaylight(<SunArcMark sunAt={-3} />, mode).UNSAFE_getAllByType(Circle)[0]!
      .props;
    const right = renderDaylight(<SunArcMark sunAt={9} />, mode).UNSAFE_getAllByType(Circle)[0]!
      .props;
    expect(left.cx).toBeCloseTo(12, 5);
    expect(right.cx).toBeCloseTo(124, 5);
  });

  test('the default sun is low on the right, past the apex', () => {
    const view = renderDaylight(<SunArcMark />, mode);
    const sun = view.UNSAFE_getAllByType(Circle)[0]!.props;
    expect(sun.cx).toBeGreaterThan(68);
    expect(sun.cy).toBeGreaterThan(8);
  });
});

describe.each(daylightModes)('StateCard, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('an error is an alert with a danger tile, a refresh icon, copy, one main action and the support line', () => {
    const onAction = jest.fn();
    const view = renderDaylight(
      <StateCard
        title="Today is unavailable"
        body="Today hasn’t loaded yet. Connect and try again. Your plan is safe; nothing was changed."
        actionLabel="Retry Today"
        onAction={onAction}
        referenceText="Support ID: 7f3a-91c2"
        testID="card"
      />,
      mode,
    );
    expect(view.getByTestId('card').props.accessibilityRole).toBe('alert');
    expect(view.getByText('Today is unavailable').props.accessibilityRole).toBe('header');
    expect(view.getByText('Support ID: 7f3a-91c2')).toBeTruthy();
    expect(view.getByTestId('daylight-icon-refresh', { hidden: true })).toBeTruthy();
    const tiles = view.UNSAFE_root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        style(n as never)?.width === 52 &&
        style(n as never)?.backgroundColor === colors.dangerSoft,
    );
    expect(tiles).toHaveLength(1);
    const action = view.getByRole('button', { name: 'Retry Today' });
    expect(style(action).backgroundColor).toBe(colors.accent);
    fireEvent.press(action);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test('a notice is not an alert, has a dusk tile with a clock icon and an outlined action', () => {
    const view = renderDaylight(
      <StateCard
        tone="notice"
        title="Timezone unavailable"
        body="Turn on Set Automatically."
        actionLabel="Try again"
        testID="card"
      />,
      mode,
    );
    expect(view.getByTestId('card').props.accessibilityRole).toBeUndefined();
    expect(view.getByTestId('daylight-icon-clock', { hidden: true })).toBeTruthy();
    const tiles = view.UNSAFE_root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        style(n as never)?.width === 52 &&
        style(n as never)?.backgroundColor === colors.duskSoft,
    );
    expect(tiles).toHaveLength(1);
    expect(style(view.getByRole('button', { name: 'Try again' })).backgroundColor).toBe(
      colors.surface,
    );
  });

  test('the support line is hidden without a reference', () => {
    const view = renderDaylight(<StateCard title="T" body="B" actionLabel="Retry" />, mode);
    expect(view.queryByText(/Support ID/)).toBeNull();
  });

  test('the action variant and icon can be overridden', () => {
    const view = renderDaylight(
      <StateCard title="T" body="B" actionLabel="Go" actionVariant="secondary" icon="wifi" />,
      mode,
    );
    expect(view.getByTestId('daylight-icon-wifi', { hidden: true })).toBeTruthy();
    expect(style(view.getByRole('button', { name: 'Go' })).backgroundColor).toBe(colors.surface);
  });
});

describe.each(daylightModes)('ProgressBar, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('is a progress bar with a name and a spoken value', () => {
    const view = renderDaylight(<ProgressBar value={0.25} accessibilityLabel="Score" />, mode);
    const bar = view.getByRole('progressbar', { name: 'Score' });
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 25, text: '25 percent' });
  });

  test('the spoken value can be replaced', () => {
    const view = renderDaylight(
      <ProgressBar value={0.25} accessibilityLabel="Score" valueText="1 of 4 items done" />,
      mode,
    );
    expect(view.getByRole('progressbar').props.accessibilityValue.text).toBe('1 of 4 items done');
  });

  test('draws a track and an accent fill as wide as the value', () => {
    const view = renderDaylight(
      <ProgressBar value={0.25} accessibilityLabel="Score" testID="bar" />,
      mode,
    );
    expect(style(view.getByTestId('bar'))).toMatchObject({
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.track,
    });
    expect(style(view.getByTestId('progress-bar-fill'))).toMatchObject({
      backgroundColor: colors.accent,
      width: '25%',
    });
  });

  test('clamps out-of-range and non-numbers', () => {
    const over = renderDaylight(<ProgressBar value={3} accessibilityLabel="a" />, mode);
    expect(over.getByRole('progressbar').props.accessibilityValue.now).toBe(100);
    const under = renderDaylight(<ProgressBar value={-1} accessibilityLabel="b" />, mode);
    expect(under.getByRole('progressbar').props.accessibilityValue.now).toBe(0);
    const nan = renderDaylight(<ProgressBar value={Number.NaN} accessibilityLabel="c" />, mode);
    expect(nan.getByRole('progressbar').props.accessibilityValue.now).toBe(0);
  });
});
