import { act, render, screen } from '@testing-library/react-native';
import { morningPicture, pickPicture } from '../../logic/picture';
import { FocusSky } from './FocusSky';
import { skyFor } from './geometry';

let mockReduced = false;
jest.mock('@/design-system/daylight', () => ({
  ...jest.requireActual('@/design-system/daylight'),
  useReducedMotion: () => mockReduced,
}));

const sky = skyFor(390, 844);
const show = (stars: number, over = {}) => {
  const { night, lengths } = pickPicture(25, null, 0);
  return <FocusSky sky={sky} night={night} lengths={lengths} minutes={stars} {...over} />;
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test.each([false, true])('the picture draws in every state (Reduce Motion: %s)', (reduced) => {
  mockReduced = reduced;
  const view = render(show(0, { picking: true, breath: 'calm' }));
  view.rerender(show(0, { breath: 'calm' }));
  // A minute passes, a round ends, the break breathes, and the stars go home.
  view.rerender(show(1, { breath: 'calm', angle: 10 }));
  view.rerender(show(25, { celebrate: 1, big: true }));
  view.rerender(show(25, { night: 0.5, breath: 'slow', lengths: [1, 0.4, 0] }));
  view.rerender(show(25, { ...morningPicture(25), gather: true, dimmed: true }));
  act(() => void jest.advanceTimersByTime(2_000));
  view.unmount();
});
test('it is only a picture: nothing to touch and nothing for a screen reader', () => {
  render(show(3));
  const picture = screen.getByTestId('focus-sky', { includeHiddenElements: true });
  expect(picture.props).toMatchObject({
    pointerEvents: 'none',
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  });
});
