import { act, fireEvent, render, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { ApiError } from '@/api';
import { PlanScreen } from './PlanScreen';
import { dayItem, planFixture } from './testFixtures';
import type { PlanDateResource, PlanDayItem } from './validation';

const mockOpen = jest.fn(),
  mockPlanAction = jest.fn(),
  mockRefresh = jest.fn(),
  mockLoad = jest.fn(),
  mockComplete = jest.fn(),
  mockVoiceOpen = jest.fn();
let mockData: PlanDateResource | undefined,
  mockError: Error | null = null,
  mockMore = false,
  mockOffline = false,
  mockVoiceEnabled = false;
let mockSelectedDate = '2026-12-22';
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ selectedDate: mockSelectedDate }),
}));
jest.mock('./usePlanDate', () => ({
  usePlanDate: () => ({
    data: mockData,
    items: mockData?.items ?? [],
    query: {
      isPending: !mockData,
      isFetching: false,
      isFetchingNextPage: false,
      error: mockError,
      hasNextPage: mockMore,
      isFetchNextPageError: !!mockError,
    },
    connectivity: mockOffline ? 'offline' : 'online',
    refresh: mockRefresh,
    loadMore: mockLoad,
  }),
}));
jest.mock('@/features/today/usePlanAction', () => ({
  usePlanAction: (context?: unknown) => {
    mockPlanAction(context);
    return mockOpen;
  },
}));
jest.mock('@/features/today/useRowComplete', () => ({
  useRowComplete: (id: string) => ({
    complete: () => mockComplete(id),
    completing: false,
    failure: null,
    reviewRequired: false,
    reviewReady: false,
    loadLatest: jest.fn(),
    acknowledgeReview: jest.fn(),
    offline: false,
  }),
}));
jest.mock('@/features/today/useReturnFocus', () => ({ useReturnFocus: () => jest.fn() }));
jest.mock('@/features/today/motion', () => ({ useReducedMotion: () => ({ reduced: true }) }));
jest.mock('./PlanMyDay', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('./PlanMyDay'),
    PlanMyDaySheet: () => <Text>Plan my day sheet</Text>,
  };
});
jest.mock('@/features/today/NativePicker', () => ({ NativePicker: () => null }));
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));
jest.mock('@/features/app-shell/ShellHeader', () => ({
  ShellHeader: ({ titleAccessory }: { titleAccessory?: React.ReactNode }) => titleAccessory ?? null,
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));
jest.mock('@/features/voice/availability', () => ({
  useVoiceAvailability: () => ({ enabled: mockVoiceEnabled }),
}));
jest.mock('@/features/voice/VoiceEntryProvider', () => ({
  useVoiceEntry: () => ({ open: mockVoiceOpen }),
}));

function screen(mode: 'light' | 'dark' = 'light') {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference={mode}>
        <PlanScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NY = 'America/New_York';
/** A timed, open item. 20:00Z is 3:00 PM in New York in December. */
const timed = (
  n: number,
  title: string,
  hourUtc: number,
  timing: PlanDayItem['timing_state'],
  extra: Partial<PlanDayItem> = {},
) =>
  dayItem({
    id: id(n),
    title,
    section: 'scheduled_incomplete',
    timing_state: timing,
    scheduled_start_at: `2026-12-22T${hourUtc}:00:00Z`,
    timezone: NY,
    is_priority: false,
    ...extra,
  });
const anytime = (n: number, title: string, extra: Partial<PlanDayItem> = {}) =>
  dayItem({ id: id(n), title, timezone: NY, is_priority: false, ...extra });
const done = (n: number, title: string, at: string) =>
  dayItem({
    id: id(n),
    title,
    section: 'completed',
    timing_state: 'completed',
    completed_at: at,
    timezone: NY,
    is_priority: false,
  });
/** A day whose summary matches its items. */
function day(
  date: string,
  items: PlanDayItem[],
  relation: PlanDateResource['date_relation'] = 'current',
  summary: Partial<PlanDateResource['summary']> = {},
): PlanDateResource {
  const base = planFixture(date, items);
  const completed = items.filter((i) => i.completed_at).length;
  const total = items.length;
  return {
    ...base,
    timezone: NY,
    date_relation: relation,
    summary: {
      total,
      completed,
      remaining: total - completed,
      scheduled_remaining: items.filter((i) => !i.completed_at && i.scheduled_start_at).length,
      unscheduled_remaining: items.filter((i) => !i.completed_at && !i.scheduled_start_at).length,
      completion_percentage: total ? Math.round((completed * 100) / total) : null,
      ...summary,
    },
  };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-22T15:00:00Z') });
  jest.clearAllMocks();
  mockData = day('2026-12-22', []);
  mockError = null;
  mockMore = false;
  mockOffline = false;
  mockVoiceEnabled = false;
  mockSelectedDate = '2026-12-22';
});
afterEach(() => {
  jest.useRealTimers();
});

describe('header', () => {
  test.each([
    ['2026-12-22', 'Today, Dec 22'],
    ['2026-12-23', 'Tomorrow, Dec 23'],
    ['2026-12-21', 'Yesterday, Dec 21'],
    ['2026-12-25', 'Fri, Dec 25'],
  ])('%s is titled "%s", keeping its spoken name', (date, title) => {
    mockSelectedDate = date;
    mockData = day(date, []);
    const view = screen();
    const button = view.getByRole('button', { name: `Choose Plan date, ${date}` });
    expect(within(button).getByText(title)).toBeTruthy();
    const text = StyleSheet.flatten(within(button).getByText(title).props.style);
    expect(text).toMatchObject({ fontSize: 25 });
    expect(text.fontFamily).toMatch(/Manrope.*ExtraBold|ExtraBold/i);
  });

  test('the Today link shows only away from today and jumps back', () => {
    mockSelectedDate = '2026-12-25';
    mockData = day('2026-12-25', []);
    const view = screen();
    fireEvent.press(view.getByRole('button', { name: 'Today' }));
    expect(view.getByRole('button', { name: 'Choose Plan date, 2026-12-22' })).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Today' })).toBeNull();
  });

  test('there is no day stepper any more', () => {
    const view = screen();
    expect(view.queryByRole('button', { name: 'Previous day' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Next day' })).toBeNull();
  });
});

describe('week strip', () => {
  test('shows the seven days of the week, starting Sunday, with the selected day filled', () => {
    const view = screen();
    const names = [
      'Sunday, December 20, 2026',
      'Monday, December 21, 2026',
      'Tuesday, December 22, 2026',
      'Wednesday, December 23, 2026',
      'Thursday, December 24, 2026',
      'Friday, December 25, 2026',
      'Saturday, December 26, 2026',
    ];
    for (const name of names)
      expect(view.getByRole('button', { name: `Show ${name}` })).toBeTruthy();
    expect(
      view.getByRole('button', { name: 'Show Tuesday, December 22, 2026' }).props
        .accessibilityState,
    ).toMatchObject({ selected: true });
    fireEvent.press(view.getByRole('button', { name: 'Show Friday, December 25, 2026' }));
    expect(view.getByRole('button', { name: 'Choose Plan date, 2026-12-25' })).toBeTruthy();
  });

  test.each([
    ['2026-12-29', 'next', '2027-01-05'], // across the year
    ['2026-12-22', 'next', '2026-12-29'], // across the month end next
    ['2026-03-02', 'previous', '2026-02-23'], // back across a month
    ['2027-01-03', 'previous', '2026-12-27'], // back across the year
    ['2028-02-24', 'next', '2028-03-02'], // a leap year
  ])('from %s the %s week arrow lands on %s, keeping the weekday', (from, which, to) => {
    mockSelectedDate = from;
    mockData = day(from, []);
    const view = screen();
    fireEvent.press(
      view.getByRole('button', { name: which === 'next' ? 'Next week' : 'Previous week' }),
    );
    expect(view.getByRole('button', { name: `Choose Plan date, ${to}` })).toBeTruthy();
  });

  test('the arrows stop at the first and last accepted dates', () => {
    mockSelectedDate = '0001-01-03';
    mockData = day('0001-01-03', []);
    const first = screen();
    expect(
      first.getByRole('button', { name: 'Previous week' }).props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });
    first.unmount();
    mockSelectedDate = '9999-12-28';
    mockData = day('9999-12-28', []);
    const last = screen();
    expect(last.getByRole('button', { name: 'Next week' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });
});

describe('voice and type buttons', () => {
  test('the mic is absent unless voice is available', () => {
    const hidden = screen();
    expect(hidden.queryByRole('button', { name: 'Add by voice' })).toBeNull();
    expect(hidden.getByRole('button', { name: 'Add plan item' })).toBeTruthy();
  });

  test('both add to the selected date, also after moving a week', () => {
    mockVoiceEnabled = true;
    const view = screen();
    fireEvent.press(view.getByRole('button', { name: 'Add by voice' }));
    expect(mockVoiceOpen).toHaveBeenLastCalledWith('plan', '2026-12-22');
    fireEvent.press(view.getByRole('button', { name: 'Add plan item' }));
    expect(mockPlanAction).toHaveBeenLastCalledWith({ origin: 'plan', selectedDate: '2026-12-22' });
    expect(mockOpen).toHaveBeenLastCalledWith('plan_item.create');
    fireEvent.press(view.getByRole('button', { name: 'Next week' }));
    mockData = day('2026-12-29', []);
    fireEvent.press(view.getByRole('button', { name: 'Add by voice' }));
    expect(mockVoiceOpen).toHaveBeenLastCalledWith('plan', '2026-12-29');
    fireEvent.press(view.getByRole('button', { name: 'Add plan item' }));
    expect(mockPlanAction).toHaveBeenLastCalledWith({ origin: 'plan', selectedDate: '2026-12-29' });
  });
});

describe('insight card', () => {
  const item = timed(1, 'Pay the rent', 20, 'upcoming', { is_priority: true });
  const insight = (
    code: PlanDateResource['insight']['code'],
    over: Partial<PlanDateResource['insight']> = {},
  ) => ({
    state: 'available' as const,
    code,
    recommendation: 'Server recommendation',
    reason: 'Server reason.',
    action: 'plan_item.view' as const,
    plan_item_id: item.id,
    evidence: {
      selected_date: '2026-12-22',
      date_relation: 'current' as const,
      total: 1,
      completed: 0,
      remaining: 1,
      is_priority: true,
      timing_state: item.timing_state,
      scheduled_start_at: item.scheduled_start_at,
    },
    ...over,
  });
  /** Tasks that leave no long free time. With one, the card says when there is room instead. */
  const busy = [
    timed(8, 'Workshop', 15, 'ongoing', { scheduled_end_at: '2026-12-22T20:00:00Z' }),
    timed(9, 'Travel', 21, 'upcoming', { scheduled_end_at: '2026-12-23T03:00:00Z' }),
  ];
  const show = (code: PlanDateResource['insight']['code'], itemOver: Partial<PlanDayItem> = {}) => {
    const loaded = { ...item, ...itemOver };
    // A task with no time would turn the card into Plan my day; one more page keeps it the insight card.
    if (loaded.scheduled_start_at === null) mockMore = true;
    mockData = { ...day('2026-12-22', [loaded, ...busy]), insight: insight(code) };
    return screen();
  };

  test.each([
    ['current_upcoming_priority', {}, 'Your next priority, at 3:00 PM.'],
    ['current_upcoming', {}, 'Next, at 3:00 PM.'],
    ['current_ongoing_priority', {}, 'Happening now.'],
    ['current_ongoing', {}, 'Happening now.'],
    ['current_past_priority', {}, 'Its start time has passed.'],
    ['current_past', {}, 'Its start time has passed.'],
    ['current_unscheduled_priority', { scheduled_start_at: null }, 'A priority with no time set.'],
    ['current_unscheduled', { scheduled_start_at: null }, 'No time set yet.'],
    ['past_remaining_priority', {}, 'Not finished on this day.'],
    ['past_remaining', {}, 'Not finished on this day.'],
    ['future_scheduled_priority', {}, 'Your next priority, at 3:00 PM.'],
    ['future_scheduled', {}, 'Next, at 3:00 PM.'],
    ['future_unscheduled_priority', { scheduled_start_at: null }, 'A priority with no time set.'],
    ['future_unscheduled', { scheduled_start_at: null }, 'No time set yet.'],
  ] as const)('%s reads "%s"', (code, itemOver, line) => {
    const view = show(code, itemOver);
    expect(view.getAllByText('Pay the rent').length).toBeGreaterThan(0);
    expect(view.getByText(line)).toBeTruthy();
    expect(view.queryByText('Server reason.')).toBeNull();
    expect(view.queryByText('Server recommendation')).toBeNull();
  });

  test('says when there is room, and "Plan something" opens New item at that time', () => {
    mockData = { ...day('2026-12-22', [item]), insight: insight('current_upcoming_priority') };
    const view = screen();
    expect(view.getByText('You’re free from 3:30 to 10:00 PM')).toBeTruthy();
    expect(view.getByText('Your longest free time today.')).toBeTruthy();
    expect(view.queryByText('Your next priority, at 3:00 PM.')).toBeNull();
    fireEvent.press(view.getByRole('button', { name: 'Plan something' }));
    expect(mockOpen).toHaveBeenCalledWith('plan_item.create', undefined, {
      startAt: expect.stringContaining('T15:30'),
    });
  });

  test('"Open task" opens the recommended item', () => {
    const view = show('current_upcoming_priority');
    fireEvent.press(view.getByRole('button', { name: 'Open task' }));
    expect(mockOpen).toHaveBeenCalledWith('plan_item.view', item.id);
  });

  test('an item that is not loaded keeps the server text', () => {
    mockData = { ...day('2026-12-22', []), insight: insight('current_upcoming_priority') };
    const view = screen();
    expect(view.getByText('Server recommendation')).toBeTruthy();
    expect(view.getByText('Server reason.')).toBeTruthy();
  });

  test.each([
    ['selected_date_complete', 'plan_item.create'],
    ['selected_date_empty', 'plan_item.create'],
  ] as const)('%s keeps the server text', (code, action) => {
    mockData = {
      ...day('2026-12-22', [item, ...busy]),
      insight: insight(code, { action, plan_item_id: null }),
    };
    const view = screen();
    expect(view.getByText('Pay the rent')).toBeTruthy();
    expect(view.getByText('Server reason.')).toBeTruthy();
  });

  test('an empty day offers "Add to this day"', () => {
    mockData = {
      ...day('2026-12-22', []),
      insight: insight('selected_date_empty', { action: 'plan_item.create', plan_item_id: null }),
    };
    const view = screen();
    fireEvent.press(view.getByRole('button', { name: 'Add to this day' }));
    expect(mockOpen).toHaveBeenCalledWith('plan_item.create', null);
  });

  test('an unavailable insight shows its text and no button', () => {
    mockData = {
      ...day('2026-12-22', [item]),
      insight: insight('insight_unavailable', {
        state: 'unavailable',
        action: null,
        plan_item_id: null,
      }),
    };
    const view = screen();
    expect(view.getByText('Pay the rent')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Open task' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Add to this day' })).toBeNull();
  });

  test('the label is drawn in capitals without changing its words', () => {
    const view = show('current_upcoming');
    const flat = Object.assign(
      {},
      ...[view.getByText('Plan Insight').props.style].flat(3).filter(Boolean),
    );
    expect(flat.textTransform).toBe('uppercase');
  });
});

describe('progress card', () => {
  test('shows N of M done, the percentage and a bar', () => {
    const items = [
      ...Array.from({ length: 6 }, (_, i) => done(i + 1, `Done ${i + 1}`, '2026-12-22T14:00:00Z')),
      anytime(7, 'Call mom'),
      timed(8, 'Pay the rent', 20, 'upcoming'),
    ];
    mockData = day('2026-12-22', items);
    const view = screen();
    expect(view.getByText('6 of 8 done')).toBeTruthy();
    expect(view.getByText('75%')).toBeTruthy();
    expect(view.getByRole('progressbar', { name: 'Progress for this day' })).toBeTruthy();
  });

  test('is hidden when the day has no items', () => {
    const view = screen();
    expect(view.queryByText(/of 0 done/)).toBeNull();
    expect(view.queryByRole('progressbar')).toBeNull();
    expect(view.getByText('No items assigned to this date')).toBeTruthy();
  });
});

describe('the list card', () => {
  const todayItems = () => [
    timed(1, 'Pay the rent', 20, 'upcoming', {
      is_priority: true,
      scheduled_end_at: '2026-12-22T20:30:00Z',
    }),
    anytime(2, 'Call mom'),
    done(3, 'Send invoice', '2026-12-22T14:00:00Z'),
  ];

  test('timed items first, then Anytime and the untimed ones; the time at the right', () => {
    mockData = day('2026-12-22', todayItems());
    const view = screen();
    expect(view.getByRole('header', { name: 'Your plan' })).toBeTruthy();
    const order = view
      .getAllByRole('button')
      .map((b) => b.props.accessibilityLabel as string)
      .filter((label) => /^View (Pay the rent|Call mom)/.test(label ?? ''));
    expect(order).toEqual(['View Pay the rent, NEXT, Priority', 'View Call mom']);
    expect(view.getByText('3:00 PM')).toBeTruthy();
    const shown = view
      .getAllByText(/^(Pay the rent|Anytime|Call mom)$/)
      .map((n) => n.props.children);
    expect(shown).toEqual(['Pay the rent', 'Anytime', 'Call mom']);
  });

  test('"Anytime" is hidden when nothing is untimed', () => {
    mockData = day('2026-12-22', [timed(1, 'Pay the rent', 20, 'upcoming')]);
    expect(screen().queryByText('Anytime')).toBeNull();
  });

  test('today: the next row is highlighted, with a star, "Until 3:30 PM" and a NEXT label', () => {
    mockData = day('2026-12-22', todayItems());
    const view = screen();
    expect(view.getByText('Until 3:30 PM')).toBeTruthy();
    expect(view.getAllByTestId('plan-row-star', { includeHiddenElements: true })).toHaveLength(1);
    expect(view.getByText('NEXT')).toBeTruthy();
    // One card with an edge, not a card inside a card.
    expect(view.getAllByTestId('timeline-next')).toHaveLength(1);
    expect(view.queryByTestId('plan-row-emphasis', { includeHiddenElements: true })).toBeNull();
  });

  test('Now wins the highlight over Next, and a past start time is named', () => {
    mockData = day('2026-12-22', [
      timed(1, 'Late task', 15, 'past'),
      timed(2, 'Running now', 16, 'ongoing'),
      timed(3, 'Coming up', 20, 'upcoming'),
      timed(4, 'Later still', 21, 'upcoming'),
    ]);
    const view = screen();
    expect(view.getAllByTestId('timeline-next')).toHaveLength(1);
    expect(view.getByText('NOW')).toBeTruthy();
    expect(view.getByText(/^Past start time/)).toBeTruthy();
    // NOW is a pill, NEXT a white pill, LATER plain text.
    expect(view.getByText('NEXT')).toBeTruthy();
    expect(view.getByText('LATER')).toBeTruthy();
    expect(view.getByRole('button', { name: 'View Late task, Past start time' })).toBeTruthy();
  });

  test.each(['past', 'future'] as const)(
    'on a %s day nothing is highlighted and there is no Now or Next',
    (relation) => {
      mockSelectedDate = '2026-12-30';
      mockData = day(
        '2026-12-30',
        [timed(1, 'Pay the rent', 20, 'upcoming'), timed(2, 'Old', 15, 'past')],
        relation,
      );
      const view = screen();
      expect(view.queryByTestId('plan-row-emphasis', { includeHiddenElements: true })).toBeNull();
      expect(view.queryByText(/Past start time|^Now$|^Next/)).toBeNull();
    },
  );

  test('"Times in <zone>" is added when the item is in another zone', () => {
    mockData = day('2026-12-22', [
      timed(1, 'Call Paris', 20, 'upcoming', {
        timezone: 'Europe/Paris',
        scheduled_end_at: '2026-12-22T21:00:00Z',
      }),
    ]);
    const view = screen();
    expect(view.getByText('Until 10:00 PM · Times in Europe/Paris')).toBeTruthy();
  });

  test('an end on a later day names the day', () => {
    mockData = day('2026-12-22', [
      timed(1, 'Overnight', 20, 'upcoming', { scheduled_end_at: '2026-12-23T17:00:00Z' }),
    ]);
    expect(screen().getByText('Until tomorrow, 12:00 PM')).toBeTruthy();
  });

  describe('summary line', () => {
    test('today: items left and the next time', () => {
      mockData = day('2026-12-22', [
        timed(1, 'Pay the rent', 20, 'upcoming'),
        anytime(2, 'Call mom'),
        done(3, 'Send invoice', '2026-12-22T14:00:00Z'),
      ]);
      expect(screen().getByText('2 left · next at 3:00 PM')).toBeTruthy();
    });
    test('today: items past their start time come first', () => {
      mockData = day('2026-12-22', [
        timed(1, 'Late', 15, 'past'),
        timed(2, 'Later', 16, 'past'),
        timed(3, 'Pay the rent', 20, 'upcoming'),
      ]);
      expect(screen().getByText('3 left · 2 past their start time')).toBeTruthy();
    });
    test('today: no set times', () => {
      mockData = day('2026-12-22', [anytime(1, 'Call mom')]);
      expect(screen().getByText('1 left · no set times')).toBeTruthy();
    });
    test('a future day: N planned', () => {
      mockSelectedDate = '2026-12-30';
      mockData = day('2026-12-30', [anytime(1, 'a'), anytime(2, 'b'), anytime(3, 'c')], 'future');
      expect(screen().getByText('3 planned')).toBeTruthy();
    });
    test('a past day: N not finished', () => {
      mockSelectedDate = '2026-12-10';
      mockData = day('2026-12-10', [anytime(1, 'a'), anytime(2, 'b')], 'past');
      expect(screen().getByText('2 not finished')).toBeTruthy();
    });
    test('a finished day', () => {
      mockData = day('2026-12-22', [done(1, 'a', '2026-12-22T14:00:00Z')]);
      const view = screen();
      expect(view.getByText('Everything planned for this day is done.')).toBeTruthy();
      // Only the green footer is left in the card.
      expect(view.queryByRole('button', { name: /^View / })).toBeNull();
      expect(view.getByRole('button', { name: '1 completed' })).toBeTruthy();
    });
    test('with more pages the line keeps to the server count', () => {
      mockMore = true;
      mockData = day('2026-12-22', [timed(1, 'Pay the rent', 20, 'upcoming')], 'current', {
        total: 9,
        remaining: 9,
      });
      expect(screen().getByText('9 left')).toBeTruthy();
    });
  });

  describe('completing from Plan', () => {
    test.each([
      ['today', '2026-12-22', 'current'],
      ['a past day', '2026-12-10', 'past'],
      ['a future day', '2026-12-30', 'future'],
    ] as const)('the circle completes through the row path on %s', (_name, date, relation) => {
      mockSelectedDate = date;
      mockData = day(date, [anytime(1, 'Call mom')], relation);
      const view = screen();
      fireEvent.press(view.getByRole('button', { name: 'Complete Call mom' }));
      expect(mockComplete).toHaveBeenCalledWith(id(1));
      expect(mockOpen).not.toHaveBeenCalled();
    });

    test('tapping the row opens the item', () => {
      mockData = day('2026-12-22', [anytime(1, 'Call mom')]);
      const view = screen();
      fireEvent.press(view.getByRole('button', { name: 'View Call mom' }));
      expect(mockOpen).toHaveBeenCalledWith('plan_item.view', id(1));
    });
  });

  describe('completed footer', () => {
    const items = () => [
      anytime(1, 'Call mom'),
      done(2, 'Send invoice', '2026-12-22T14:00:00Z'),
      done(3, 'Book flights', '2026-12-22T16:30:00Z'),
    ];
    test('says "N completed" from the summary, opens and closes, and lists title and time', () => {
      mockData = day('2026-12-22', items());
      const view = screen();
      const footer = view.getByRole('button', { name: '2 completed' });
      expect(footer.props.accessibilityState).toMatchObject({ expanded: false });
      expect(view.queryByText('Send invoice')).toBeNull();
      fireEvent.press(footer);
      expect(
        view.getByRole('button', { name: '2 completed' }).props.accessibilityState,
      ).toMatchObject({
        expanded: true,
      });
      expect(view.getByText('Send invoice')).toBeTruthy();
      expect(view.getByText('9:00 AM')).toBeTruthy();
      expect(view.getByText('Book flights')).toBeTruthy();
      expect(view.getByText('11:30 AM')).toBeTruthy();
      fireEvent.press(view.getByRole('button', { name: 'View Book flights' }));
      expect(mockOpen).toHaveBeenCalledWith('plan_item.view', id(3));
      fireEvent.press(view.getByRole('button', { name: '2 completed' }));
      expect(view.queryByText('Send invoice')).toBeNull();
    });
    test('the count comes from the summary even when only some are loaded', () => {
      mockData = day('2026-12-22', items(), 'current', { completed: 8, total: 9, remaining: 1 });
      expect(screen().getByRole('button', { name: '8 completed' })).toBeTruthy();
    });
    test('is hidden when nothing is completed', () => {
      mockData = day('2026-12-22', [anytime(1, 'Call mom')]);
      expect(screen().queryByRole('button', { name: /completed$/ })).toBeNull();
    });
    test('starts closed again on another date', () => {
      mockData = day('2026-12-22', items());
      const view = screen();
      fireEvent.press(view.getByRole('button', { name: '2 completed' }));
      fireEvent.press(view.getByRole('button', { name: 'Show Monday, December 21, 2026' }));
      expect(view.queryByText('Send invoice')).toBeNull();
    });
  });

  describe('more than one page', () => {
    test('"Show more" sits inside the card and loads the next page; no "loaded" texts', () => {
      mockMore = true;
      mockData = day('2026-12-22', [anytime(1, 'Call mom')], 'current', {
        total: 60,
        remaining: 60,
      });
      const view = screen();
      expect(view.queryByText(/loaded/)).toBeNull();
      fireEvent.press(view.getByRole('button', { name: 'Show more' }));
      expect(mockLoad).toHaveBeenCalledTimes(1);
    });
    test('no "Show more" on the last page', () => {
      mockData = day('2026-12-22', [anytime(1, 'Call mom')]);
      expect(screen().queryByRole('button', { name: 'Show more' })).toBeNull();
    });
    test('a failed page keeps the day and offers the first-page reload', async () => {
      mockData = day('2026-12-22', [anytime(1, 'Call mom')]);
      mockError = new ApiError('http', 'private-error', {
        status: 422,
        code: 'request_validation_failed',
        requestId: 'safe-plan',
      });
      mockMore = true;
      const view = screen();
      expect(
        view.getByText('Refresh failed · showing confirmed information for this date'),
      ).toBeTruthy();
      expect(
        view.getByRole('button', { name: 'Show more' }).props.accessibilityState,
      ).toMatchObject({
        disabled: true,
      });
      await act(async () =>
        fireEvent.press(view.getByRole('button', { name: 'Reload date from first page' })),
      );
      expect(mockRefresh).toHaveBeenCalled();
      expect(view.queryByText('private-error')).toBeNull();
      expect(view.getByText('Support ID: safe-plan')).toBeTruthy();
    });
  });
});

describe('states', () => {
  test('offline with nothing loaded', () => {
    mockData = undefined;
    mockOffline = true;
    const view = screen();
    expect(view.getByText('You’re offline')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'Try again' }));
    expect(mockRefresh).toHaveBeenCalled();
  });
  test('loading shows skeletons', () => {
    mockData = undefined;
    const view = screen();
    expect(view.getByLabelText('Loading Plan Insight')).toBeTruthy();
  });
  test.each(['light', 'dark'] as const)('a full day renders in %s', (mode) => {
    mockData = day('2026-12-22', [
      timed(1, 'Pay the rent', 20, 'upcoming'),
      anytime(2, 'Call mom'),
    ]);
    const view = screen(mode);
    expect(view.getByText('Pay the rent')).toBeTruthy();
  });
});

describe('timeline and free time', () => {
  // The test clock is 10:00 AM in New York. 20:00Z is 3:00 PM, 21:00Z is 4:00 PM.
  const rent = () =>
    timed(1, 'Pay the rent', 20, 'upcoming', { scheduled_end_at: '2026-12-22T20:30:00Z' });
  const coffee = () =>
    timed(2, 'Coffee with Sam', 21, 'upcoming', { scheduled_end_at: '2026-12-22T23:00:00Z' });

  test('each timed task has its start time at the left and "Until" in its card; gaps are dashed buttons', () => {
    mockData = day('2026-12-22', [rent(), coffee()]);
    const view = screen();
    expect(view.getByText('3:00 PM')).toBeTruthy();
    expect(view.getByText('4:00 PM')).toBeTruthy();
    expect(view.getByText('Until 3:30 PM')).toBeTruthy();
    expect(view.getByText('Until 6:00 PM')).toBeTruthy();
    expect(view.getByText('Free 10:00 AM to 3:00 PM')).toBeTruthy();
    expect(view.getByText('Free 3:30 to 4:00 PM')).toBeTruthy();
    expect(view.getByText('Free 6:00 to 10:00 PM')).toBeTruthy();
  });

  test('a gap is spoken "Free from 3:30 to 4:00 PM. Add a task." and opens New item with that start', () => {
    mockData = day('2026-12-22', [rent(), coffee()]);
    const view = screen();
    fireEvent.press(view.getByRole('button', { name: 'Free from 3:30 to 4:00 PM. Add a task.' }));
    expect(mockOpen).toHaveBeenCalledWith('plan_item.create', undefined, {
      startAt: '2026-12-22T15:30:00-05:00',
    });
  });

  test('tasks of an hour or more are taller, up to 96; shorter ones are 66', () => {
    mockData = day('2026-12-22', [rent(), coffee()]);
    const view = screen();
    const heights = view
      .getAllByTestId('plan-timeline')[0]!
      .findAll(
        (node) =>
          typeof node.props.style !== 'undefined' &&
          StyleSheet.flatten(node.props.style)?.minHeight >= 66 &&
          StyleSheet.flatten(node.props.style)?.minHeight <= 96,
      )
      .map((node) => StyleSheet.flatten(node.props.style).minHeight);
    expect(heights).toContain(96);
    expect(heights).toContain(66);
  });

  test('overlapping tasks follow one another in start order, with no columns', () => {
    mockData = day('2026-12-22', [
      timed(1, 'Second', 20, 'upcoming', { scheduled_end_at: '2026-12-22T22:00:00Z' }),
      timed(2, 'First', 19, 'upcoming', { scheduled_end_at: '2026-12-22T21:00:00Z' }),
    ]);
    const view = screen();
    const names = view
      .getAllByRole('button')
      .map((button) => button.props.accessibilityLabel as string)
      .filter((label) => /^View (First|Second)/.test(label));
    expect(names.map((label) => label.split(',')[0])).toEqual(['View First', 'View Second']);
  });

  test('a task outside the 8 AM to 10 PM window still shows', () => {
    mockData = day('2026-12-22', [timed(1, 'Early bird', 10, 'past')]);
    expect(screen().getByRole('button', { name: /^View Early bird/ })).toBeTruthy();
  });

  test.each([
    [
      'more pages',
      () => {
        mockMore = true;
      },
    ],
    [
      'offline',
      () => {
        mockOffline = true;
      },
    ],
    [
      'a failed refresh',
      () => {
        mockError = new ApiError('network', 'Network down.');
      },
    ],
  ])('there are no gaps while %s', (_name, change) => {
    mockData = day('2026-12-22', [rent(), coffee()]);
    change();
    const view = screen();
    expect(view.queryByText(/^Free /)).toBeNull();
    expect(view.getByText('3:00 PM')).toBeTruthy();
  });

  test('a past date has no gaps', () => {
    mockSelectedDate = '2026-12-20';
    mockData = day(
      '2026-12-20',
      [timed(1, 'Old', 20, 'past', { scheduled_start_at: '2026-12-20T20:00:00Z' })],
      'past',
    );
    expect(screen().queryByText(/^Free /)).toBeNull();
  });

  test('a future date offers the whole window', () => {
    mockSelectedDate = '2026-12-24';
    mockData = day(
      '2026-12-24',
      [
        timed(1, 'Later', 20, 'upcoming', {
          scheduled_start_at: '2026-12-24T20:00:00Z',
          scheduled_end_at: '2026-12-24T21:00:00Z',
        }),
      ],
      'future',
    );
    const view = screen();
    expect(view.getByText('Free 8:00 AM to 3:00 PM')).toBeTruthy();
    expect(view.getByText('Free 4:00 to 10:00 PM')).toBeTruthy();
  });
});

describe('Plan my day card', () => {
  const insightLabel = 'Plan Insight';
  const dayWith = (items: PlanDayItem[]) => {
    mockData = {
      ...day('2026-12-22', items),
      insight: {
        ...planFixture().insight,
        code: 'current_upcoming' as const,
        plan_item_id: items[0]!.id,
        recommendation: 'Server recommendation',
        reason: 'Server reason.',
        action: 'plan_item.view' as const,
      },
    };
  };
  const rent = () =>
    timed(1, 'Pay the rent', 20, 'upcoming', { scheduled_end_at: '2026-12-22T20:30:00Z' });

  test('replaces the insight card when untimed tasks fit', () => {
    dayWith([rent(), anytime(2, 'Call mom'), anytime(3, 'Buy groceries')]);
    const view = screen();
    expect(view.getByText('2 tasks have no time')).toBeTruthy();
    expect(view.getByText('I found room for both.')).toBeTruthy();
    expect(view.queryByText(insightLabel)).toBeNull();
    fireEvent.press(view.getByRole('button', { name: 'Plan my day' }));
    expect(view.getByText('Plan my day sheet')).toBeTruthy();
  });

  test('one task: "1 task has no time", "I found room for it."', () => {
    dayWith([rent(), anytime(2, 'Call mom')]);
    const view = screen();
    expect(view.getByText('1 task has no time')).toBeTruthy();
    expect(view.getByText('I found room for it.')).toBeTruthy();
  });

  test('some fit: "1 of 2 fits this day."', () => {
    // From now (10:00 AM) a task holds the day until 9:30 PM: only 30 minutes are left.
    dayWith([
      timed(1, 'Long block', 15, 'ongoing', { scheduled_end_at: '2026-12-23T02:30:00Z' }),
      anytime(3, 'Call mom'),
      anytime(4, 'Buy groceries'),
    ]);
    const view = screen();
    expect(view.getByText('2 tasks have no time')).toBeTruthy();
    expect(view.getByText('1 of 2 fits this day.')).toBeTruthy();
  });

  test.each([
    [
      'there are more pages',
      () => {
        mockMore = true;
      },
    ],
    [
      'the phone is offline',
      () => {
        mockOffline = true;
      },
    ],
    [
      'a refresh failed',
      () => {
        mockError = new ApiError('network', 'Network down.');
      },
    ],
  ])('the insight card shows exactly as before when %s', (_name, change) => {
    dayWith([rent(), anytime(2, 'Call mom')]);
    change();
    const view = screen();
    expect(view.queryByTestId('plan-my-day-card')).toBeNull();
    expect(view.getByText(insightLabel)).toBeTruthy();
    expect(view.getAllByText('Pay the rent').length).toBeGreaterThan(0);
  });

  test('the insight card stays for a past date, a day with no untimed task, and a day with no room', () => {
    mockSelectedDate = '2026-12-20';
    mockData = {
      ...day('2026-12-20', [anytime(2, 'Call mom')], 'past'),
      insight: {
        ...planFixture().insight,
        recommendation: 'Server recommendation',
        reason: 'Server reason.',
      },
    };
    const past = screen();
    expect(past.queryByTestId('plan-my-day-card')).toBeNull();
    expect(past.getByText(insightLabel)).toBeTruthy();
    past.unmount();
    mockSelectedDate = '2026-12-22';
    dayWith([rent()]);
    const none = screen();
    expect(none.queryByTestId('plan-my-day-card')).toBeNull();
    none.unmount();
    dayWith([
      timed(1, 'All day', 13, 'ongoing', { scheduled_end_at: '2026-12-23T04:00:00Z' }),
      anytime(2, 'Call mom'),
    ]);
    const full = screen();
    expect(full.queryByTestId('plan-my-day-card')).toBeNull();
    expect(full.getByText(insightLabel)).toBeTruthy();
  });
});
