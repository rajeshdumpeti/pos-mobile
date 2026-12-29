import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { DoItLaterSheet, MovedToast, type MovedTask } from './DoItLater';
import { itemFixture, itemId } from './testFixtures';
import { wallTimeCandidates } from './presentation';
import type { PlanItem } from './types';

const NY = 'America/New_York';
const at = (date: string, clock: string) => wallTimeCandidates(date, clock, NY)[0]!;

const mockUpdate = jest.fn();
let mockItem: PlanItem | undefined;
let mockOffline = false;
let mockFailure: { message: string; requestId?: string } | undefined;
let mockReview = false;
jest.mock('./usePlanItem', () => ({
  usePlanItem: () => ({ data: mockItem, isPending: !mockItem, error: null }),
}));
jest.mock('./usePlanMutations', () => ({
  usePlanMutations: () => ({
    update: mockUpdate,
    busy: false,
    failure: mockFailure,
    reviewRequired: mockReview,
  }),
}));
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => (mockOffline ? 'offline' : 'online'),
}));

const onClose = jest.fn(),
  onMoved = jest.fn(),
  onEdit = jest.fn();

function setNow(clock: string, date = '2026-12-22') {
  jest.useFakeTimers({
    now: new Date(at(date, clock)),
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });
}
const shell = (children: React.ReactNode) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, right: 0, bottom: 34, left: 0 },
    }}
  >
    <ThemeProvider preference="light">{children}</ThemeProvider>
  </SafeAreaProvider>
);
const sheet = () =>
  render(
    shell(
      <DoItLaterSheet
        id={itemId}
        title="Send the invoice"
        visible
        onClose={onClose}
        onMoved={onMoved}
        onEdit={onEdit}
      />,
    ),
  );
const task = (over: Partial<PlanItem> = {}) =>
  itemFixture({
    title: 'Send the invoice',
    scheduled_for_date: '2026-12-22',
    scheduled_start_at: at('2026-12-22', '13:00'),
    scheduled_end_at: at('2026-12-22', '14:00'),
    version: 4,
    ...over,
  });
const choice = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  mockItem = task();
  mockOffline = false;
  mockFailure = undefined;
  mockReview = false;
  mockUpdate.mockImplementation(async (payload: { expected_version: number }) => ({
    ...mockItem,
    version: payload.expected_version + 1,
  }));
  setNow('13:08');
});
afterEach(() => jest.useRealTimers());

describe('Do it later sheet', () => {
  it('is titled "Do it later", names the task and shows each choice with its time', () => {
    sheet();
    expect(screen.getByRole('header', { name: 'Do it later' })).toBeTruthy();
    expect(screen.getByText('Send the invoice')).toBeTruthy();
    expect(choice(/^In 1 hour, 2:10 PM$/)).toBeTruthy();
    expect(choice(/^This evening, 6:00 PM$/)).toBeTruthy();
    expect(choice(/^Tomorrow, 1:00 PM$/)).toBeTruthy();
    expect(choice(/^Pick a time$/)).toBeTruthy();
  });

  it('In 1 hour saves with expected_version and keeps the length, then reports the move', async () => {
    sheet();
    await act(async () => fireEvent.press(choice(/^In 1 hour/)));
    expect(mockUpdate).toHaveBeenCalledWith({
      expected_version: 4,
      scheduled_for_date: '2026-12-22',
      timezone: NY,
      scheduled_start_at: '2026-12-22T14:10:00-05:00',
      scheduled_end_at: '2026-12-22T15:10:00-05:00',
    });
    expect(onClose).toHaveBeenCalled();
    expect(onMoved).toHaveBeenCalledWith({
      id: itemId,
      message: 'Moved to 2:10 PM',
      before: {
        scheduled_for_date: '2026-12-22',
        timezone: NY,
        scheduled_start_at: at('2026-12-22', '13:00'),
        scheduled_end_at: at('2026-12-22', '14:00'),
      },
      version: 5,
    });
  });

  it('This evening saves 6:00 PM on today', async () => {
    sheet();
    await act(async () => fireEvent.press(choice(/^This evening/)));
    expect(mockUpdate.mock.calls[0][0]).toMatchObject({
      scheduled_for_date: '2026-12-22',
      scheduled_start_at: '2026-12-22T18:00:00-05:00',
      scheduled_end_at: '2026-12-22T19:00:00-05:00',
    });
  });

  it('Tomorrow keeps the wall-clock time and the length', async () => {
    sheet();
    await act(async () => fireEvent.press(choice(/^Tomorrow/)));
    expect(mockUpdate.mock.calls[0][0]).toMatchObject({
      scheduled_for_date: '2026-12-23',
      scheduled_start_at: '2026-12-23T13:00:00-05:00',
      scheduled_end_at: '2026-12-23T14:00:00-05:00',
    });
    expect(onMoved.mock.calls[0][0].message).toBe('Moved to tomorrow, 1:00 PM');
  });

  it('a task with no time stays without one when moved to tomorrow', async () => {
    mockItem = task({ scheduled_start_at: null, scheduled_end_at: null });
    sheet();
    await act(async () => fireEvent.press(choice(/^Tomorrow$/)));
    expect(mockUpdate.mock.calls[0][0]).toMatchObject({
      scheduled_for_date: '2026-12-23',
      scheduled_start_at: null,
      scheduled_end_at: null,
    });
    expect(onMoved.mock.calls[0][0].message).toBe('Moved to tomorrow');
  });

  it('hides In 1 hour when it would pass midnight, and This evening from 5:00 PM', () => {
    setNow('23:10');
    sheet();
    expect(screen.queryByRole('button', { name: /^In 1 hour/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^This evening/ })).toBeNull();
    expect(choice(/^Tomorrow/)).toBeTruthy();
  });

  it('Pick a time opens Edit item and saves nothing', () => {
    sheet();
    fireEvent.press(choice(/^Pick a time$/));
    expect(onEdit).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('a time that does not exist tomorrow opens Edit item instead of guessing', async () => {
    setNow('09:00', '2026-03-07');
    mockItem = task({
      scheduled_for_date: '2026-03-07',
      scheduled_start_at: at('2026-03-07', '02:30'),
      scheduled_end_at: null,
    });
    sheet();
    await act(async () => fireEvent.press(choice(/^Tomorrow/)));
    expect(onEdit).toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('a failed save keeps the sheet open, shows the message and reports no move', async () => {
    mockUpdate.mockResolvedValue(undefined);
    mockFailure = { message: 'Could not save.', requestId: 'req-1' };
    sheet();
    await act(async () => fireEvent.press(choice(/^In 1 hour/)));
    expect(screen.getByText('Could not save.')).toBeTruthy();
    expect(onMoved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('a version conflict asks to open Edit item to review', () => {
    mockReview = true;
    sheet();
    fireEvent.press(screen.getByRole('button', { name: 'Open Edit item' }));
    expect(onEdit).toHaveBeenCalled();
    // While a review is pending the quick choices do not save.
    fireEvent.press(choice(/^In 1 hour/));
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('offline disables the choices and says so', () => {
    mockOffline = true;
    sheet();
    expect(screen.getByText('Offline · connect to move this task')).toBeTruthy();
    fireEvent.press(choice(/^In 1 hour/));
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('a completed task cannot be moved', () => {
    mockItem = task({ completed_at: at('2026-12-22', '12:00') });
    sheet();
    expect(screen.getByText('This task is complete.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^In 1 hour/ })).toBeNull();
  });
});

describe('Moved toast and Undo', () => {
  const moved: MovedTask = {
    id: itemId,
    message: 'Moved to 2:10 PM',
    before: {
      scheduled_for_date: '2026-12-22',
      timezone: NY,
      scheduled_start_at: at('2026-12-22', '13:00'),
      scheduled_end_at: at('2026-12-22', '14:00'),
    },
    version: 5,
  };
  const toast = (onDone = jest.fn()) => render(shell(<MovedToast moved={moved} onDone={onDone} />));

  it('says what moved and offers Undo', () => {
    toast();
    expect(screen.getByText('Moved to 2:10 PM')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
  });

  it('Undo restores the old date and times against the new version', async () => {
    const done = jest.fn();
    toast(done);
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Undo' })));
    expect(mockUpdate).toHaveBeenCalledWith({
      expected_version: 5,
      scheduled_for_date: '2026-12-22',
      timezone: NY,
      // With the offset of the task's timezone: the server refuses a time in UTC.
      scheduled_start_at: '2026-12-22T13:00:00-05:00',
      scheduled_end_at: '2026-12-22T14:00:00-05:00',
    });
    expect(done).toHaveBeenCalled();
  });
});
