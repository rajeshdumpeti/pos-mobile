import { act, fireEvent } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, StyleSheet, Text, TextInput } from 'react-native';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { DateStrip, type DateStripDay } from './DateStrip';
import { DateTimePickerSheet } from './DateTimePickerSheet';
import { TextField } from './TextField';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const style = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

let announce: jest.SpyInstance;
beforeEach(() => {
  announce = jest
    .spyOn(AccessibilityInfo, 'announceForAccessibility')
    .mockImplementation(() => undefined);
});
afterEach(() => announce.mockRestore());

describe.each(daylightModes)('TextField, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const field = (view: ReturnType<typeof renderDaylight>) => view.UNSAFE_getByType(TextInput);

  test('shows its label above the field and names the field for VoiceOver', () => {
    const view = renderDaylight(
      <TextField label="Title" value="Client call" onChangeText={jest.fn()} />,
      mode,
    );
    expect(view.getByText('Title')).toBeTruthy();
    expect(view.getByLabelText('Title')).toBeTruthy();
    expect(view.getByDisplayValue('Client call')).toBeTruthy();
  });

  test('at rest the border is 1 pt in the input border color on the surface fill', () => {
    const view = renderDaylight(
      <TextField label="Title" value="" onChangeText={jest.fn()} />,
      mode,
    );
    expect(style(field(view))).toMatchObject({
      borderWidth: 1,
      borderColor: colors.fieldBorder,
      backgroundColor: colors.surface,
      minHeight: 54,
      borderRadius: 16,
    });
  });

  test('focus draws the 2 pt sunrise ring and blur removes it', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const view = renderDaylight(
      <TextField
        label="Title"
        value=""
        onChangeText={jest.fn()}
        onFocus={onFocus}
        onBlur={onBlur}
      />,
      mode,
    );
    fireEvent(field(view), 'focus');
    expect(style(field(view))).toMatchObject({ borderWidth: 2, borderColor: colors.accent });
    expect(onFocus).toHaveBeenCalledTimes(1);
    fireEvent(field(view), 'blur');
    expect(style(field(view))).toMatchObject({ borderWidth: 1, borderColor: colors.fieldBorder });
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  test('an error draws a 2 pt danger ring and shows its message under the field', () => {
    const view = renderDaylight(
      <TextField label="Title" value="" onChangeText={jest.fn()} error="Add a title." />,
      mode,
    );
    expect(style(field(view))).toMatchObject({ borderWidth: 2, borderColor: colors.danger });
    const message = view.getByText('Add a title.');
    expect((message.props.style as { color: string }[]).flat().find((s) => s?.color)?.color).toBe(
      colors.danger,
    );
    expect(view.getByRole('alert')).toBeTruthy();
  });

  test('an error ring wins over focus, and the message is the hint and is announced', () => {
    const view = renderDaylight(
      <TextField label="Title" value="" onChangeText={jest.fn()} error="Add a title." />,
      mode,
    );
    fireEvent(field(view), 'focus');
    expect(style(field(view)).borderColor).toBe(colors.danger);
    expect(field(view).props.accessibilityHint).toBe('Add a title.');
    expect(announce).toHaveBeenCalledWith('Add a title.');
  });

  test('without an error there is no message, no hint and no announcement', () => {
    const view = renderDaylight(
      <TextField label="Title" value="" onChangeText={jest.fn()} />,
      mode,
    );
    expect(view.queryByRole('alert')).toBeNull();
    expect(field(view).props.accessibilityHint).toBeUndefined();
    expect(announce).not.toHaveBeenCalled();
  });

  test('typing reports the text, and the cursor and placeholder use tokens', () => {
    const onChangeText = jest.fn();
    const view = renderDaylight(
      <TextField label="Title" value="" placeholder="What is it?" onChangeText={onChangeText} />,
      mode,
    );
    fireEvent.changeText(view.getByLabelText('Title'), 'Run');
    expect(onChangeText).toHaveBeenCalledWith('Run');
    expect(field(view).props.selectionColor).toBe(colors.accent);
    expect(field(view).props.placeholderTextColor).toBe(colors.textTertiary);
  });

  test('a disabled field cannot be edited', () => {
    const view = renderDaylight(
      <TextField label="Title" value="x" onChangeText={jest.fn()} editable={false} />,
      mode,
    );
    expect(field(view).props.editable).toBe(false);
  });
});

const days: DateStripDay[] = [
  { key: '16', weekday: 'Wed', day: '16', accessibilityLabel: 'Wednesday, December 16' },
  { key: '17', weekday: 'Thu', day: '17', accessibilityLabel: 'Thursday, December 17' },
  {
    key: '18',
    weekday: 'Fri',
    day: '18',
    hasItems: true,
    accessibilityLabel: 'Friday, December 18, 1 item',
  },
  { key: '19', weekday: 'Sat', day: '19', accessibilityLabel: 'Saturday, December 19' },
  { key: '20', weekday: 'Sun', day: '20', accessibilityLabel: 'Sunday, December 20' },
];

let mockFontScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}));
const mockScale = (fontScale: number) => {
  mockFontScale = fontScale;
};

describe.each(daylightModes)('DateStrip, %s', (mode) => {
  const { colors } = tokensFor(mode);
  beforeEach(() => {
    mockScale(1);
  });
  const strip = (selectedKey = '17', handlers = {}) => (
    <DateStrip
      days={days}
      selectedKey={selectedKey}
      onSelect={jest.fn()}
      onPrevious={jest.fn()}
      onNext={jest.fn()}
      {...handlers}
    />
  );

  test('shows five days with capitalised weekdays and day numbers', () => {
    const view = renderDaylight(strip(), mode);
    for (const text of ['WED', 'THU', 'FRI', 'SAT', 'SUN', '16', '17', '18', '19', '20']) {
      expect(view.getByText(text)).toBeTruthy();
    }
  });

  test('the selected day is an ink tile with on-ink text; the others are plain', () => {
    const view = renderDaylight(strip('17'), mode);
    const selected = view.getByRole('button', { name: 'Thursday, December 17' });
    expect(style(selected).backgroundColor).toBe(colors.ink);
    expect(selected.props.accessibilityState).toMatchObject({ selected: true });
    const other = view.getByRole('button', { name: 'Wednesday, December 16' });
    expect(style(other).backgroundColor).toBe('transparent');
    expect(other.props.accessibilityState).toMatchObject({ selected: false });
  });

  test('choosing a day reports its key', () => {
    const onSelect = jest.fn();
    const view = renderDaylight(strip('17', { onSelect }), mode);
    fireEvent.press(view.getByRole('button', { name: 'Saturday, December 19' }));
    expect(onSelect).toHaveBeenCalledWith('19');
  });

  test('previous and next are 44 pt buttons with names', () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    const view = renderDaylight(strip('17', { onPrevious, onNext }), mode);
    const previous = view.getByRole('button', { name: 'Previous day' });
    const next = view.getByRole('button', { name: 'Next day' });
    expect(style(previous)).toMatchObject({ width: 44, height: 44 });
    expect(style(next)).toMatchObject({ width: 44, height: 44 });
    fireEvent.press(previous);
    fireEvent.press(next);
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  test('every day is at least 44 pt tall and only days with items get an accent dot', () => {
    const view = renderDaylight(strip(), mode);
    for (const day of days) {
      expect(
        style(view.getByRole('button', { name: day.accessibilityLabel })).minHeight,
      ).toBeGreaterThanOrEqual(44);
    }
    const dots = view.UNSAFE_root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        style(n as never)?.backgroundColor === colors.accent &&
        style(n as never)?.width === 6,
    );
    expect(dots).toHaveLength(1);
  });

  test('previous and next labels can be replaced', () => {
    const view = renderDaylight(
      <DateStrip
        days={days}
        selectedKey="17"
        onSelect={jest.fn()}
        onPrevious={jest.fn()}
        onNext={jest.fn()}
        previousLabel="Earlier day"
        nextLabel="Later day"
      />,
      mode,
    );
    expect(view.getByRole('button', { name: 'Earlier day' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Later day' })).toBeTruthy();
  });
});

describe('DateStrip with large text', () => {
  const strip = () => (
    <DateStrip
      days={days}
      selectedKey="18"
      onSelect={jest.fn()}
      onPrevious={jest.fn()}
      onNext={jest.fn()}
    />
  );
  afterEach(() => mockScale(1));

  test.each([
    [1, 5],
    [1.3, 5],
    [1.8, 3],
    [3.1, 1],
  ])('at %sx text it shows %s days and keeps the chosen one', (scale, count) => {
    mockScale(scale);
    const view = renderDaylight(strip());
    expect(view.getAllByRole('button').length - 2).toBe(count);
    expect(view.getByRole('button', { name: 'Friday, December 18, 1 item' })).toBeTruthy();
  });
});

describe.each(daylightModes)('DateTimePickerSheet, %s', (mode) => {
  async function open(props: Partial<React.ComponentProps<typeof DateTimePickerSheet>> = {}) {
    const onClose = jest.fn();
    const onConfirm = jest.fn();
    const view = renderDaylight(
      <DateTimePickerSheet
        visible
        title="Choose Plan date"
        onClose={onClose}
        confirmLabel="Show Thursday, Dec 17"
        onConfirm={onConfirm}
        {...props}
      >
        <Text>native picker</Text>
      </DateTimePickerSheet>,
      mode,
    );
    await act(async () => undefined);
    return { view, onClose, onConfirm };
  }

  test('wraps the picker in a Daylight sheet with a title, close button and one confirm button', async () => {
    const { view } = await open();
    expect(view.getByText('Choose Plan date', { hidden: true })).toBeTruthy();
    expect(view.getByText('native picker', { hidden: true })).toBeTruthy();
    expect(view.getByTestId('bottom-sheet-grab-handle', { hidden: true })).toBeTruthy();
    const sheet = view.getByLabelText('Choose Plan date', { hidden: true });
    expect(style(sheet)).toMatchObject({ borderTopLeftRadius: 28, borderTopRightRadius: 28 });
  });

  test('the close button is a labelled 44 pt round button that closes', async () => {
    const { view, onClose } = await open();
    const close = view.getByRole('button', { name: 'Close', hidden: true });
    expect(style(close)).toMatchObject({
      width: 44,
      height: 44,
      backgroundColor: tokensFor(mode).colors.surfaceMuted,
    });
    fireEvent.press(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('the confirm button names the outcome and confirms', async () => {
    const { view, onConfirm } = await open();
    fireEvent.press(view.getByRole('button', { name: 'Show Thursday, Dec 17', hidden: true }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('renders nothing while hidden', async () => {
    const { view } = await open({ visible: false });
    expect(view.queryByText('Choose Plan date', { hidden: true })).toBeNull();
  });
});
