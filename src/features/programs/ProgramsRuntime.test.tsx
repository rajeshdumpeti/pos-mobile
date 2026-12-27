import { act, render } from '@testing-library/react-native';
import { ProgramsRuntime } from './ProgramsRuntime';
import { overviewFixture } from './testFixtures';
import type { ProgramsOverview } from './types';

let mockState: { overview?: ProgramsOverview; off: boolean };
jest.mock('./data/usePrograms', () => ({
  useProgramsFreshness: jest.fn(),
  useProgramsOverview: () => mockState,
}));
const mockReconcile = jest.fn().mockResolvedValue(undefined);
jest.mock('@/features/reminders/appEngine', () => ({
  getAppReminderEngine: () => ({ reconcile: mockReconcile }),
}));
jest.mock('expo-router', () => ({ usePathname: () => '/' }));
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));

const run = async () => {
  render(<ProgramsRuntime />);
  await act(async () => undefined);
};
const counts = () => mockReconcile.mock.calls.map(([type, , wanted]) => [type, wanted.length > 0]);

beforeEach(() => {
  mockReconcile.mockClear();
  jest.useFakeTimers({ now: new Date('2027-01-18T19:00:00Z') });
  process.env.EXPO_PUBLIC_PROGRAMS_ENABLED = 'true';
  process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
  mockState = { overview: overviewFixture(), off: false };
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_PROGRAMS_ENABLED;
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
});

it('sets habit and check-in reminders from the confirmed program', async () => {
  await run();
  expect(counts()).toEqual([
    ['programs.habit', true],
    ['programs.check_in', true],
  ]);
});

it.each([
  [
    'there is no program',
    () => (mockState = { overview: overviewFixture({ current: null }), off: false }),
  ],
  ['the server switch is off', () => (mockState = { off: true })],
  ['the app switch is off', () => delete process.env.EXPO_PUBLIC_PROGRAMS_ENABLED],
])('removes its reminders when %s', async (_name, arrange) => {
  arrange();
  await run();
  expect(counts()).toEqual([
    ['programs.habit', false],
    ['programs.check_in', false],
  ]);
});

it('leaves reminders alone while nothing is confirmed', async () => {
  mockState = { off: false };
  await run();
  expect(mockReconcile).not.toHaveBeenCalled();
});

it('touches no reminders while the reminders switch is off', async () => {
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
  await run();
  expect(mockReconcile).not.toHaveBeenCalled();
});
