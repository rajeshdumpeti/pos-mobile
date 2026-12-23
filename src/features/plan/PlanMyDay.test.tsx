import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import { wallTimeCandidates } from '@/features/today/presentation';
import { PlanMyDaySheet, planMyDayCopy } from './PlanMyDay';
import { suggestTimes } from './daySuggestions';
import { toGap } from './freeTime';
import { dayItem } from './testFixtures';
import type { PlanDayItem } from './validation';

const NY = 'America/New_York';
const DATE = '2026-12-23';
const at = (clock: string) => wallTimeCandidates(DATE, clock, NY)[0]!;
const ms = (clock: string) => Date.parse(at(clock));

const mockUpdate = jest.fn();
let mockOffline = false;
jest.mock('@/features/today/PlanningProvider', () => ({
  ...jest.requireActual('@/features/today/PlanningProvider'),
  usePlanning: () => ({
    account: 'acct',
    credential: () => 'credential',
    recover: jest.fn(async () => undefined),
    service: { update: mockUpdate },
  }),
}));
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => (mockOffline ? 'offline' : 'online'),
}));
let mockPickClock = '16:00';
jest.mock('@/features/today/NativePicker', () => ({
  NativePicker: ({
    onConfirmWall,
    onClose,
  }: {
    onConfirmWall: (wall: { date: string; clock: string }) => void;
    onClose: () => void;
  }) => {
    const { Pressable: MockPressable, Text: MockText } = jest.requireActual('react-native');
    return (
      <MockPressable
        accessibilityRole="button"
        accessibilityLabel="Confirm picked time"
        onPress={() => {
          onConfirmWall({ date: '2026-12-23', clock: mockPickClock });
          onClose();
        }}
      >
        <MockText>picker</MockText>
      </MockPressable>
    );
  },
}));

const task = (n: number, title: string, priority = false, version = n): PlanDayItem =>
  dayItem({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    title,
    timezone: NY,
    scheduled_for_date: DATE,
    is_priority: priority,
    version,
  });

const onClose = jest.fn(),
  onSaved = jest.fn();
let nowAt = new Date(at('08:00')).getTime();

function open(
  tasks: PlanDayItem[],
  gaps = [toGap(ms('09:00'), ms('12:00'), NY)],
  held: {
    title: string;
    scheduled_start_at: string | null;
    scheduled_end_at: string | null;
  }[] = [],
) {
  const { suggestions } = suggestTimes(
    tasks.map((t) => ({ id: t.id, title: t.title, priority: t.is_priority })),
    gaps,
  );
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference="light">
          <PlanMyDaySheet
            visible
            onClose={onClose}
            zone={NY}
            tasks={tasks}
            suggestions={suggestions}
            held={held}
            now={() => new Date(nowAt)}
            onSaved={onSaved}
          />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}
const add = (name: RegExp | string = /^Add \d times?$/) =>
  act(async () => fireEvent.press(screen.getByRole('button', { name })));

beforeEach(() => {
  jest.clearAllMocks();
  mockOffline = false;
  mockPickClock = '16:00';
  nowAt = new Date(at('08:00')).getTime();
  mockUpdate.mockResolvedValue({});
});

describe('Plan my day card words', () => {
  it.each([
    [2, 2, '2 tasks have no time', 'I found room for both.'],
    [1, 1, '1 task has no time', 'I found room for it.'],
    [2, 1, '2 tasks have no time', '1 of 2 fits this day.'],
    [3, 3, '3 tasks have no time', 'I found room for all of them.'],
  ])('%i tasks, %i fit', (count, fits, headline, line) => {
    expect(planMyDayCopy(count, fits)).toEqual({ headline, line });
  });
});

describe('Plan my day sheet', () => {
  it('says what it does, lists each task with its time and does not change anything yet', () => {
    open([task(1, 'Call mom'), task(2, 'Buy groceries')]);
    expect(screen.getByRole('header', { name: 'Plan my day' })).toBeTruthy();
    expect(
      screen.getByText('These fit in your free time. Change or untick any of them.'),
    ).toBeTruthy();
    expect(screen.getByText('Nothing changes until you tap Add.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Call mom, 9:00 AM. Change time' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Buy groceries, 9:30 AM. Change time' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add 2 times' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeTruthy();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('Add saves each task on its own with expected_version and only its start time', async () => {
    open([task(1, 'Call mom', false, 7), task(2, 'Buy groceries', false, 3)]);
    await add();
    expect(mockUpdate).toHaveBeenCalledTimes(2);
    expect(mockUpdate).toHaveBeenNthCalledWith(1, 'credential', task(1, 'x').id, {
      expected_version: 7,
      scheduled_start_at: '2026-12-23T09:00:00-05:00',
    });
    expect(mockUpdate.mock.calls[1]![2]).toEqual({
      expected_version: 3,
      scheduled_start_at: '2026-12-23T09:30:00-05:00',
    });
    for (const call of mockUpdate.mock.calls)
      expect(Object.keys(call[2])).not.toContain('scheduled_end_at');
    expect(onSaved).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('unticking a task leaves it out, and the button counts the ticked ones', async () => {
    open([task(1, 'Call mom'), task(2, 'Buy groceries')]);
    fireEvent.press(screen.getByRole('checkbox', { name: 'Call mom' }));
    expect(screen.getByRole('button', { name: 'Add 1 time' })).toBeTruthy();
    await add('Add 1 time');
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockUpdate.mock.calls[0]![1]).toBe(task(2, 'x').id);
  });

  it('with everything unticked Add is disabled', () => {
    open([task(1, 'Call mom')]);
    fireEvent.press(screen.getByRole('checkbox', { name: 'Call mom' }));
    expect(
      screen.getByRole('button', { name: 'Add 0 times' }).props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });
  });

  it('tapping a time opens the time picker; the chosen time replaces the suggestion', async () => {
    open([task(1, 'Call mom')]);
    fireEvent.press(screen.getByRole('button', { name: 'Call mom, 9:00 AM. Change time' }));
    await act(async () =>
      fireEvent.press(
        screen.getByLabelText('Confirm picked time', { includeHiddenElements: true }),
      ),
    );
    expect(screen.getByRole('button', { name: 'Call mom, 4:00 PM. Change time' })).toBeTruthy();
    await add('Add 1 time');
    expect(mockUpdate.mock.calls[0]![2].scheduled_start_at).toBe('2026-12-23T16:00:00-05:00');
  });

  it('a changed time that overlaps another task is allowed, with a note naming it', async () => {
    const held = [
      { title: 'Pay the rent', scheduled_start_at: at('15:00'), scheduled_end_at: at('16:00') },
    ];
    open([task(1, 'Call mom')], [toGap(ms('09:00'), ms('12:00'), NY)], held);
    mockPickClock = '15:15';
    fireEvent.press(screen.getByRole('button', { name: 'Call mom, 9:00 AM. Change time' }));
    await act(async () =>
      fireEvent.press(
        screen.getByLabelText('Confirm picked time', { includeHiddenElements: true }),
      ),
    );
    expect(screen.getByText('Overlaps Pay the rent')).toBeTruthy();
    await add('Add 1 time');
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('two tasks moved onto the same time note each other', async () => {
    open([task(1, 'Call mom'), task(2, 'Buy groceries')]);
    mockPickClock = '09:15';
    fireEvent.press(screen.getByRole('button', { name: 'Buy groceries, 9:30 AM. Change time' }));
    await act(async () =>
      fireEvent.press(
        screen.getByLabelText('Confirm picked time', { includeHiddenElements: true }),
      ),
    );
    expect(screen.getByText('Overlaps Call mom')).toBeTruthy();
  });

  it('tasks that do not fit are listed as "No room this day" and are never saved', async () => {
    open(
      [task(1, 'Call mom'), task(2, 'Buy groceries'), task(3, 'Water plants')],
      [toGap(ms('09:00'), ms('10:00'), NY)],
    );
    expect(screen.getByText('No room this day')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add 2 times' })).toBeTruthy();
    await add('Add 2 times');
    expect(mockUpdate).toHaveBeenCalledTimes(2);
    expect(mockUpdate.mock.calls.map((call) => call[1])).not.toContain(task(3, 'x').id);
  });

  it('a suggested time that has passed is asked about again instead of saved', async () => {
    open([task(1, 'Call mom')]);
    nowAt = new Date(at('09:10')).getTime();
    await add('Add 1 time');
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(
      screen.getByText('Some times have already passed. Check the times, then tap Add again.'),
    ).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('if some fail: "Added 1 of 2", the failed one stays with Try again, and the saved one is never sent again', async () => {
    mockUpdate
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new ApiError('http', 'Changed elsewhere.', { status: 409 }));
    open([task(1, 'Call mom'), task(2, 'Buy groceries')]);
    await add();
    expect(screen.getByText('Added 1 of 2')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^Call mom,/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Buy groceries,/ })).toBeTruthy();
    expect(onSaved).toHaveBeenCalled();
    mockUpdate.mockResolvedValue({});
    await add('Try again');
    expect(mockUpdate).toHaveBeenCalledTimes(3);
    expect(mockUpdate.mock.calls[2]![1]).toBe(task(2, 'x').id);
    expect(onClose).toHaveBeenCalled();
  });

  it('offline: Add is disabled and the sheet says so', () => {
    mockOffline = true;
    open([task(1, 'Call mom')]);
    expect(screen.getByText('Offline · connect to add these times')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Add 1 time' }).props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });
  });

  it('Not now closes without saving', () => {
    open([task(1, 'Call mom')]);
    fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    expect(onClose).toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
