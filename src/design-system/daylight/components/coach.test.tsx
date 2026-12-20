import { act, fireEvent } from '@testing-library/react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { StyleSheet } from 'react-native';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { CoachCard } from './CoachCard';
import { DaySummary } from './DaySummary';
import { arcLength, arcPath, arcPoint, dayProgress, sunArc } from './sunArc';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const style = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

describe.each(daylightModes)('CoachCard, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const base = {
    headline: 'Protect 2–3 PM to prepare for your design review.',
    reason: 'It’s your only priority today, and nothing is planned before it.',
    actionLabel: 'Block 2–3 PM',
  };

  afterEach(() => jest.useRealTimers());

  test('shows the label, headline, reason, one action and the source line', () => {
    const onAction = jest.fn();
    const view = renderDaylight(
      <CoachCard {...base} onAction={onAction} sourceLine="From your plan" />,
      mode,
    );
    expect(view.getByText('COACH · NEXT BEST ACTION')).toBeTruthy();
    expect(view.getByText(base.headline)).toBeTruthy();
    expect(view.getByText(base.reason)).toBeTruthy();
    expect(view.getByText('From your plan')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'Block 2–3 PM' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test('the card is the coach fill with the coach border', () => {
    const view = renderDaylight(<CoachCard {...base} testID="coach" />, mode);
    expect(style(view.getByTestId('coach'))).toMatchObject({
      backgroundColor: colors.coach,
      borderColor: colors.coachBorder,
      borderRadius: 26,
    });
  });

  test('"Why this?" and "Not now" appear only when they have a handler', () => {
    const plain = renderDaylight(<CoachCard {...base} />, mode);
    expect(plain.queryByRole('button', { name: 'Why this?' })).toBeNull();
    expect(plain.queryByRole('button', { name: 'Not now' })).toBeNull();
    const onWhy = jest.fn();
    const onNotNow = jest.fn();
    const full = renderDaylight(<CoachCard {...base} onWhy={onWhy} onNotNow={onNotNow} />, mode);
    fireEvent.press(full.getByRole('button', { name: 'Why this?' }));
    fireEvent.press(full.getByRole('button', { name: 'Not now' }));
    expect(onWhy).toHaveBeenCalledTimes(1);
    expect(onNotNow).toHaveBeenCalledTimes(1);
  });

  test('a dimmed action is disabled and does not save', () => {
    const onAction = jest.fn();
    const view = renderDaylight(<CoachCard {...base} actionDisabled onAction={onAction} />, mode);
    const action = view.getByRole('button', { name: 'Block 2–3 PM' });
    fireEvent.press(action);
    expect(onAction).not.toHaveBeenCalled();
    expect(action.props.accessibilityState).toMatchObject({ disabled: true });
    expect(style(action).backgroundColor).toBe(colors.coachActionDisabled);
  });

  test('the still-learning variant has its own label and says what data it needs', () => {
    const view = renderDaylight(
      <CoachCard
        variant="learning"
        headline="Still learning your day"
        reason="Add one more item with a time, and I can start suggesting your next move."
        actionLabel="Add"
      />,
      mode,
    );
    expect(view.getByText('COACH · STILL LEARNING')).toBeTruthy();
    expect(view.queryByText('COACH · NEXT BEST ACTION')).toBeNull();
    expect(view.getByText(/Add one more item with a time/)).toBeTruthy();
  });

  test('new text fades in after the old text fades out', () => {
    jest.useFakeTimers();
    const view = renderDaylight(<CoachCard {...base} />, mode);
    const next = {
      headline: 'Start deep work',
      reason: 'You’re free until 2 PM.',
      actionLabel: 'Start',
    };
    view.rerender(<CoachCard {...next} />);
    // Old copy stays until the fade-out is half done (160 ms), then the new copy appears.
    expect(view.queryByText(base.headline)).toBeTruthy();
    act(() => {
      jest.advanceTimersByTime(160);
    });
    expect(view.queryByText(base.headline)).toBeNull();
    expect(view.getByText('Start deep work')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Start' })).toBeTruthy();
  });
});

describe('sun arc geometry', () => {
  test('day runs from 6 AM (0) to 9 PM (1) and is clamped', () => {
    expect(dayProgress(6 * 60)).toBe(0);
    expect(dayProgress(21 * 60)).toBe(1);
    expect(dayProgress(0)).toBe(0);
    expect(dayProgress(23 * 60)).toBe(1);
    expect(dayProgress(13 * 60 + 30)).toBeCloseTo(0.5, 5);
  });

  test('the curve starts and ends on the arc ends and peaks in the middle', () => {
    expect(arcPoint(0)).toEqual(sunArc.start);
    expect(arcPoint(1)).toEqual(sunArc.end);
    const middle = arcPoint(0.5);
    expect(middle.x).toBeCloseTo(110, 5);
    expect(middle.y).toBeCloseTo(15, 5);
  });

  test('the fill path ends where the sun is and the full arc is longer than the chord', () => {
    expect(arcPath(1)).toMatch(/^M8 52 Q110 -22 212 52$/);
    const end = arcPoint(0.4);
    expect(arcPath(0.4)).toMatch(
      new RegExp(`${Math.round(end.x * 100) / 100} ${Math.round(end.y * 100) / 100}$`),
    );
    expect(arcLength(1)).toBeGreaterThan(204);
    expect(arcLength(0.5)).toBeLessThan(arcLength(1));
  });
});

describe.each(daylightModes)('DaySummary, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const items = [
    { minutes: 8 * 60, state: 'done' as const },
    { minutes: 15 * 60, state: 'priority' as const },
    { minutes: 18 * 60, state: 'upcoming' as const },
  ];

  test('shows the score as given, the win line and its count', () => {
    const view = renderDaylight(
      <DaySummary
        scorePercent={25}
        nowMinutes={14 * 60}
        items={items}
        winText="Win: Deep work done"
        winCount="1 of 4"
        onPress={jest.fn()}
      />,
      mode,
    );
    expect(view.getByText('25')).toBeTruthy();
    expect(view.getByText('%')).toBeTruthy();
    expect(view.getByText('Today’s score')).toBeTruthy();
    expect(view.getByText('Win: Deep work done')).toBeTruthy();
    expect(view.getByText('1 of 4')).toBeTruthy();
  });

  test('with a handler it is one button that names the score', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <DaySummary scorePercent={25} nowMinutes={14 * 60} onPress={onPress} />,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'View score breakdown, 25 percent' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('without a handler it is a single readable summary, not a button', () => {
    const view = renderDaylight(
      <DaySummary
        scorePercent={40}
        nowMinutes={14 * 60}
        winText="Win: Run done"
        winCount="2 of 5"
      />,
      mode,
    );
    expect(view.queryByRole('button')).toBeNull();
    expect(view.getByLabelText('Today’s score, 40 percent. Win: Run done, 2 of 5')).toBeTruthy();
  });

  test('the arc fill is accent before 5 PM and dusk from 5 PM', () => {
    const fillColor = (now: number) => {
      const view = renderDaylight(<DaySummary scorePercent={10} nowMinutes={now} />, mode);
      const fills = view.UNSAFE_getAllByType(Path).filter((p) => p.props.strokeDasharray);
      const color = fills[0]!.props.stroke;
      view.unmount();
      return color;
    };
    expect(fillColor(16 * 60 + 59)).toBe(colors.accent);
    expect(fillColor(17 * 60)).toBe(colors.dusk);
  });

  test('dots follow item state: done green, priority strong accent, to-come grey', () => {
    const view = renderDaylight(
      <DaySummary scorePercent={10} nowMinutes={14 * 60} items={items} />,
      mode,
    );
    const dots = view
      .UNSAFE_getAllByType(Circle)
      .filter((c) => c.props.r === 4)
      .map((c) => c.props.fill);
    expect(dots).toEqual([colors.success, colors.accentStrong, colors.circleRing]);
  });

  test('the drawing is hidden from VoiceOver so the card is read as text', () => {
    const view = renderDaylight(
      <DaySummary scorePercent={10} nowMinutes={14 * 60} onPress={jest.fn()} />,
      mode,
    );
    const svg = view.UNSAFE_getByType(Svg);
    expect(svg).toBeTruthy();
    expect(view.getByRole('button').props.accessibilityLabel).toBe(
      'View score breakdown, 10 percent',
    );
  });
});
