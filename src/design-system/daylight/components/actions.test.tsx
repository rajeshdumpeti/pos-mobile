import { fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { Button } from './Button';
import { Chip } from './Chip';
import { FloatingActions } from './FloatingActions';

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

describe.each(daylightModes)('Button, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('is a labelled button that runs its action', () => {
    const onPress = jest.fn();
    const view = renderDaylight(<Button label="Add to Thursday" onPress={onPress} />, mode);
    const button = view.getByRole('button', { name: 'Add to Thursday' });
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('the four variants use token colors', () => {
    const fills = {
      primary: colors.accent,
      accent: colors.accent,
      secondary: colors.surface,
      text: 'transparent',
    } as const;
    for (const variant of ['primary', 'accent', 'secondary', 'text'] as const) {
      const view = renderDaylight(<Button label={variant} variant={variant} />, mode);
      expect(style(view.getByRole('button')).backgroundColor).toBe(fills[variant]);
      view.unmount();
    }
  });

  test('large is 54 high with a 27 radius; compact is 40 high with a 44 pt touch area', () => {
    const large = renderDaylight(<Button label="Large" />, mode);
    expect(style(large.getByRole('button'))).toMatchObject({ minHeight: 54, borderRadius: 27 });
    const compact = renderDaylight(<Button label="Compact" size="compact" />, mode);
    const node = compact.getByRole('button', { name: 'Compact' });
    expect(style(node)).toMatchObject({ minHeight: 40, borderRadius: 20 });
    expect(node.props.hitSlop).toEqual({ top: 2, bottom: 2 });
  });

  test('disabled is muted, unavailable and ignores presses', () => {
    const onPress = jest.fn();
    const view = renderDaylight(<Button label="Continue" disabled onPress={onPress} />, mode);
    const button = view.getByRole('button', { name: 'Continue' });
    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    expect(style(button).backgroundColor).toBe(colors.surfaceMuted);
  });

  test('loading is busy and ignores presses', () => {
    const onPress = jest.fn();
    const view = renderDaylight(<Button label="Save" loading onPress={onPress} />, mode);
    const button = view.getByRole('button', { name: 'Save' });
    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });

  test('a custom accessibility label and hint replace the visible label for VoiceOver', () => {
    const view = renderDaylight(
      <Button
        label="Add"
        accessibilityLabel="Add plan item to Thursday"
        accessibilityHint="Opens the form"
      />,
      mode,
    );
    const button = view.getByRole('button', { name: 'Add plan item to Thursday' });
    expect(button.props.accessibilityHint).toBe('Opens the form');
  });
});

describe.each(daylightModes)('Chip, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('selected is an ink fill; unselected is surface with a border', () => {
    const selected = renderDaylight(<Chip label="All" selected />, mode);
    expect(style(selected.getByRole('button')).backgroundColor).toBe(colors.ink);
    const plain = renderDaylight(<Chip label="Plan" />, mode);
    expect(style(plain.getByRole('button')).backgroundColor).toBe(colors.surface);
    expect(style(plain.getByRole('button')).borderColor).toBe(colors.border);
  });

  test('radio and checkbox chips report checked; others report selected', () => {
    const radio = renderDaylight(<Chip label="PM" role="radio" selected />, mode);
    expect(radio.getByRole('radio', { name: 'PM' }).props.accessibilityState).toMatchObject({
      checked: true,
    });
    const tab = renderDaylight(<Chip label="Today" role="tab" selected />, mode);
    expect(tab.getByRole('tab', { name: 'Today' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  test('is 40 high with a 44 pt touch area and runs its action', () => {
    const onPress = jest.fn();
    const view = renderDaylight(<Chip label="AM" onPress={onPress} />, mode);
    const chip = view.getByRole('button', { name: 'AM' });
    expect(style(chip)).toMatchObject({ minHeight: 40, minWidth: 44, borderRadius: 999 });
    expect(chip.props.hitSlop).toEqual({ top: 2, bottom: 2 });
    fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('disabled ignores presses', () => {
    const onPress = jest.fn();
    const view = renderDaylight(<Chip label="Later" disabled onPress={onPress} />, mode);
    fireEvent.press(view.getByRole('button', { name: 'Later' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe.each(daylightModes)('FloatingActions, %s', (mode) => {
  const { colors } = tokensFor(mode);

  test('shows Voice (accent) and Add (ink) as 58 pt round buttons', () => {
    const onVoice = jest.fn();
    const onAdd = jest.fn();
    const view = renderDaylight(<FloatingActions onVoice={onVoice} onAdd={onAdd} />, mode);
    const voice = view.getByRole('button', { name: 'Add by voice' });
    const add = view.getByRole('button', { name: 'Add plan item' });
    expect(style(voice)).toMatchObject({
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.accent,
    });
    expect(style(add)).toMatchObject({
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.ink,
    });
    fireEvent.press(voice);
    fireEvent.press(add);
    expect(onVoice).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  test('hides Voice when it is not available and names the date Add adds to', () => {
    const view = renderDaylight(
      <FloatingActions showVoice={false} addLabel="Add plan item to Thursday" />,
      mode,
    );
    expect(view.queryByRole('button', { name: 'Add by voice' })).toBeNull();
    expect(view.getByRole('button', { name: 'Add plan item to Thursday' })).toBeTruthy();
  });
});
