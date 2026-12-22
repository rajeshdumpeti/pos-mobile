import { act, fireEvent } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Text, View } from 'react-native';

import { reduceTransparencyPreference } from '../motion/accessibilityPreferences';
import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { FloatingTabBar } from './FloatingTabBar';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
jest.mock('expo-blur', () => {
  const { View: MockView } = jest.requireActual('react-native');
  return { BlurView: (props: object) => <MockView testID="blur-view" {...props} /> };
});

const tabs = [
  { key: 'today', label: 'Today' },
  { key: 'plan', label: 'Plan' },
  { key: 'focus', label: 'Focus' },
  { key: 'review', label: 'Review' },
] as const;

afterEach(() => {
  jest.clearAllMocks();
  act(() => reduceTransparencyPreference.set(false));
});

describe.each(daylightModes)('FloatingTabBar, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('is a tab list of four tabs with the selected one marked', () => {
    const view = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="plan" onSelect={jest.fn()} />,
      mode,
    );
    expect(view.getByLabelText('Main tabs').props.accessibilityRole).toBe('tablist');
    expect(view.getAllByRole('tab')).toHaveLength(4);
    expect(view.getByRole('tab', { name: 'Plan' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(view.getByRole('tab', { name: 'Today' }).props.accessibilityState).toMatchObject({
      selected: false,
    });
  });

  test('the selected label is strong accent, the others secondary', () => {
    const view = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="today" onSelect={jest.fn()} />,
      mode,
    );
    const color = (label: string) =>
      (view.getByText(label).props.style as { color: string }[]).flat().find((s) => s?.color)
        ?.color;
    expect(color('Today')).toBe(colors.accentStrong);
    expect(color('Review')).toBe(colors.textSecondary);
  });

  test('choosing another tab selects it with a selection haptic; the current tab does nothing', () => {
    const onSelect = jest.fn();
    const view = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="today" onSelect={onSelect} />,
      mode,
    );
    fireEvent.press(view.getByRole('tab', { name: 'Today' }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    fireEvent.press(view.getByRole('tab', { name: 'Focus' }));
    expect(onSelect).toHaveBeenCalledWith('focus');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  test('every tab has a 44 pt touch area', () => {
    const view = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="today" onSelect={jest.fn()} />,
      mode,
    );
    for (const tab of view.getAllByRole('tab')) {
      const flat = Object.assign({}, ...[tab.props.style].flat(2));
      expect(flat.minHeight).toBe(44);
      expect(flat.minWidth).toBe(44);
    }
  });

  test('icons sit above the labels, are decorative, and follow the selected colour', () => {
    const withIcons = [
      { key: 'today', label: 'Today', icon: 'sunrise' },
      { key: 'plan', label: 'Plan', icon: 'cal' },
      { key: 'life', label: 'Life', icon: 'grid' },
      { key: 'review', label: 'Review', icon: 'bars' },
    ] as const;
    const view = renderDaylight(
      <FloatingTabBar tabs={withIcons} selectedKey="plan" onSelect={jest.fn()} />,
      mode,
    );
    // Every tab keeps its visible label and its spoken name.
    for (const tab of withIcons) {
      expect(view.getByText(tab.label)).toBeTruthy();
      expect(view.getByRole('tab', { name: tab.label })).toBeTruthy();
      const icon = view.getByTestId(`daylight-icon-${tab.icon}`, { includeHiddenElements: true });
      expect(icon.props.importantForAccessibility).toBe('no-hide-descendants');
      expect(icon.props.accessible).toBe(false);
      expect(icon.props.width).toBe(22);
    }
    expect(
      view.getByTestId('daylight-icon-cal', { includeHiddenElements: true }).props.stroke,
    ).toBe(colors.accentStrong);
    expect(
      view.getByTestId('daylight-icon-sunrise', { includeHiddenElements: true }).props.stroke,
    ).toBe(colors.textSecondary);
    // Still 44 pt targets.
    for (const tab of view.getAllByRole('tab')) {
      const flat = Object.assign({}, ...[tab.props.style].flat(2));
      expect(flat.minHeight).toBe(44);
      expect(flat.minWidth).toBe(44);
    }
  });

  test('a tab without an icon still renders as before', () => {
    const view = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="today" onSelect={jest.fn()} />,
      mode,
    );
    expect(view.queryByTestId('daylight-icon-sun', { includeHiddenElements: true })).toBeNull();
  });

  test('glass: blur under the glass tint, with the glass border', () => {
    const view = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="today" onSelect={jest.fn()} />,
      mode,
    );
    expect(view.getByTestId('floating-tab-bar-glass')).toBeTruthy();
    expect(view.getByTestId('blur-view').props.tint).toBe(mode);
    const layer = view.getByTestId('floating-tab-bar-glass');
    const flat = Object.assign({}, ...[layer.props.style].flat(2));
    expect(flat.borderColor).toBe(tokensFor(mode).layered.tabBarBorder);
  });

  test('Reduce Transparency swaps glass for a solid surface with no blur', () => {
    act(() => reduceTransparencyPreference.set(true));
    const view = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="today" onSelect={jest.fn()} />,
      mode,
    );
    const layer = view.getByTestId('floating-tab-bar-solid');
    const flat = Object.assign({}, ...[layer.props.style].flat(2));
    expect(flat.backgroundColor).toBe(tokensFor(mode).layered.solidFill);
    expect(flat.borderColor).toBe(colors.border);
    expect(view.queryByTestId('blur-view')).toBeNull();
    expect(view.queryByTestId('floating-tab-bar-glass')).toBeNull();
  });

  test('an optional centre slot sits between tabs, and is absent by default', () => {
    const without = renderDaylight(
      <FloatingTabBar tabs={tabs} selectedKey="today" onSelect={jest.fn()} />,
      mode,
    );
    expect(without.queryByText('centre')).toBeNull();
    const view = renderDaylight(
      <FloatingTabBar
        tabs={tabs}
        selectedKey="today"
        onSelect={jest.fn()}
        center={
          <View>
            <Text>centre</Text>
          </View>
        }
      />,
      mode,
    );
    expect(view.getByText('centre')).toBeTruthy();
    expect(view.getAllByRole('tab')).toHaveLength(4);
  });
});
