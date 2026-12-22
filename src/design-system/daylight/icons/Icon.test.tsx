import Svg from 'react-native-svg';

import { daylightModes, renderDaylight, tokensFor } from '../testSupport';
import { Icon } from './Icon';
import { daylightIconNames, iconShapes } from './iconShapes';

test('the set has the 26 Pro icons plus the chevron-down used by "Done today" and the Review tab check-circle', () => {
  expect(daylightIconNames).toHaveLength(38);
  for (const name of [
    'bell',
    'mic',
    'plus',
    'sun',
    'moon',
    'check',
    'chev',
    'back',
    'close',
    'cal',
    'clock',
    'flag',
    'edit',
    'eye',
    'lock',
    'mail',
    'user',
    'shield',
    'wifi',
    'alert',
    'refresh',
    'doc',
    'out',
    'target',
    'grid',
    'heart',
  ]) {
    expect(daylightIconNames).toContain(name);
  }
});

test('every icon has at least one shape', () => {
  for (const name of daylightIconNames) expect(iconShapes[name].length).toBeGreaterThan(0);
});

describe.each(daylightModes)('Icon, %s', (mode) => {
  test('every icon renders on a 24 pt grid with 1.9 strokes and round caps', () => {
    for (const name of daylightIconNames) {
      const view = renderDaylight(<Icon name={name} />, mode);
      const svg = view.UNSAFE_getByType(Svg);
      expect(svg.props).toMatchObject({
        width: 22,
        height: 22,
        viewBox: '0 0 24 24',
        strokeWidth: 1.9,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      });
      view.unmount();
    }
  });

  test('takes its color from a token', () => {
    const { colors } = tokensFor(mode);
    const view = renderDaylight(<Icon name="sun" color="accent" />, mode);
    expect(view.UNSAFE_getByType(Svg).props.stroke).toBe(colors.accent);
  });

  test('is hidden from VoiceOver unless it stands alone with a label', () => {
    const decorative = renderDaylight(<Icon name="bell" />, mode);
    expect(decorative.UNSAFE_getByType(Svg).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    const standalone = renderDaylight(<Icon name="alert" accessibilityLabel="Warning" />, mode);
    const props = standalone.UNSAFE_getByType(Svg).props;
    expect(props).toMatchObject({
      accessible: true,
      accessibilityLabel: 'Warning',
      accessibilityRole: 'image',
    });
  });
});
