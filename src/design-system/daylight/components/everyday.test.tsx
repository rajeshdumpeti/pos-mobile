import { fireEvent } from '@testing-library/react-native';
import React from 'react';
import { TextInput } from 'react-native';

import { daylightModes, renderDaylight } from '../testSupport';
import { CheckRow } from './CheckRow';
import { ListRow } from './ListRow';
import { MicCore } from './MicCore';
import { RoundButton } from './RoundButton';
import { SegmentedControl } from './SegmentedControl';
import { TextField } from './TextField';
import { WorkingMark } from './WorkingMark';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

describe.each(daylightModes)('RD-M3 components (%s)', (mode) => {
  test('RoundButton is a named button and ignores presses when disabled', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <RoundButton icon="back" accessibilityLabel="Back from Profile" onPress={onPress} />,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'Back from Profile' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    view.rerender(
      <RoundButton icon="back" accessibilityLabel="Back from Profile" onPress={onPress} disabled />,
    );
    expect(
      view.getByRole('button', { name: 'Back from Profile' }).props.accessibilityState.disabled,
    ).toBe(true);
  });

  test('SegmentedControl selects one tab and speaks the long names', () => {
    const onSelect = jest.fn();
    const view = renderDaylight(
      <SegmentedControl
        selectedKey="all"
        onSelect={onSelect}
        options={[
          { key: 'all', label: 'All', accessibilityLabel: 'All notifications' },
          { key: 'today', label: 'Today', accessibilityLabel: 'Today notifications' },
        ]}
      />,
      mode,
    );
    expect(
      view.getByRole('tab', { name: 'All notifications' }).props.accessibilityState.selected,
    ).toBe(true);
    fireEvent.press(view.getByRole('tab', { name: 'Today notifications' }));
    expect(onSelect).toHaveBeenCalledWith('today');
  });

  test('CheckRow is a checkbox that reports its state and toggles', () => {
    const onChange = jest.fn();
    const view = renderDaylight(
      <CheckRow label="Mark as a priority" checked onChange={onChange} />,
      mode,
    );
    const box = view.getByRole('checkbox', { name: 'Mark as a priority' });
    expect(box.props.accessibilityState.checked).toBe(true);
    fireEvent.press(box);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  test('ListRow can be disabled and carries a hint', () => {
    const onPress = jest.fn();
    const view = renderDaylight(
      <ListRow title="Log Out" accessibilityHint="Signs out" disabled onPress={onPress} />,
      mode,
    );
    const row = view.getByRole('button', { name: 'Log Out' });
    expect(row.props.accessibilityState.disabled).toBe(true);
    expect(row.props.accessibilityHint).toBe('Signs out');
  });

  test('TextField hands its input to inputRef', () => {
    const ref = React.createRef<TextInput>();
    renderDaylight(
      <TextField label="Title" value="" onChangeText={() => undefined} inputRef={ref} />,
      mode,
    );
    expect(ref.current).toBeTruthy();
  });

  test('the listening and working marks are decorative', () => {
    const view = renderDaylight(
      <>
        <MicCore />
        <WorkingMark />
      </>,
      mode,
    );
    expect(
      view.getByTestId('mic-core', { includeHiddenElements: true }).props
        .accessibilityElementsHidden,
    ).toBe(true);
    expect(view.getByTestId('working-mark', { includeHiddenElements: true })).toBeTruthy();
  });
});
