import { fireEvent } from '@testing-library/react-native';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { SwitchRow } from './SwitchRow';

describe.each(daylightModes)('SwitchRow, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const flat = (node: { props: { style?: unknown } }) =>
    Object.assign({}, ...[node.props.style].flat(3).filter(Boolean));

  test('is spoken as a switch with its state and hint, at least 58 high', () => {
    const view = renderDaylight(
      <SwitchRow label="Priority" caption="Shown first on Today" value onChange={jest.fn()} />,
      mode,
    );
    const row = view.getByRole('switch', { name: 'Priority' });
    expect(row.props.accessibilityState).toMatchObject({ checked: true, disabled: false });
    expect(row.props.accessibilityHint).toBe('Shown first on Today');
    expect(flat({ props: { style: row.props.style } }).minHeight).toBeGreaterThanOrEqual(58);
    expect(view.getByText('Shown first on Today')).toBeTruthy();
  });

  test('draws a 52 x 32 track, green when on and the muted ring colour when off', () => {
    const on = renderDaylight(<SwitchRow label="Set a time" value onChange={jest.fn()} />, mode);
    const onTrack = flat(on.getByTestId('switch-track', { includeHiddenElements: true }));
    expect(onTrack).toMatchObject({ width: 52, height: 32, backgroundColor: colors.success });
    on.unmount();
    const off = renderDaylight(
      <SwitchRow label="Set a time" value={false} onChange={jest.fn()} />,
      mode,
    );
    const offTrack = flat(off.getByTestId('switch-track', { includeHiddenElements: true }));
    expect(offTrack).toMatchObject({ backgroundColor: colors.circleRing });
  });

  test('toggles on press and does nothing when disabled', () => {
    const onChange = jest.fn();
    const view = renderDaylight(
      <SwitchRow label="Set a time" value={false} onChange={onChange} />,
      mode,
    );
    fireEvent.press(view.getByRole('switch', { name: 'Set a time' }));
    expect(onChange).toHaveBeenCalledWith(true);
    view.unmount();
    const locked = jest.fn();
    const disabled = renderDaylight(
      <SwitchRow label="Set a time" value disabled onChange={locked} />,
      mode,
    );
    fireEvent.press(disabled.getByRole('switch', { name: 'Set a time' }));
    expect(locked).not.toHaveBeenCalled();
    expect(
      disabled.getByRole('switch', { name: 'Set a time' }).props.accessibilityState.disabled,
    ).toBe(true);
  });
});
