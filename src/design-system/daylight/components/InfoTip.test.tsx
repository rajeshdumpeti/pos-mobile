import type { ReactElement } from 'react';
import { fireEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { InfoTip } from './InfoTip';
import { SwitchRow } from './SwitchRow';

const text = 'You earn these points when you do the habit.';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const render = (ui: ReactElement, mode: (typeof daylightModes)[number]) =>
  renderDaylight(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>, mode);

describe.each(daylightModes)('InfoTip, %s', (mode) => {
  const { colors } = tokensFor(mode);
  const flat = (node: { props: { style?: unknown } }) =>
    Object.assign({}, ...[node.props.style].flat(3).filter(Boolean));

  test('opens on a tap and closes on a tap on the bubble or outside it', () => {
    const view = render(<InfoTip about="Points a day" text={text} />, mode);
    expect(view.queryByText(text)).toBeNull();
    for (const target of ['info-tip', 'info-tip-backdrop']) {
      fireEvent.press(view.getByRole('button', { name: 'About Points a day' }));
      expect(view.getByText(text)).toBeTruthy();
      expect(flat(view.getByTestId('info-tip')).backgroundColor).toBe(colors.ink);
      fireEvent.press(view.getByTestId(target, { includeHiddenElements: true }));
      expect(view.queryByText(text)).toBeNull();
    }
  });

  test('is a 44 point target and VoiceOver reads the words of the open tip', () => {
    const view = render(<InfoTip about="Points a day" text={text} />, mode);
    const button = view.getByRole('button', { name: 'About Points a day' });
    expect(20 + button.props.hitSlop * 2).toBeGreaterThanOrEqual(44);
    fireEvent.press(button);
    expect(view.getByRole('button', { name: text }).props.accessibilityHint).toBe(
      'Closes this tip',
    );
  });

  test('beside a switch, the tip does not turn the switch and the words still do', () => {
    const onChange = jest.fn();
    const view = render(
      <SwitchRow
        label="Evening reminder"
        caption="One notification"
        info={text}
        value={false}
        onChange={onChange}
      />,
      mode,
    );
    fireEvent.press(view.getByRole('button', { name: 'About Evening reminder' }));
    expect(view.getByText(text)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(view.getByTestId('info-tip'));
    fireEvent.press(view.getByText('Evening reminder', { includeHiddenElements: true }));
    fireEvent.press(view.getByRole('switch', { name: 'Evening reminder' }));
    expect(onChange.mock.calls).toEqual([[true], [true]]);
  });
});
