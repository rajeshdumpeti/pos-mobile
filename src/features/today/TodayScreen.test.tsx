import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { SessionProvider } from '@/features/auth/session';
import { TodayScreen } from './TodayScreen';
import { todayFixture, itemId } from './testFixtures';
import type { TodayResource } from './types';
import { requireToday } from './validation';
const mockOpen = jest.fn(),
  mockRefresh = jest.fn();
let mockData: TodayResource | undefined,
  mockError: Error | null = null,
  mockConnectivity = 'online',
  mockPending = false;
jest.mock('./useToday', () => ({
  useToday: () => ({
    query: { data: mockData, error: mockError, isPending: mockPending, isFetching: false },
    timezone: 'America/New_York',
    connectivity: mockConnectivity,
    refresh: mockRefresh,
  }),
}));
jest.mock('./useRowComplete', () => ({
  useRowComplete: () => ({
    complete: jest.fn(),
    completing: false,
    failure: null,
    reviewRequired: false,
    reviewReady: false,
    loadLatest: jest.fn(),
    acknowledgeReview: jest.fn(),
  }),
}));
// The completed footer and the "Your day so far" sheet load the day with the Plan hook.
let mockPlan: {
  query: Record<string, unknown>;
  items: unknown[];
  connectivity: string;
  refresh: jest.Mock;
  loadMore: jest.Mock;
};
const planNotLoaded = () => ({
  query: {
    isPending: true,
    isError: false,
    isSuccess: false,
    isFetching: true,
    hasNextPage: false,
    isFetchingNextPage: false,
    data: undefined,
  },
  items: [],
  connectivity: 'online',
  refresh: jest.fn(),
  loadMore: jest.fn(),
});
const planLoaded = (items: unknown[]) => ({
  query: {
    isPending: false,
    isError: false,
    isSuccess: true,
    isFetching: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    data: { pages: [{}] },
  },
  items,
  connectivity: 'online',
  refresh: jest.fn(),
  loadMore: jest.fn(),
});
jest.mock('@/features/plan/usePlanDate', () => ({ usePlanDate: () => mockPlan }));
jest.mock('./useReturnFocus', () => ({ useReturnFocus: () => jest.fn() }));
const mockOpenPlanTab = jest.fn();
jest.mock('./usePlanAction', () => ({ usePlanAction: () => mockOpen }));
jest.mock('@/features/app-shell/useShellDestination', () => ({
  useShellDestination: () => mockOpenPlanTab,
}));
jest.mock('@/features/app-shell/ShellHeader', () => ({ ShellHeader: () => null }));
const mockVoiceOpen = jest.fn();
let mockVoiceEnabled = false;
jest.mock('@/features/voice/availability', () => ({
  useVoiceAvailability: () => ({ enabled: mockVoiceEnabled }),
}));
jest.mock('@/features/voice/VoiceEntryProvider', () => ({
  useVoiceEntry: () => ({ open: mockVoiceOpen }),
}));
function wrap(mode: 'light' | 'dark' = 'light') {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference={mode}>
        <SessionProvider state={{ status: 'signedOut' }}>
          <TodayScreen />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
beforeEach(() => {
  mockData = todayFixture();
  mockError = null;
  mockConnectivity = 'online';
  mockPending = false;
  mockVoiceEnabled = false;
  mockPlan = planNotLoaded();
  jest.clearAllMocks();
});
test.each(['light', 'dark'] as const)(
  'honest empty dashboard and accessible breakdown in %s',
  (mode) => {
    const view = render(wrap(mode));
    expect(view.getByText('No score yet')).toBeTruthy();
    expect(view.queryByText('84%')).toBeNull();
    // The old Daily Status block and the Today's Progress card are gone.
    expect(view.queryByText('No measurable progress yet')).toBeNull();
    expect(view.queryByText('DAILY STATUS')).toBeNull();
    expect(view.queryByText('Log Meal')).toBeNull();
    fireEvent.press(view.getByRole('button', { name: 'Create a plan item' }));
    expect(mockOpen).toHaveBeenCalledWith('plan_item.create', null);
    fireEvent.press(view.getByRole('button', { name: 'See today’s details, no score yet' }));
    expect(view.getByRole('header', { name: 'Your day so far' })).toBeTruthy();
    expect(view.getByText('Nothing planned for today yet.')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'Close score breakdown' }));
  },
);
test('zero remains 0%; backend chronology and labels are not reranked', () => {
  const data = todayFixture();
  data.score = {
    state: 'available',
    percentage: 0,
    numerator: 0,
    denominator: 1,
    breakdown: [
      {
        item_id: itemId,
        domain: 'plan_item',
        eligibility_reason: 'assigned_current_local_date',
        weight: 1,
        earned_weight: 0,
        completion_state: 'incomplete',
      },
    ],
  };
  data.daily_status.eligible = 1;
  data.daily_status.remaining = 1;
  data.up_next = {
    state: 'available',
    action: 'plan_item.create',
    hidden_count: 0,
    items: [
      {
        label: 'NEXT',
        item: {
          plan_item_id: itemId,
          title: 'First from backend',
          scheduled_start_at: '2026-10-02T22:00:00Z',
          scheduled_end_at: '2026-10-02T22:30:00Z',
          scheduled_for_date: '2026-10-02',
          timezone: 'America/New_York',
          domain: 'plan_item',
          state: 'incomplete',
          action: 'plan_item.view',
          completed_at: null,
        },
      },
      {
        label: 'LATER',
        item: {
          plan_item_id: '20000000-0000-4000-8000-000000000002',
          title: 'Second from backend',
          scheduled_start_at: '2026-10-02T23:00:00Z',
          scheduled_end_at: null,
          scheduled_for_date: '2026-10-02',
          timezone: 'America/New_York',
          domain: 'plan_item',
          state: 'incomplete',
          action: 'plan_item.view',
          completed_at: null,
        },
      },
    ],
  };
  mockData = data;
  const view = render(wrap());
  expect(view.getByLabelText(/^See today’s details, 0 percent/)).toBeTruthy();
  expect(view.queryByText('No score yet')).toBeNull();
  expect(view.getAllByRole('button').map((button) => button.props.accessibilityLabel)).toEqual(
    expect.arrayContaining(['View First from backend, NEXT', 'View Second from backend, LATER']),
  );
  fireEvent.press(view.getByRole('button', { name: 'View First from backend, NEXT' }));
  expect(mockOpen).toHaveBeenCalledWith('plan_item.view', itemId);
});
test('a Coach with too little data shows the learning card with the existing text only', () => {
  const data = todayFixture();
  data.next_best_action = {
    ...data.next_best_action,
    state: 'insufficient_data',
    code: 'unscheduled',
    action: 'plan_item.view',
    plan_item_id: itemId,
  };
  data.up_next = {
    state: 'available',
    action: 'plan_item.create',
    hidden_count: 0,
    items: [
      {
        label: 'NEXT',
        item: {
          plan_item_id: itemId,
          title: 'Buy groceries',
          scheduled_start_at: null,
          scheduled_end_at: null,
          scheduled_for_date: '2026-10-02',
          timezone: 'America/New_York',
          domain: 'plan_item',
          state: 'incomplete',
          action: 'plan_item.view',
          completed_at: null,
        },
      },
    ],
  };
  mockData = data;
  const view = render(wrap());
  expect(view.getByText('COACH · STILL LEARNING')).toBeTruthy();
  expect(view.queryByText('NEXT BEST ACTION')).toBeNull();
  expect(view.getByText('Your next plan item')).toBeTruthy();
  expect(
    view.getByText('An incomplete item is assigned to this day without a start time.'),
  ).toBeTruthy();
  expect(view.queryByText(/1 of 2/)).toBeNull();
});
test('confirmed content survives refresh failure/offline without invented empty success', () => {
  mockConnectivity = 'offline';
  const view = render(wrap());
  expect(view.getByText('Offline · showing previously confirmed information')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Retry Today' }));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  view.unmount();
  mockData = undefined;
  const initial = render(wrap());
  expect(initial.getByText('Today hasn’t loaded yet. Connect and try again.')).toBeTruthy();
  expect(initial.queryByText('No score yet')).toBeNull();
  expect(initial.queryByText('Start with one plan item')).toBeNull();
});
test('unsupported create capability hides working quick actions', () => {
  mockData = todayFixture();
  mockData.capabilities.actions = [];
  const view = render(wrap());
  expect(view.queryByRole('button', { name: 'Create a plan item' })).toBeNull();
  expect(view.queryByText('Quick Actions')).toBeNull();
});

test('Today has no floating mic or Add plan item; the empty day keeps Say it and Type it', () => {
  const hidden = render(wrap());
  expect(hidden.queryByRole('button', { name: 'Add by voice' })).toBeNull();
  expect(hidden.queryByRole('button', { name: 'Add plan item' })).toBeNull();
  hidden.unmount();
  mockVoiceEnabled = true;
  const view = render(wrap());
  expect(view.queryByRole('button', { name: 'Add plan item' })).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Add by voice' }));
  expect(mockVoiceOpen).toHaveBeenCalledWith('today', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
  expect(view.getByRole('button', { name: 'Create a plan item' })).toBeTruthy();
});

function withUpNext(hidden: number) {
  const data = todayFixture();
  data.up_next = {
    state: 'available',
    action: 'plan_item.create',
    hidden_count: hidden,
    items: [
      {
        label: 'NEXT',
        item: {
          plan_item_id: itemId,
          title: 'First from backend',
          scheduled_start_at: '2026-10-02T22:00:00Z',
          scheduled_end_at: '2026-10-02T22:30:00Z',
          scheduled_for_date: '2026-10-02',
          timezone: 'America/New_York',
          domain: 'plan_item',
          state: 'incomplete',
          action: 'plan_item.view',
          completed_at: null,
        },
      },
    ],
  };
  return data;
}
test.each([
  [3, '+3 more in Plan', '3 more items today. Open Plan.'],
  [1, '+1 more in Plan', '1 more item today. Open Plan.'],
])('Up Next shows the backend hidden count (%i) and opens Plan on today', (count, text, label) => {
  mockData = withUpNext(count);
  const view = render(wrap());
  expect(view.getByText(text)).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: label }));
  expect(mockOpenPlanTab).toHaveBeenCalledWith({
    pathname: '/(app)/(tabs)/plan',
    params: { selectedDate: mockData.local_date, jump: expect.any(String) },
  });
});
test('the more-in-Plan row is absent when nothing is hidden, offline, or not loaded', () => {
  mockData = withUpNext(0);
  expect(render(wrap()).queryByText(/more in Plan/)).toBeNull();
  mockData = withUpNext(3);
  mockConnectivity = 'offline';
  const offline = render(wrap());
  expect(offline.queryByText(/more in Plan/)).toBeNull();
  offline.unmount();
  mockConnectivity = 'online';
  mockData = undefined;
  expect(render(wrap()).queryByText(/more in Plan/)).toBeNull();
});
test('an older backend that leaves hidden_count out reads as nothing hidden', () => {
  const parsed = requireToday({
    ...todayFixture(),
    up_next: { state: 'empty', items: [], action: 'plan_item.create' },
  });
  expect(parsed.up_next.hidden_count).toBe(0);
});

const S = (n: number, extra: object = {}) => ({
  plan_item_id: `20000000-0000-4000-8000-0000000000${String(10 + n)}`,
  title: `Task ${n}`,
  scheduled_start_at: null,
  scheduled_end_at: null,
  scheduled_for_date: '2026-10-02',
  timezone: 'America/New_York',
  domain: 'plan_item' as const,
  state: 'incomplete' as const,
  action: 'plan_item.view' as const,
  completed_at: null,
  ...extra,
});
function restDay(opts: {
  upNext?: number[];
  labels?: ('NOW' | 'NEXT' | 'LATER')[];
  priorities?: number[];
  wins?: number[];
  hidden?: number;
  remaining?: number;
  completed?: number;
  overdue?: number;
  status?: TodayResource['daily_status']['state'];
}) {
  const { upNext = [], priorities = [], wins = [], hidden = 0 } = opts;
  const data = todayFixture();
  data.up_next = {
    state: upNext.length ? 'available' : 'empty',
    action: 'plan_item.create',
    hidden_count: hidden,
    items: upNext.map((n, index) => ({
      label: opts.labels?.[index] ?? (index === 0 ? ('NOW' as const) : ('NEXT' as const)),
      item: S(n, {
        scheduled_start_at: '2026-10-02T22:00:00Z',
        scheduled_end_at: n === 1 ? '2026-10-02T23:30:00Z' : null,
      }),
    })),
  };
  data.top_priorities = {
    state: priorities.length ? 'available' : 'empty',
    action: 'plan_item.create',
    items: priorities.map((n) => S(n)),
  };
  data.wins = {
    state: wins.length ? 'available' : 'empty',
    action: 'plan_item.create',
    items: wins.map((n) => S(n, { state: 'completed', completed_at: '2026-10-02T15:00:00Z' })),
  };
  data.daily_status = {
    ...data.daily_status,
    state: opts.status ?? 'available',
    eligible: (opts.remaining ?? 0) + (opts.completed ?? 0),
    remaining: opts.remaining ?? 0,
    completed: opts.completed ?? 0,
    overdue: opts.overdue ?? 0,
  };
  return data;
}

const rowNames = (view: ReturnType<typeof render>) =>
  view
    .getAllByRole('button')
    .map((button) => button.props.accessibilityLabel as string)
    .filter((label) => /^View Task/.test(label));
const textOf = (node: { props: { style?: unknown } }) =>
  Object.assign({}, ...[node.props.style].flat(3).filter(Boolean));

test('"Rest of today" lists Up Next, then extra priorities, each task once, with Open Plan', () => {
  mockData = restDay({ upNext: [1, 2], priorities: [2, 3], remaining: 3 });
  const view = render(wrap());
  expect(view.getByRole('header', { name: 'Rest of today' })).toBeTruthy();
  for (const old of ['Up Next', 'Top Priorities', 'Today’s Wins'])
    expect(view.queryByText(old)).toBeNull();
  expect(rowNames(view)).toEqual([
    'View Task 1, NOW',
    'View Task 2, NEXT, Priority',
    'View Task 3, Priority',
  ]);
  expect(view.getAllByText('Anytime')).toHaveLength(1);
  fireEvent.press(view.getByRole('button', { name: 'Open Plan' }));
  expect(mockOpenPlanTab).toHaveBeenCalledWith({
    pathname: '/(app)/(tabs)/plan',
    params: { selectedDate: mockData!.local_date, jump: expect.any(String) },
  });
});

test('the heading is Manrope extra bold 20 in normal case', () => {
  mockData = restDay({ upNext: [1], remaining: 1 });
  const view = render(wrap());
  const style = textOf(view.getByText('Rest of today'));
  expect(style).toMatchObject({ fontSize: 20 });
  expect(String(style.fontFamily)).toMatch(/Manrope.*ExtraBold/);
  expect(style.textTransform).toBeUndefined();
});

describe('the summary line under the heading', () => {
  test('all done', () => {
    mockData = restDay({ wins: [5], completed: 4, remaining: 0 });
    expect(render(wrap()).getByText('Everything planned for today is done.')).toBeTruthy();
  });
  test('items past their start time (one, then several)', () => {
    mockData = restDay({ upNext: [1, 2, 3], remaining: 3, overdue: 1 });
    const one = render(wrap());
    expect(one.getByText('3 left · 1 past its start time')).toBeTruthy();
    one.unmount();
    mockData = restDay({ upNext: [1, 2, 3], remaining: 3, overdue: 2 });
    expect(render(wrap()).getByText('3 left · 2 past their start time')).toBeTruthy();
  });
  test('an upcoming timed item', () => {
    // The first NEXT item starts at 22:00Z, which is 6:00 PM in New York.
    mockData = restDay({ upNext: [1, 2], labels: ['NEXT', 'LATER'], remaining: 2 });
    expect(render(wrap()).getByText('2 left · next at 6:00 PM')).toBeTruthy();
  });
  test('otherwise no set times', () => {
    mockData = restDay({ priorities: [3], remaining: 1 });
    expect(render(wrap()).getByText('1 left · no set times')).toBeTruthy();
  });
  test('overdue wins over an upcoming item (first match wins)', () => {
    mockData = restDay({ upNext: [1, 2], labels: ['NOW', 'NEXT'], remaining: 2, overdue: 1 });
    const view = render(wrap());
    expect(view.getByText('2 left · 1 past its start time')).toBeTruthy();
    expect(view.queryByText(/next at/)).toBeNull();
  });
  test('without an available daily status it shows that state message and no number', () => {
    mockData = restDay({ upNext: [1], remaining: 4, status: 'error' });
    const view = render(wrap());
    expect(view.getByText('We couldn’t load this section.')).toBeTruthy();
    expect(view.queryByText(/ left/)).toBeNull();
    expect(view.getByRole('button', { name: 'View Task 1, NOW' })).toBeTruthy();
  });
});

describe('rows', () => {
  test('exactly one row is highlighted: the first NOW, else the first NEXT', () => {
    mockData = restDay({ upNext: [1, 2, 3], labels: ['NOW', 'NOW', 'NEXT'], remaining: 3 });
    const view = render(wrap());
    expect(view.getAllByTestId('plan-row-emphasis', { includeHiddenElements: true })).toHaveLength(
      1,
    );
    expect(view.getByText('Now · Ends 7:30 PM')).toBeTruthy();
    // The other NOW row keeps its Now line without the fill.
    expect(view.getAllByText('Now')).toHaveLength(1);
    view.unmount();
    mockData = restDay({ upNext: [1, 2], labels: ['NEXT', 'LATER'], remaining: 2 });
    const next = render(wrap());
    expect(next.getAllByTestId('plan-row-emphasis', { includeHiddenElements: true })).toHaveLength(
      1,
    );
    expect(next.getByText('Next · Ends 7:30 PM')).toBeTruthy();
  });
  test('no highlight when nothing is NOW or NEXT', () => {
    mockData = restDay({ priorities: [3, 4], remaining: 2 });
    const view = render(wrap());
    expect(view.queryByTestId('plan-row-emphasis', { includeHiddenElements: true })).toBeNull();
  });
  test('a priority is a star after the title, spoken as Priority, with no "Priority" word', () => {
    mockData = restDay({ priorities: [3], remaining: 1 });
    const view = render(wrap());
    expect(view.getAllByTestId('plan-row-star', { includeHiddenElements: true })).toHaveLength(1);
    expect(view.queryByText('Priority')).toBeNull();
    expect(view.getByRole('button', { name: 'View Task 3, Priority' })).toBeTruthy();
  });
  test('an end on another day names the day', () => {
    const data = restDay({ upNext: [1], remaining: 1 });
    data.up_next.items[0]!.item.scheduled_end_at = '2026-10-03T16:00:00Z';
    mockData = data;
    expect(
      render(wrap()).getByText(/Now · Ends tomorrow, 12:00 PM|Now · Ends Oct 3, 12:00 PM/),
    ).toBeTruthy();
  });
});

describe('the completed footer', () => {
  test('is hidden when nothing is completed', () => {
    mockData = restDay({ upNext: [1], remaining: 1, completed: 0 });
    expect(render(wrap()).queryByRole('button', { name: /^\d+ completed$/ })).toBeNull();
  });
  test('opens and closes, announces its state, and starts closed', () => {
    mockData = restDay({ upNext: [1], wins: [5, 6], completed: 2, remaining: 1 });
    const view = render(wrap());
    const footer = () => view.getByRole('button', { name: '2 completed' });
    expect(footer().props.accessibilityState.expanded).toBe(false);
    expect(view.queryByTestId('completed-rows')).toBeNull();
    fireEvent.press(footer());
    expect(footer().props.accessibilityState.expanded).toBe(true);
    expect(view.getByTestId('completed-rows')).toBeTruthy();
    fireEvent.press(footer());
    expect(view.queryByTestId('completed-rows')).toBeNull();
  });
  test('when open it lists every completed item the Plan hook loaded', () => {
    const done = (n: number, at: string) => ({
      id: `20000000-0000-4000-8000-0000000000${n}`,
      title: `Done ${n}`,
      completed_at: at,
      timezone: 'America/New_York',
      action: 'plan_item.view',
      scheduled_start_at: null,
      is_priority: false,
    });
    mockData = restDay({ upNext: [1], wins: [5, 6, 7], completed: 5, remaining: 1 });
    mockPlan = planLoaded([
      done(21, '2026-10-02T15:00:00Z'),
      done(22, '2026-10-02T14:00:00Z'),
      done(23, '2026-10-02T16:00:00Z'),
      done(24, '2026-10-02T13:00:00Z'),
      done(25, '2026-10-02T17:00:00Z'),
    ]);
    const view = render(wrap());
    fireEvent.press(view.getByRole('button', { name: '5 completed' }));
    const titles = view
      .getAllByRole('button')
      .map((button) => button.props.accessibilityLabel as string)
      .filter((label) => /^View Done/.test(label));
    expect(titles).toEqual([
      'View Done 24',
      'View Done 22',
      'View Done 21',
      'View Done 23',
      'View Done 25',
    ]);
    // All five are listed, so there is no extra link to Plan inside the footer.
    expect(view.getAllByRole('button', { name: 'Open Plan' })).toHaveLength(1);
    fireEvent.press(view.getByRole('button', { name: 'View Done 22' }));
    expect(mockOpen).toHaveBeenCalledWith('plan_item.view', expect.stringContaining('0022'));
  });
  test('while loading, or if loading fails, it shows the wins Today has plus a link to Plan', () => {
    mockData = restDay({ upNext: [1], wins: [5, 6, 7], completed: 5, remaining: 1 });
    const loading = render(wrap());
    fireEvent.press(loading.getByRole('button', { name: '5 completed' }));
    expect(loading.getAllByRole('button', { name: /^View Task [567]/ })).toHaveLength(3);
    expect(loading.getAllByRole('button', { name: 'Open Plan' })).toHaveLength(2);
    loading.unmount();
    mockPlan = {
      ...planNotLoaded(),
      query: { ...planNotLoaded().query, isPending: false, isError: true, isFetching: false },
    };
    const failed = render(wrap());
    fireEvent.press(failed.getByRole('button', { name: '5 completed' }));
    expect(failed.getAllByRole('button', { name: /^View Task [567]/ })).toHaveLength(3);
    expect(failed.getAllByRole('button', { name: 'Open Plan' })).toHaveLength(2);
    failed.unmount();
    mockPlan = { ...planNotLoaded(), connectivity: 'offline' };
    const offline = render(wrap());
    fireEvent.press(offline.getByRole('button', { name: '5 completed' }));
    expect(offline.getAllByRole('button', { name: /^View Task [567]/ })).toHaveLength(3);
  });
  test('an all-done day is only the green footer: no rows, no more row', () => {
    mockData = restDay({ wins: [5, 6], completed: 2, remaining: 0 });
    const view = render(wrap());
    expect(rowNames(view)).toEqual([]);
    expect(view.getByRole('header', { name: 'Rest of today' })).toBeTruthy();
    expect(view.getByText('Everything planned for today is done.')).toBeTruthy();
    expect(view.getByRole('button', { name: '2 completed' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Open Plan' })).toBeTruthy();
    expect(view.queryByText(/more in Plan/)).toBeNull();
  });
});

test('the "+N more in Plan" number is the larger of the backend count and what is left over', () => {
  mockData = restDay({ upNext: [1, 2], hidden: 1, remaining: 6 });
  const view = render(wrap());
  expect(view.getByText('+4 more in Plan')).toBeTruthy();
  view.unmount();
  mockData = restDay({ upNext: [1, 2], hidden: 5, remaining: 3 });
  expect(render(wrap()).getByText('+5 more in Plan')).toBeTruthy();
});

test('the more row stays hidden while offline, and the completed count still shows', () => {
  mockData = restDay({ upNext: [1], hidden: 4, remaining: 9, completed: 2, wins: [5, 6] });
  mockConnectivity = 'offline';
  const view = render(wrap());
  expect(view.queryByText(/more in Plan/)).toBeNull();
  expect(view.getByRole('button', { name: '2 completed' })).toBeTruthy();
});

test('an empty day shows no "Rest of today" section', () => {
  mockData = restDay({});
  const view = render(wrap());
  expect(view.queryByText('Rest of today')).toBeNull();
  expect(view.queryByText('Nothing scheduled next')).toBeNull();
});

test('a section that reports an error keeps its message', () => {
  const data = restDay({ upNext: [1], remaining: 1 });
  data.wins.state = 'error';
  mockData = data;
  expect(render(wrap()).getByText('We couldn’t load this section.')).toBeTruthy();
});

test('a row opens like before and shows its completion circle', () => {
  mockData = restDay({ upNext: [1], remaining: 1 });
  const view = render(wrap());
  fireEvent.press(view.getByRole('button', { name: 'View Task 1, NOW' }));
  expect(mockOpen).toHaveBeenCalledWith('plan_item.view', expect.any(String));
  expect(view.getByRole('button', { name: 'Complete Task 1' })).toBeTruthy();
});
