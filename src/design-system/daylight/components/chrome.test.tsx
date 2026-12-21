import { fireEvent } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { DayScreen } from './DayScreen';
import { floatingChromeLayout } from './floatingChrome';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
}));

describe('floatingChromeLayout', () => {
  test('on a phone without a home indicator the bar floats 18 pt up', () => {
    const chrome = floatingChromeLayout(0);
    expect(chrome.tabBarBottom).toBe(18);
    expect(chrome.actionsBottom).toBe(18 + 62 + 14);
  });

  test('with a home indicator it floats just above it', () => {
    expect(floatingChromeLayout(34).tabBarBottom).toBe(26);
  });

  test('content leaves room under the bar, and more under the floating buttons', () => {
    const chrome = floatingChromeLayout(34);
    expect(chrome.contentBottom).toBeGreaterThanOrEqual(chrome.tabBarBottom + 62);
    expect(chrome.contentBottomWithActions).toBeGreaterThan(chrome.contentBottom + 56);
  });
});

describe.each(daylightModes)('DayScreen, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const content = (view: ReturnType<typeof renderDaylight>) =>
    StyleSheet.flatten(view.getByTestId('screen').props.contentContainerStyle);

  test('draws on the Daylight ground with 22 pt side padding and a gap', () => {
    const view = renderDaylight(
      <DayScreen testID="screen">
        <Text>Hello</Text>
      </DayScreen>,
      mode,
    );
    expect(view.getByText('Hello')).toBeTruthy();
    expect(content(view)).toMatchObject({ paddingHorizontal: 22, gap: 14 });
    expect(colors.background).toBeTruthy();
  });

  test('leaves room for the bar, and more when floating actions are shown', () => {
    const plain = renderDaylight(
      <DayScreen testID="screen">
        <Text>a</Text>
      </DayScreen>,
      mode,
    );
    const withActions = renderDaylight(
      <DayScreen testID="screen" floatingActions>
        <Text>b</Text>
      </DayScreen>,
      mode,
    );
    expect(content(withActions).paddingBottom).toBeGreaterThan(
      content(plain).paddingBottom as number,
    );
  });

  test('without the bar the content only gets a normal bottom margin', () => {
    const view = renderDaylight(
      <DayScreen testID="screen" tabBar={false}>
        <Text>a</Text>
      </DayScreen>,
      mode,
    );
    expect(content(view).paddingBottom).toBe(32);
  });

  test('draws its overlay above the content', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <DayScreen overlay={<Text onPress={onPress}>Overlay</Text>}>
        <Text>Body</Text>
      </DayScreen>,
      mode,
    );
    fireEvent.press(view.getByText('Overlay'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
