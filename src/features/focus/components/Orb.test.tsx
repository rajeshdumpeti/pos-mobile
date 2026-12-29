import { render } from '@testing-library/react-native';
import { ThemeProvider } from '@/design-system/theme';
import { Orb, type Breath } from './Orb';

let mockReduced = false;
jest.mock('@/design-system/daylight', () => ({
  ...jest.requireActual('@/design-system/daylight'),
  useReducedMotion: () => mockReduced,
}));

test.each([false, true])('the ball draws in every state (Reduce Motion: %s)', (reduced) => {
  mockReduced = reduced;
  for (const breath of ['still', 'calm', 'slow'] as Breath[])
    for (const fill of [0, 0.5, 1]) {
      const view = render(
        <ThemeProvider preference="light">
          <Orb size={240} fill={fill} ring={breath !== 'slow'} breath={breath} moment={1} />
        </ThemeProvider>,
      );
      const orb = view.getByTestId('focus-orb', { includeHiddenElements: true });
      // Only a picture: nothing to touch and nothing for a screen reader.
      expect(orb.props).toMatchObject({ pointerEvents: 'none', accessibilityElementsHidden: true });
      expect(view.queryAllByRole('button')).toHaveLength(0);
      view.unmount();
    }
});
