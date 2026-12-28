import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { TextInput as NativeTextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { PlanItemFormScreen } from './PlanItemFormScreen';
import { wallTimeCandidates } from './presentation';
import { resolveTimeZone } from './time';
import type { PlanContext } from '@/features/plan/calendar';
import { createCreationCoordinator } from './creation';
import type { SavedPlanDraft } from './PlanningProvider';
import { itemFixture, itemId } from './testFixtures';
import { setVoicePrefill, takeVoicePrefill } from '@/features/voice/prefill';
const mockCreate = jest.fn(),
  mockUpdate = jest.fn(),
  mockBack = jest.fn(),
  mockReplace = jest.fn();
const mockFocus = jest.spyOn(NativeTextInput.prototype, 'focus');
const mockListeners = new Map<string, Set<(event: { data: { closing: boolean } }) => void>>();
const mockNavigation = {
  dispatch: jest.fn(),
  isFocused: jest.fn(() => true),
  addListener: jest.fn(
    (name: string, listener: (event: { data: { closing: boolean } }) => void) => {
      const listeners = mockListeners.get(name) ?? new Set();
      listeners.add(listener);
      mockListeners.set(name, listeners);
      return () => listeners.delete(listener);
    },
  ),
};
function emitNavigation(name: string, closing = false) {
  act(() => mockListeners.get(name)?.forEach((listener) => listener({ data: { closing } })));
}
let mockItem: ReturnType<typeof itemFixture> | undefined;
const mockDrafts = new Map<string, SavedPlanDraft>();
let mockCreation = createCreationCoordinator();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, navigate: jest.fn(), canGoBack: () => false }),
  useNavigation: () => mockNavigation,
}));
jest.mock('expo-router/react-navigation', () => ({ usePreventRemove: jest.fn() }));
jest.mock('./NativePicker', () => ({ NativePicker: () => null }));
jest.mock('@/navigation', () => ({
  routes: { app: { index: '/', plan: '/plan', planItem: '/plan-item' } },
  useSafeNavigation: () => ({ backOrReplace: mockBack }),
}));
jest.mock('./PlanningProvider', () => ({
  usePlanning: () => ({ creation: mockCreation, drafts: mockDrafts, current: () => true }),
}));
jest.mock('./usePlanItem', () => ({
  usePlanItem: () => ({ data: mockItem, isPending: false, refetch: jest.fn() }),
}));
const mockUseMutations = jest.fn((..._args: unknown[]) => ({
  busy: false,
  create: mockCreate,
  update: mockUpdate,
  reviewRequired: false,
}));
jest.mock('./usePlanMutations', () => ({
  usePlanMutations: (...args: unknown[]) => mockUseMutations(...args),
}));
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => 'online',
}));
function screen(
  edit = false,
  context?: PlanContext,
  entrySource?: 'manual' | 'quick_log',
  prefillStart?: string,
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <PlanItemFormScreen
          mode={edit ? 'edit' : 'create'}
          id={edit ? itemId : undefined}
          context={context}
          entrySource={entrySource}
          prefillStart={prefillStart}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  mockListeners.clear();
  mockNavigation.isFocused.mockReturnValue(true);
  mockDrafts.clear();
  mockItem = undefined;
  mockCreation = createCreationCoordinator();
  mockCreate.mockResolvedValue(itemFixture());
  mockUpdate.mockResolvedValue(itemFixture({ version: 2 }));
});
test('accessible field validation blocks invalid creation then submits a deliberate intent', async () => {
  const view = screen();
  fireEvent.press(view.getByRole('button', { name: 'Add to today' }));
  await waitFor(() =>
    expect(view.getByLabelText('What do you want to do?').props.accessibilityHint).toBe(
      'Add a title (up to 200 characters).',
    ),
  );
  expect(mockCreate).not.toHaveBeenCalled();
  fireEvent.changeText(view.getByLabelText('What do you want to do?'), 'Prepare report');
  fireEvent.press(view.getByRole('button', { name: 'Add to today' }));
  await waitFor(() =>
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Prepare report',
        scheduled_start_at: null,
        scheduled_end_at: null,
      }),
    ),
  );
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/plan-item', params: { id: itemId } }),
  );
});
test('editing preserves expected version and explicitly clears optional scheduling', async () => {
  mockItem = itemFixture({
    version: 7,
    scheduled_start_at: '2026-10-02T22:00:00.123Z',
    scheduled_end_at: '2026-10-02T23:00:00Z',
  });
  const view = screen(true);
  await waitFor(() => expect(view.getByRole('button', { name: 'Starts, 6:00 PM' })).toBeTruthy());
  fireEvent.press(view.getByRole('switch', { name: 'Set a time' }));
  fireEvent.press(view.getByRole('button', { name: 'Save changes' }));
  await waitFor(() =>
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        expected_version: 7,
        scheduled_start_at: null,
        scheduled_end_at: null,
      }),
    ),
  );
  await waitFor(() => expect(mockBack).toHaveBeenCalledWith('/'));
});

test('untouched title stays neutral and a dismissed draft restores without a save', async () => {
  const view = screen();
  expect(view.getByLabelText('What do you want to do?').props.accessibilityHint).toBeUndefined();
  expect(view.queryByLabelText('Timezone')).toBeNull();
  expect(view.queryByLabelText('Assigned date')).toBeNull();
  fireEvent.changeText(view.getByLabelText('What do you want to do?'), 'Keep this draft');
  view.unmount();
  const restored = screen();
  expect(restored.getByLabelText('What do you want to do?').props.value).toBe('Keep this draft');
  expect(mockCreate).not.toHaveBeenCalled();
  expect(mockUpdate).not.toHaveBeenCalled();
});
test('restored edit keeps its original version until reconciliation', async () => {
  mockDrafts.set(`edit:${itemId}`, {
    values: {
      title: 'Unsaved change',
      date: '2026-10-02',
      timezone: 'America/New_York',
      scheduled: false,
      start: '',
      end: '',
      priority: true,
    },
    version: 3,
  });
  mockItem = itemFixture({ version: 8 });
  const view = screen(true);
  fireEvent.press(view.getByRole('button', { name: 'Save changes' }));
  await waitFor(() =>
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ expected_version: 3, title: 'Unsaved change' }),
    ),
  );
});

test('autofocus blur alone stays neutral; an interacted empty title shows validation', () => {
  const view = screen();
  fireEvent(view.getByLabelText('What do you want to do?'), 'blur');
  expect(view.getByLabelText('What do you want to do?').props.accessibilityHint).toBeUndefined();
  fireEvent.changeText(view.getByLabelText('What do you want to do?'), '');
  fireEvent(view.getByLabelText('What do you want to do?'), 'blur');
  expect(view.getByLabelText('What do you want to do?').props.accessibilityHint).toBe(
    'Add a title (up to 200 characters).',
  );
  expect(mockCreate).not.toHaveBeenCalled();
});

afterEach(() => jest.useRealTimers());

test('title focuses only after modal presentation and the keyboard settling delay', () => {
  jest.useFakeTimers();
  const view = screen();
  act(() => jest.advanceTimersByTime(1000));
  expect(mockFocus).not.toHaveBeenCalled();
  emitNavigation('transitionEnd');
  act(() => jest.advanceTimersByTime(179));
  expect(mockFocus).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(1));
  expect(mockFocus).toHaveBeenCalledTimes(1);
  view.unmount();
});

test.each(['blur', 'transitionStart', 'unmount'])(
  'pending title focus is cancelled on %s',
  (event) => {
    jest.useFakeTimers();
    const view = screen();
    emitNavigation('transitionEnd');
    if (event === 'unmount') view.unmount();
    else emitNavigation(event, true);
    act(() => jest.advanceTimersByTime(180));
    expect(mockFocus).not.toHaveBeenCalled();
    view.unmount();
    expect([...mockListeners.values()].every((listeners) => listeners.size === 0)).toBe(true);
  },
);

test('closing transitions and edit forms do not autofocus', () => {
  jest.useFakeTimers();
  const view = screen();
  emitNavigation('transitionEnd', true);
  act(() => jest.advanceTimersByTime(180));
  expect(mockFocus).not.toHaveBeenCalled();
  view.unmount();
  mockItem = itemFixture();
  const edit = screen(true);
  emitNavigation('transitionEnd');
  act(() => jest.advanceTimersByTime(180));
  expect(mockFocus).not.toHaveBeenCalled();
  edit.unmount();
});

test('Plan creation defaults to selected date, unscheduled and non-priority, then returns to that date', async () => {
  const context: PlanContext = { origin: 'plan', selectedDate: '2026-11-01' };
  const view = screen(false, context);
  fireEvent.changeText(view.getByLabelText('What do you want to do?'), 'Prepare report');
  // The button names the selected day (a past day here, so a short date).
  fireEvent.press(view.getByRole('button', { name: 'Add to Nov 1' }));
  await waitFor(() =>
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduled_for_date: context.selectedDate,
        timezone: expect.any(String),
        scheduled_start_at: null,
        scheduled_end_at: null,
        is_priority: false,
      }),
    ),
  );
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/plan',
      params: { selectedDate: context.selectedDate },
    }),
  );
});

test('creates carry the entry source of the path that opened the form', () => {
  screen();
  expect(mockUseMutations).toHaveBeenLastCalledWith(undefined, { entrySource: 'manual' });
  screen(false, undefined, 'quick_log');
  expect(mockUseMutations).toHaveBeenLastCalledWith(undefined, { entrySource: 'quick_log' });
});
test('Type it instead from voice fills the new form once, from memory, and is then cleared', () => {
  setVoicePrefill({ title: 'Workout', priority: true });
  const first = screen();
  expect(first.getByDisplayValue('Workout')).toBeTruthy();
  expect(takeVoicePrefill()).toBeUndefined();
  first.unmount();
  const second = screen();
  expect(second.queryByDisplayValue('Workout')).toBeNull();
});
test('a voice prefill never leaks into an edit form', () => {
  setVoicePrefill({ title: 'Workout' });
  mockItem = itemFixture();
  const view = screen(true);
  expect(view.queryByDisplayValue('Workout')).toBeNull();
  expect(takeVoicePrefill()).toEqual({ title: 'Workout' });
});

test('the new look: X and "New item", one field label, two cards and no old headings', () => {
  const view = screen();
  expect(view.getByRole('header', { name: 'New item' })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Back from New item' })).toBeTruthy();
  expect(view.getByLabelText('What do you want to do?')).toBeTruthy();
  expect(view.getByRole('button', { name: /^Date, / })).toBeTruthy();
  expect(view.getByRole('switch', { name: 'Set a time' }).props.accessibilityState.checked).toBe(
    false,
  );
  const priority = view.getByRole('switch', { name: 'Priority' });
  expect(priority.props.accessibilityHint).toBe('Shown first on Today');
  expect(view.getByText('Shown first on Today')).toBeTruthy();
  for (const old of ['Essential', 'Importance', 'When', 'Title', 'Mark as a priority'])
    expect(view.queryByText(old)).toBeNull();
  fireEvent.press(view.getByRole('switch', { name: 'Set a time' }));
  expect(view.getByRole('button', { name: /^Starts, / })).toBeTruthy();
  expect(view.getByRole('button', { name: /^Ends, / })).toBeTruthy();
});

test('editing says Save changes and the screen is called Edit item', async () => {
  mockItem = itemFixture();
  const view = screen(true);
  expect(view.getByRole('header', { name: 'Edit item' })).toBeTruthy();
  expect(await view.findByRole('button', { name: 'Save changes' })).toBeTruthy();
  expect(view.queryByRole('button', { name: /^Add to / })).toBeNull();
});

test('a tapped free gap opens New item with "Set a time" on and the start filled; the end stays empty', async () => {
  mockCreate.mockResolvedValue(undefined);
  // Plan makes the start in the phone's own zone, so the test does too, wherever it runs.
  const start = wallTimeCandidates('2026-12-22', '15:30', resolveTimeZone()!)[0]!;
  const view = screen(false, { origin: 'plan', selectedDate: '2026-12-22' }, undefined, start);
  expect(view.getByRole('switch', { name: 'Set a time' }).props.accessibilityState.checked).toBe(
    true,
  );
  expect(view.getByRole('button', { name: 'Starts, 3:30 PM' })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Ends, No end time' })).toBeTruthy();
  fireEvent.changeText(view.getByLabelText('What do you want to do?'), 'Call mom');
  fireEvent.press(view.getByRole('button', { name: /^Add to / }));
  await waitFor(() => expect(mockCreate).toHaveBeenCalled());
  expect(mockCreate.mock.calls[0]![0]).toMatchObject({
    title: 'Call mom',
    scheduled_for_date: '2026-12-22',
    scheduled_start_at: start,
    scheduled_end_at: null,
  });
});

test('without a gap start the form opens as before: no time set', () => {
  const view = screen(false, { origin: 'plan', selectedDate: '2026-12-22' });
  expect(view.getByRole('switch', { name: 'Set a time' }).props.accessibilityState.checked).toBe(
    false,
  );
});
