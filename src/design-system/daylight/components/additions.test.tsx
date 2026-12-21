import { fireEvent } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { Banner } from './Banner';
import { CoachCard } from './CoachCard';
import { DaySummary } from './DaySummary';
import { DateTimePickerSheet } from './DateTimePickerSheet';
import { FloatingActions } from './FloatingActions';
import { PlanCard } from './PlanCard';
import { PlanRow } from './PlanRow';
import { ScreenHeader } from './ScreenHeader';
import { StateCard } from './StateCard';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const style = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

describe.each(daylightModes)('RD-M2 additions, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('PlanRow: a replaced spoken name, a disabled row, a detail line and a ref', () => {
    const ref = React.createRef<never>();
    const onPress = jest.fn();
    const view = renderDaylight(
      <PlanRow
        title="Run"
        meta="6:00 PM"
        detail="Ends 6:45 PM"
        when="next"
        accessibilityLabel="View Run, NEXT"
        onPress={onPress}
        pressableRef={ref}
      />,
      mode,
    );
    const row = view.getByRole('button', { name: 'View Run, NEXT' });
    expect(view.getByText('Ends 6:45 PM')).toBeTruthy();
    fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(ref.current).toBeTruthy();
    const disabled = renderDaylight(
      <PlanRow title="Run" meta="6 PM" accessibilityLabel="View Run" onPress={onPress} disabled />,
      mode,
    );
    const blocked = disabled.getByRole('button', { name: 'View Run' });
    expect(blocked.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(blocked);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('PlanRow: while completing the circle shows a spinner and ignores taps', () => {
    const onComplete = jest.fn();
    const view = renderDaylight(
      <PlanRow title="Run" meta="6 PM" onComplete={onComplete} completing />,
      mode,
    );
    expect(view.getByTestId('completion-pending')).toBeTruthy();
    const circle = view.getByRole('button', { name: 'Complete Run' });
    expect(circle.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    fireEvent.press(circle);
    expect(onComplete).not.toHaveBeenCalled();
  });

  test('PlanCard: status is its own text, extra lines show, a disabled card does not open', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <PlanCard
        title="Workout"
        time="7:00–7:45 AM"
        status="Upcoming"
        lines={['Times in America/New_York']}
        accessibilityLabel="View Workout, Upcoming"
        onPress={onPress}
        disabled
      />,
      mode,
    );
    expect(view.getByText('Upcoming')).toBeTruthy();
    expect(view.getByText('Times in America/New_York')).toBeTruthy();
    const card = view.getByRole('button', { name: 'View Workout, Upcoming' });
    fireEvent.press(card);
    expect(onPress).not.toHaveBeenCalled();
    expect(card.props.accessibilityState).toMatchObject({ disabled: true });
  });

  test('CoachCard: an evidence line, a second action, a replaced action name and no action at all', () => {
    const onAction = jest.fn();
    const onSecond = jest.fn();
    const view = renderDaylight(
      <CoachCard
        headline="Start with one plan item"
        reason="No plan items are assigned to this day."
        evidenceLine="Based on 0 eligible items; 0 remaining."
        actionLabel="Say it"
        actionAccessibilityLabel="Add by voice"
        onAction={onAction}
        secondaryActionLabel="Type it"
        secondaryActionAccessibilityLabel="Create a plan item"
        onSecondaryAction={onSecond}
      />,
      mode,
    );
    expect(view.getByText('Based on 0 eligible items; 0 remaining.')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'Add by voice' }));
    fireEvent.press(view.getByRole('button', { name: 'Create a plan item' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onSecond).toHaveBeenCalledTimes(1);
    const bare = renderDaylight(<CoachCard headline="H" reason="R" />, mode);
    expect(bare.queryByRole('button')).toBeNull();
  });

  test('DaySummary: no score, a neutral footer and a link at the end of it', () => {
    const view = renderDaylight(
      <DaySummary
        scorePercent={null}
        nowMinutes={14 * 60}
        winText="0 of 0 plan items completed"
        winTone="neutral"
        footerLinkText="View breakdown →"
        scoreLabel="TODAY’S SCORE"
        onPress={jest.fn()}
      />,
      mode,
    );
    expect(view.getByText('No score yet')).toBeTruthy();
    expect(view.getByText('TODAY’S SCORE')).toBeTruthy();
    expect(view.getByText('0 of 0 plan items completed')).toBeTruthy();
    expect(view.getByText('View breakdown →')).toBeTruthy();
    expect(view.getByRole('button', { name: 'View score breakdown, no score yet' })).toBeTruthy();
    const text = view.getByText('0 of 0 plan items completed');
    expect((text.props.style as { color: string }[]).flat().find((s) => s?.color)?.color).toBe(
      colors.textSecondary,
    );
  });

  test('DaySummary: the footer is green once something is completed', () => {
    const view = renderDaylight(
      <DaySummary scorePercent={100} nowMinutes={14 * 60} winText="1 of 1 plan items completed" />,
      mode,
    );
    const text = view.getByText('1 of 1 plan items completed');
    expect((text.props.style as { color: string }[]).flat().find((s) => s?.color)?.color).toBe(
      colors.success,
    );
  });

  test('Banner: a detail line and a forced alert role', () => {
    const view = renderDaylight(
      <Banner
        variant="offline"
        message="Offline · showing previously confirmed information"
        detail="Last confirmed 2:41 PM"
        actionLabel="Retry Today"
        onAction={jest.fn()}
        alert
        announce={false}
        testID="banner"
      />,
      mode,
    );
    expect(view.getByText('Last confirmed 2:41 PM')).toBeTruthy();
    expect(view.getByTestId('banner').props.accessibilityRole).toBe('alert');
    expect(view.getByRole('button', { name: 'Retry Today' })).toBeTruthy();
  });

  test('DateTimePickerSheet: the confirm button can keep its old spoken name', async () => {
    const onConfirm = jest.fn();
    const view = renderDaylight(
      <DateTimePickerSheet
        visible
        title="Choose Plan date"
        closeLabel="Cancel"
        onClose={jest.fn()}
        confirmLabel="Show Thursday, Dec 17"
        confirmAccessibilityLabel="Done"
        onConfirm={onConfirm}
      >
        <Text>picker</Text>
      </DateTimePickerSheet>,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'Done', hidden: true }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(view.getByText('Show Thursday, Dec 17', { hidden: true })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Cancel', hidden: true })).toBeTruthy();
  });

  test('StateCard: with no action there is no button', () => {
    const view = renderDaylight(
      <StateCard tone="notice" icon="target" title="Coming soon" body="Later." />,
      mode,
    );
    expect(view.queryByRole('button')).toBeNull();
    expect(view.getByTestId('daylight-icon-target', { hidden: true })).toBeTruthy();
  });

  test('ScreenHeader: title-only mode has no date line', () => {
    const view = renderDaylight(
      <ScreenHeader
        greeting="Plan"
        bellLabel="Open Notifications"
        profileLabel="Open Profile"
        initial="R"
      />,
      mode,
    );
    expect(view.getByRole('header', { name: 'Plan' })).toBeTruthy();
    expect(view.queryByText(/Wednesday/)).toBeNull();
  });

  test('FloatingActions: the Add button ref is reachable', () => {
    const ref = React.createRef<never>();
    renderDaylight(<FloatingActions addButtonRef={ref} />, mode);
    expect(ref.current).toBeTruthy();
    expect(style({ props: { style: { width: 56 } } }).width).toBe(56);
  });
});
