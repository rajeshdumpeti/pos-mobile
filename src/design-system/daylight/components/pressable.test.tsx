import { fireEvent } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { daylightModes, renderDaylight } from '../testSupport';
import { Banner } from './Banner';
import { Button } from './Button';
import { Chip } from './Chip';
import { CoachCard } from './CoachCard';
import { DayPressable } from './DayPressable';
import { DaySummary } from './DaySummary';
import { FloatingActions } from './FloatingActions';
import { FloatingTabBar } from './FloatingTabBar';
import { PlanCard } from './PlanCard';
import { PlanRow } from './PlanRow';
import { DateStrip } from './DateStrip';
import { EmptyState } from './EmptyState';
import { ListRow } from './ListRow';
import { ScreenHeader } from './ScreenHeader';
import { StateCard } from './StateCard';
import { Toast } from './Toast';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-blur', () => {
  const { View } = jest.requireActual('react-native');
  return { BlurView: (props: object) => <View {...props} /> };
});

/**
 * Regression (RD-M1 screenshots): the app compiles JSX through NativeWind, which drops a function
 * passed as Pressable's `style`. The controls then rendered with no fill, border or layout, while
 * the unit tests (which resolve the style themselves) still passed. Every Pressable the Daylight
 * components render must receive a plain style.
 */
describe.each(daylightModes)('no style functions reach Pressable, %s', (mode) => {
  test('every component', () => {
    const view = renderDaylight(
      <>
        <Button label="Button" onPress={jest.fn()} />
        <Chip label="Chip" onPress={jest.fn()} />
        <CoachCard
          headline="Headline"
          reason="Reason"
          actionLabel="Act"
          onAction={jest.fn()}
          onWhy={jest.fn()}
          onNotNow={jest.fn()}
        />
        <DaySummary scorePercent={10} nowMinutes={14 * 60} onPress={jest.fn()} />
        <PlanRow title="Row" meta="Meta" when="now" onComplete={jest.fn()} onPress={jest.fn()} />
        <PlanCard title="Card" time="Anytime" onPress={jest.fn()} />
        <FloatingActions onVoice={jest.fn()} onAdd={jest.fn()} />
        <FloatingTabBar tabs={[{ key: 'a', label: 'A' }]} selectedKey="a" onSelect={jest.fn()} />
        <Banner
          variant="error"
          message="Message"
          actionLabel="Retry"
          onAction={jest.fn()}
          announce={false}
        />
        <Toast visible duration={null} message="Toast" actionLabel="View" onAction={jest.fn()} />
        <ScreenHeader
          dateText="Date"
          greeting="Greeting"
          bellLabel="Bell"
          profileLabel="Profile"
          initial="R"
          onBellPress={jest.fn()}
          onProfilePress={jest.fn()}
        />
        <DateStrip
          days={[{ key: 'a', weekday: 'Wed', day: '16', accessibilityLabel: 'Wednesday' }]}
          selectedKey="a"
          onSelect={jest.fn()}
          onPrevious={jest.fn()}
          onNext={jest.fn()}
        />
        <ListRow title="Row" trailing="chevron" onPress={jest.fn()} />
        <StateCard title="State" body="Body" actionLabel="Retry" onAction={jest.fn()} />
        <EmptyState title="Empty" body="Body" actionLabel="Add" onAction={jest.fn()} />
      </>,
      mode,
    );
    expect(view.getAllByRole('button').length).toBeGreaterThan(18);
    // DayPressable accepts a style function and resolves it; nothing else may carry one.
    const offenders = view.UNSAFE_root.findAll(
      (node) => node.type !== DayPressable && typeof node.props.style === 'function',
    );
    expect(offenders).toHaveLength(0);
  });
});

describe('DayPressable', () => {
  test('hands a plain style down and applies the pressed style while pressed', () => {
    const view = renderDaylight(
      <DayPressable testID="p" style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1, width: 10 })}>
        <Text>x</Text>
      </DayPressable>,
    );
    const flat = () => StyleSheet.flatten(view.getByTestId('p').props.style);
    expect(flat()).toMatchObject({ opacity: 1, width: 10 });
    fireEvent(view.getByTestId('p'), 'pressIn');
    expect(flat()).toMatchObject({ opacity: 0.5 });
    fireEvent(view.getByTestId('p'), 'pressOut');
    expect(flat()).toMatchObject({ opacity: 1 });
  });

  test('passes a plain style through and still reports press events', () => {
    const onPressIn = jest.fn();
    const onPress = jest.fn();
    const view = renderDaylight(
      <DayPressable testID="p" style={{ width: 4 }} onPressIn={onPressIn} onPress={onPress}>
        <Text>x</Text>
      </DayPressable>,
    );
    fireEvent(view.getByTestId('p'), 'pressIn');
    fireEvent.press(view.getByTestId('p'));
    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(StyleSheet.flatten(view.getByTestId('p').props.style)).toMatchObject({ width: 4 });
  });
});
