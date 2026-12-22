import { act, fireEvent } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { reduceTransparencyPreference } from '../motion/accessibilityPreferences';
import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { CoachCard } from './CoachCard';
import { DaySummary } from './DaySummary';
import { DayText } from './DayText';
import { EmptyState } from './EmptyState';
import { BottomSheet } from './BottomSheet';
import { DayScreen } from './DayScreen';
import { GlassBackground } from './GlassBackground';
import { GlassFieldProvider, ModalGlassField } from './GlassField';
import { GlassCard } from './GlassCard';
import { PlanRow } from './PlanRow';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-blur', () => {
  const { View: MockView } = jest.requireActual('react-native');
  return { BlurView: (props: object) => <MockView testID="blur-view" {...props} /> };
});

afterEach(() => act(() => reduceTransparencyPreference.set(false)));

describe.each(daylightModes)('Layered Glass components, %s', (mode) => {
  const { layered } = tokensFor(mode);

  test('GlassCard draws a blur and holds its children', () => {
    const view = renderDaylight(
      <GlassCard>
        <Text>inside</Text>
      </GlassCard>,
      mode,
    );
    expect(view.getByText('inside')).toBeTruthy();
    expect(view.getByTestId('glass-card-blur')).toBeTruthy();
    expect(view.getByTestId('blur-view').props.tint).toBe(layered.blurTint);
  });

  test('GlassCard becomes a solid fill with Reduce Transparency', () => {
    act(() => reduceTransparencyPreference.set(true));
    const view = renderDaylight(
      <GlassCard testID="card">
        <Text>inside</Text>
      </GlassCard>,
      mode,
    );
    expect(view.queryByTestId('blur-view')).toBeNull();
    expect(view.getByTestId('glass-card-solid')).toBeTruthy();
    const flat = Object.assign({}, ...[view.getByTestId('card').props.style].flat(2));
    expect(flat.backgroundColor).toBe(layered.solidFill);
  });

  test('GlassBackground is decoration: hidden from VoiceOver and for each time of day', () => {
    for (const timeOfDay of ['morning', 'afternoon', 'evening'] as const) {
      const view = renderDaylight(
        <GlassBackground timeOfDay={timeOfDay} headerCenter={{ x: 340, y: 60 }} />,
        mode,
      );
      const node = view.getByTestId('glass-background', { includeHiddenElements: true });
      expect(node.props.accessibilityElementsHidden).toBe(true);
      view.unmount();
    }
  });

  test('large headings stop at 2x, body text does not', () => {
    const view = renderDaylight(
      <>
        <DayText variant="title">Title</DayText>
        <DayText variant="display">Display</DayText>
        <DayText variant="metric">Metric</DayText>
        <DayText variant="body">Body</DayText>
      </>,
      mode,
    );
    expect(view.getByText('Title').props.maxFontSizeMultiplier).toBe(2);
    expect(view.getByText('Display').props.maxFontSizeMultiplier).toBe(2);
    expect(view.getByText('Metric').props.maxFontSizeMultiplier).toBe(2);
    expect(view.getByText('Body').props.maxFontSizeMultiplier).toBeUndefined();
  });

  test('the glass Coach card keeps its words and buttons', () => {
    const onAction = jest.fn();
    const view = renderDaylight(
      <CoachCard
        glass
        label="NEXT BEST ACTION"
        headline="Plan your day"
        reason="Nothing is planned yet."
        actionLabel="Create a plan item"
        onAction={onAction}
        testID="coach"
      />,
      mode,
    );
    expect(view.getByText('Plan your day')).toBeTruthy();
    expect(view.getByText('NEXT BEST ACTION')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'Create a plan item' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('coach')).toBeTruthy();
  });

  test('the glass score card keeps its spoken name and opens the breakdown', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <DaySummary
        glass
        scorePercent={100}
        nowMinutes={13 * 60}
        winText="3 of 3 plan items completed"
        footerLinkText="View breakdown →"
        onPress={onPress}
      />,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'View score breakdown, 100 percent' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(view.getByText('100')).toBeTruthy();
  });

  test('the NOW row has an accent bar and no plate; other rows have no bar', () => {
    const now = renderDaylight(
      <PlanRow glass title="Design review" meta="3:00 PM" when="now" />,
      mode,
    );
    expect(now.getByTestId('plan-row-now-bar', { includeHiddenElements: true })).toBeTruthy();
    expect(now.queryByTestId('plan-row-raised')).toBeNull();
    expect(now.queryByTestId('glass-card-blur')).toBeNull();
    expect(now.queryByTestId('glass-card-solid')).toBeNull();
    now.unmount();
    const next = renderDaylight(<PlanRow glass title="Run" meta="6:00 PM" when="next" />, mode);
    expect(next.queryByTestId('plan-row-now-bar', { includeHiddenElements: true })).toBeNull();
    next.unmount();
    const done = renderDaylight(
      <PlanRow glass done title="Run" meta="Completed at 6:00 PM" when="now" />,
      mode,
    );
    expect(done.queryByTestId('plan-row-now-bar', { includeHiddenElements: true })).toBeNull();
  });

  test('a NOW row has the same divider as any glass row and keeps its 44 pt targets', () => {
    const view = renderDaylight(
      <PlanRow
        glass
        testID="now-row"
        title="Design review"
        meta="3:00 PM"
        when="now"
        onComplete={() => undefined}
        onPress={() => undefined}
      />,
      mode,
    );
    const flat = (node: { props: { style?: unknown } }) =>
      Object.assign({}, ...[node.props.style].flat(3).filter(Boolean));
    const row = flat(view.getByTestId('now-row'));
    expect(row.borderBottomWidth).toBe(1);
    expect(row.borderBottomColor).toBe(layered.divider);
    expect(row.paddingVertical).toBe(4);
    expect(view.getByRole('button', { name: 'Complete Design review' })).toBeTruthy();
  });

  test('a starred row shows a decorative star chip, and only while it is open', () => {
    const view = renderDaylight(
      <PlanRow glass starred priority title="Design review" meta="3:00 PM" when="next" />,
      mode,
    );
    const star = view.getByTestId('plan-row-star', { includeHiddenElements: true });
    expect(star.props.importantForAccessibility).toBe('no-hide-descendants');
    view.unmount();
    const plain = renderDaylight(<PlanRow glass title="Run" meta="6:00 PM" when="next" />, mode);
    expect(plain.queryByTestId('plan-row-star', { includeHiddenElements: true })).toBeNull();
    plain.unmount();
    const done = renderDaylight(<PlanRow glass starred done title="Run" meta="Done" />, mode);
    expect(done.queryByTestId('plan-row-star', { includeHiddenElements: true })).toBeNull();
  });

  test('the glass empty state keeps its title, body and actions', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <EmptyState
        glass
        title="Nothing scheduled next"
        body="Your day is clear for now."
        primaryAction={{ label: 'Type it', accessibilityLabel: 'Create a plan item', onPress }}
      />,
      mode,
    );
    expect(view.getByText('Nothing scheduled next')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'Create a plan item' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

const safe = (node: React.ReactNode) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, right: 0, bottom: 34, left: 0 },
    }}
  >
    {node}
  </SafeAreaProvider>
);

describe.each(daylightModes)('RD-M7 shared field, %s', (mode) => {
  const { layered } = tokensFor(mode);

  test('the provider draws the field once behind its children', () => {
    const view = renderDaylight(
      <GlassFieldProvider>
        <Text>screen</Text>
      </GlassFieldProvider>,
      mode,
    );
    expect(view.getByText('screen')).toBeTruthy();
    expect(view.getAllByTestId('glass-background', { includeHiddenElements: true })).toHaveLength(
      1,
    );
  });

  test('a native modal draws its own copy of the field over an opaque base', () => {
    const view = renderDaylight(
      <ModalGlassField>
        <Text>modal</Text>
      </ModalGlassField>,
      mode,
    );
    expect(view.getByText('modal')).toBeTruthy();
    const field = view.getByTestId('glass-background', { includeHiddenElements: true });
    const flat = Object.assign({}, ...[field.props.style].flat(3).filter(Boolean));
    expect(flat.backgroundColor).toBe(layered.pageBase);
  });

  test('a screen is transparent and only draws the header ornament when asked', () => {
    const plain = renderDaylight(safe(<DayScreen testID="plain">{null}</DayScreen>), mode);
    expect(plain.queryByTestId('glass-ornament', { includeHiddenElements: true })).toBeNull();
    expect(plain.queryByTestId('glass-background', { includeHiddenElements: true })).toBeNull();
    const withHeader = renderDaylight(safe(<DayScreen headerOrnament>{null}</DayScreen>), mode);
    expect(withHeader.getByTestId('glass-ornament', { includeHiddenElements: true })).toBeTruthy();
  });

  test('the glass bottom sheet blurs, and is solid with Reduce Transparency', () => {
    const view = renderDaylight(
      safe(
        <BottomSheet visible accessibilityLabel="Example" glass>
          <Text>sheet</Text>
        </BottomSheet>,
      ),
      mode,
    );
    expect(view.getByText('sheet')).toBeTruthy();
    expect(view.getByTestId('bottom-sheet-blur', { includeHiddenElements: true })).toBeTruthy();
    view.unmount();
    act(() => reduceTransparencyPreference.set(true));
    const solid = renderDaylight(
      safe(
        <BottomSheet visible accessibilityLabel="Example" glass>
          <Text>sheet</Text>
        </BottomSheet>,
      ),
      mode,
    );
    expect(solid.queryByTestId('bottom-sheet-blur', { includeHiddenElements: true })).toBeNull();
  });

  test('a sheet without the glass option is unchanged', () => {
    const view = renderDaylight(
      safe(
        <BottomSheet visible accessibilityLabel="Example">
          <Text>sheet</Text>
        </BottomSheet>,
      ),
      mode,
    );
    expect(view.queryByTestId('bottom-sheet-blur', { includeHiddenElements: true })).toBeNull();
  });
});
