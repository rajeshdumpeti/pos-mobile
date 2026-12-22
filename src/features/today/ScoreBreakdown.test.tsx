import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { ScoreBreakdown } from './ScoreBreakdown';
import type { TodayResource } from './types';

let mockPlan: {
  query: Record<string, unknown>;
  items: unknown[];
  connectivity: string;
  refresh: jest.Mock;
  loadMore: jest.Mock;
};
const mockComplete = jest.fn();
let mockPlanArgs: unknown[] = [];
jest.mock('@/features/plan/usePlanDate', () => ({
  usePlanDate: (...args: unknown[]) => {
    mockPlanArgs = args;
    return mockPlan;
  },
}));
jest.mock('./useRowComplete', () => ({
  useRowComplete: () => ({
    complete: mockComplete,
    completing: false,
    failure: null,
    reviewRequired: false,
    reviewReady: false,
    loadLatest: jest.fn(),
    acknowledgeReview: jest.fn(),
    offline: false,
  }),
}));

const loaded = (items: unknown[], over: Record<string, unknown> = {}) => ({
  query: {
    isPending: false,
    isError: false,
    isSuccess: true,
    isFetching: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    data: { pages: [{}] },
    ...over,
  },
  items,
  connectivity: 'online',
  refresh: jest.fn(),
  loadMore: jest.fn(),
});
const loading = () =>
  loaded([], { isPending: true, isSuccess: false, isFetching: true, data: undefined });

const day = (id: string, extra: object = {}) => ({
  id,
  title: `Item ${id}`,
  scheduled_for_date: '2026-12-22',
  timezone: 'America/New_York',
  scheduled_start_at: null,
  scheduled_end_at: null,
  is_priority: false,
  completed_at: null,
  version: 1,
  section: 'unscheduled_incomplete',
  timing_state: 'unscheduled',
  action: 'plan_item.view',
  ...extra,
});
const done = (id: string, at: string) =>
  day(id, { completed_at: at, section: 'completed', timing_state: 'completed' });

/** 3 left (one priority, one timed with an end on another day) and 2 done. */
const items = () => [
  day('1', {
    is_priority: true,
    scheduled_start_at: '2026-12-22T18:00:00Z',
    scheduled_end_at: '2026-12-22T19:00:00Z',
    section: 'scheduled_incomplete',
    timing_state: 'upcoming',
  }),
  day('2', {
    scheduled_start_at: '2026-12-22T15:00:00Z',
    scheduled_end_at: '2026-12-23T17:00:00Z',
    section: 'scheduled_incomplete',
    timing_state: 'past',
  }),
  day('3'),
  done('4', '2026-12-22T13:30:00Z'),
  done('5', '2026-12-22T12:30:00Z'),
];
const score = (numerator: number, denominator: number): TodayResource['score'] => ({
  state: denominator ? 'available' : 'no_score',
  percentage: denominator ? Math.floor((numerator * 100) / denominator + 0.5) : null,
  numerator,
  denominator,
  breakdown: [],
});

const onOpenItem = jest.fn(),
  onClose = jest.fn(),
  onRefreshToday = jest.fn();
function sheet(over: Partial<React.ComponentProps<typeof ScoreBreakdown>> = {}) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <ScoreBreakdown
          visible
          score={score(2, 5)}
          localDate="2026-12-22"
          timezone="America/New_York"
          canOpen={() => true}
          canComplete
          onClose={onClose}
          onOpenItem={onOpenItem}
          onRefreshToday={onRefreshToday}
          onReturnFocus={jest.fn()}
          {...over}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-22T15:00:00Z') });
  jest.clearAllMocks();
  mockPlan = loaded(items());
});

afterEach(() => {
  jest.useRealTimers();
});

test('the numbers come from the score; the line says what one more item gives', () => {
  const view = sheet({ score: score(5, 8) });
  expect(view.getByRole('header', { name: 'Your day so far' })).toBeTruthy();
  expect(view.getByText('5 of 8 done')).toBeTruthy();
  expect(view.getByText('Score 63%')).toBeTruthy();
  expect(view.getByLabelText('Today’s score')).toBeTruthy();
  expect(view.getByText('Finish one more to reach 75%')).toBeTruthy();
});

test('everything done, and nothing planned', () => {
  mockPlan = loaded([done('1', '2026-12-22T12:00:00Z')]);
  const all = sheet({ score: score(1, 1) });
  expect(all.getByText('Everything planned for today is done.')).toBeTruthy();
  all.unmount();
  mockPlan = loaded([]);
  const none = sheet({ score: score(0, 0) });
  expect(none.getByText('Nothing planned for today yet.')).toBeTruthy();
  expect(none.queryByText(/ of 0 done/)).toBeNull();
  expect(none.queryByText(/Score/)).toBeNull();
  expect(none.queryByLabelText('Today’s score')).toBeNull();
});

test('lists the items left and done with their real titles in the Rest of today look', () => {
  const view = sheet();
  expect(view.getByRole('header', { name: '3 left' })).toBeTruthy();
  expect(view.getByRole('header', { name: '2 done' })).toBeTruthy();
  // Left: started item first, then the later one, then the untimed one.
  const names = view
    .getAllByRole('button')
    .map((button) => button.props.accessibilityLabel as string)
    .filter((label) => /^View Item/.test(label));
  expect(names).toEqual([
    'View Item 2, NOW',
    'View Item 1, Priority',
    'View Item 3',
    'View Item 5',
    'View Item 4',
  ]);
  expect(view.getByText('Now · Ends tomorrow, 12:00 PM')).toBeTruthy();
  expect(view.getByText('Priority · Ends 2:00 PM')).toBeTruthy();
  expect(view.getByText('Anytime')).toBeTruthy();
  // Done rows: completion time, no "Completed" line.
  expect(view.getByText('8:30 AM')).toBeTruthy();
  expect(view.getByText('7:30 AM')).toBeTruthy();
  expect(view.queryByText('Completed')).toBeNull();
});

test('the old breakdown is gone', () => {
  const view = sheet();
  for (const old of [
    'Score breakdown',
    'Show item identifiers',
    'Hide item identifiers',
    /Plan item \d/,
    /eligible/,
    /weight/i,
    /÷/,
  ])
    expect(view.queryByText(old)).toBeNull();
  expect(view.queryByRole('button', { name: /identifiers/ })).toBeNull();
  expect(
    view.getByText(
      'Your score is items done out of items planned for today. Every item counts the same.',
    ),
  ).toBeTruthy();
});

test('loads the items for Today’s date and zone, and every page', () => {
  const view = sheet();
  expect(mockPlanArgs).toEqual(['2026-12-22', 'America/New_York']);
  view.unmount();
  mockPlan = loaded(items(), { hasNextPage: true });
  sheet();
  expect(mockPlan.loadMore).toHaveBeenCalled();
});

test('loads nothing while the sheet is closed', () => {
  mockPlanArgs = [];
  sheet({ visible: false });
  expect(mockPlanArgs).toEqual([]);
});

test('shows skeleton rows while loading, with the score numbers already there', () => {
  mockPlan = loading();
  const view = sheet({ score: score(2, 5) });
  expect(view.getByLabelText('Loading your items')).toBeTruthy();
  expect(view.getByText('2 of 5 done')).toBeTruthy();
  expect(view.queryByText('We couldn’t load your items.')).toBeNull();
});

test('when loading fails or the phone is offline the numbers stay and Try again works', () => {
  mockPlan = loaded([], { isPending: false, isSuccess: false, isError: true, data: undefined });
  const failed = sheet({ score: score(2, 5) });
  expect(failed.getByText('We couldn’t load your items.')).toBeTruthy();
  expect(failed.getByText('2 of 5 done')).toBeTruthy();
  expect(failed.queryByRole('button', { name: /^View Item/ })).toBeNull();
  fireEvent.press(failed.getByRole('button', { name: 'Try again' }));
  expect(mockPlan.refresh).toHaveBeenCalled();
  expect(onRefreshToday).toHaveBeenCalled();
  failed.unmount();
  mockPlan = { ...loading(), connectivity: 'offline' };
  const offline = sheet({ score: score(2, 5) });
  expect(offline.getByText('We couldn’t load your items.')).toBeTruthy();
  expect(offline.getByText('2 of 5 done')).toBeTruthy();
});

test('if the lists and the score disagree, both are fetched again once, then no invented list', () => {
  // The score says 4 done of 5 but the list has 2 done and 3 left.
  const view = sheet({ score: score(4, 5) });
  expect(mockPlan.refresh).toHaveBeenCalledTimes(1);
  expect(onRefreshToday).toHaveBeenCalledTimes(1);
  expect(view.getByText('4 of 5 done')).toBeTruthy();
  // Still disagreeing after the refetch: say so instead of showing a list that contradicts it.
  expect(view.getByText('We couldn’t load your items.')).toBeTruthy();
  expect(view.queryByRole('button', { name: /^View Item/ })).toBeNull();
});

test('tapping a row opens that item; the capability checks apply', () => {
  const view = sheet();
  fireEvent.press(view.getByRole('button', { name: 'View Item 3' }));
  expect(onOpenItem).toHaveBeenCalledWith('3');
  view.unmount();
  const blocked = sheet({ canOpen: () => false });
  expect(
    blocked.getByRole('button', { name: 'View Item 3' }).props.accessibilityState.disabled,
  ).toBe(true);
});

test('tapping a circle completes through the row path, and done rows cannot be completed', () => {
  const view = sheet();
  fireEvent.press(view.getByRole('button', { name: 'Complete Item 3' }));
  expect(mockComplete).toHaveBeenCalledTimes(1);
  expect(view.queryByRole('button', { name: 'Complete Item 4' })).toBeNull();
  view.unmount();
  const noComplete = sheet({ canComplete: false });
  expect(
    noComplete.getByRole('button', { name: 'Complete Item 3' }).props.accessibilityState.disabled,
  ).toBe(true);
});

test('closing calls onClose', () => {
  const view = sheet();
  fireEvent.press(view.getByRole('button', { name: 'Close score breakdown' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  act(() => undefined);
});
