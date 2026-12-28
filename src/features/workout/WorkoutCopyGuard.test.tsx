import { render } from '@testing-library/react-native';
import { WorkoutCopyGuard } from './WorkoutCopyGuard';

let mockSession: { status: string; account?: { accountId: string } };
jest.mock('@/features/auth/session', () => ({ useSession: () => mockSession }));
const mockClear = jest.fn();
jest.mock('./data/planCopy', () => ({
  planCopy: { clear: (...args: unknown[]) => mockClear(...args) },
}));
const show = (session: typeof mockSession) => {
  mockClear.mockClear();
  mockSession = session;
  render(<WorkoutCopyGuard />);
  return mockClear.mock.calls;
};
afterEach(() => delete process.env.EXPO_PUBLIC_WORKOUT_ENABLED);

test('the copy of the plan ends with the session', () => {
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'true';
  // Not known yet: the person may still be signed in.
  expect(show({ status: 'restoring' })).toEqual([]);
  expect(show({ status: 'restorationFailed' })).toEqual([]);
  expect(show({ status: 'signedIn', account: { accountId: 'a' } })).toEqual([['a']]);
  expect(show({ status: 'signedOut' })).toEqual([[]]);
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'false';
  expect(show({ status: 'signedIn', account: { accountId: 'a' } })).toEqual([[]]);
});
