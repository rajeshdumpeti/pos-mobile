import { render } from '@testing-library/react-native';
import CreatePlanItem from '../../../app/(app)/plan-item-new';

let mockParams: Record<string, string> = {};
const mockScreen = jest.fn((_props: unknown) => null);
jest.mock('expo-router', () => ({ useLocalSearchParams: () => mockParams }));
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));
jest.mock('@/features/today/PlanItemFormScreen', () => ({
  PlanItemFormScreen: (props: unknown) => mockScreen(props),
}));
jest.mock('@/design-system/daylight', () => ({
  ModalGlassField: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

beforeEach(() => {
  mockScreen.mockClear();
});

test.each([
  [{ entry: 'quick_log' }, 'quick_log'],
  [{}, 'manual'],
  [{ entry: 'voice' }, 'manual'],
  [{ entry: 'anything-else' }, 'manual'],
  [{ origin: 'plan', selectedDate: '2026-10-02' }, 'manual'],
])('route params %j create with entry source %s', (params, expected) => {
  mockParams = params;
  render(<CreatePlanItem />);
  expect(mockScreen.mock.calls[0]?.[0]).toMatchObject({ entrySource: expected });
});

describe('a tapped free gap', () => {
  const future = '2999-12-22T15:30:00-05:00';
  test('a good start reaches New item with its date', () => {
    jest.useFakeTimers({
      now: new Date('2999-12-22T12:00:00Z'),
      doNotFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'setImmediate',
        'clearImmediate',
        'nextTick',
        'queueMicrotask',
        'performance',
      ],
    });
    mockParams = { origin: 'plan', selectedDate: '2999-12-22', startAt: future };
    render(<CreatePlanItem />);
    jest.useRealTimers();
    expect(mockScreen.mock.calls[0]?.[0]).toMatchObject({
      context: { origin: 'plan', selectedDate: '2999-12-22' },
      prefillStart: future,
    });
  });
  test.each([
    ['garbage', 'not a time'],
    ['an offset the zone does not have', '2999-12-22T15:30:00+09:00'],
    ['another date', '2999-12-23T15:30:00-05:00'],
    ['a time in the past', '2000-12-22T15:30:00-05:00'],
  ])('%s opens New item as for today', (_name, startAt) => {
    mockParams = { origin: 'plan', selectedDate: '2999-12-22', startAt };
    render(<CreatePlanItem />);
    const props = mockScreen.mock.calls[0]?.[0] as { context?: unknown; prefillStart?: unknown };
    expect(props.context).toBeUndefined();
    expect(props.prefillStart).toBeUndefined();
  });
});
