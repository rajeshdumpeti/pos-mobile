import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import * as Haptics from 'expo-haptics';
import { PlanItemDetailScreen } from './PlanItemDetailScreen';
import { itemFixture, itemId } from './testFixtures';
import { AfterwardsToast, forgetAfterwards } from './afterwards';
let mockItem = itemFixture();
const mockComplete = jest.fn();
const mockBack = jest.fn();
jest.mock('./usePlanItem', () => ({ usePlanItem: () => ({ data: mockItem, isPending: false }) }));
jest.mock('./usePlanMutations', () => ({
  usePlanMutations: () => ({ complete: mockComplete, update: mockUpdate, busy: false }),
}));
const mockUpdate = jest.fn();
const mockActions = { remove: jest.fn(), restore: jest.fn(), reopen: jest.fn() };
jest.mock('./board/data/useBoardActions', () => ({ useBoardActions: () => mockActions }));
let mockFocus: unknown = null;
jest.mock('@/features/focus/FocusProvider', () => ({ useFocus: () => ({ focus: mockFocus }) }));
jest.mock('@/features/focus/data/useFocusView', () => ({ useFocusView: () => ({ off: false }) }));
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate, canGoBack: () => true }),
}));
const mockOpen = jest.fn();
jest.mock('./usePlanAction', () => ({ usePlanAction: () => mockOpen }));
jest.mock('./useReturnFocus', () => ({ useReturnFocus: () => jest.fn() }));
jest.mock('@/navigation', () => ({
  routes: { app: { index: '/' } },
  useSafeNavigation: () => ({ backOrReplace: mockBack }),
}));
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => 'online',
}));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  NotificationFeedbackType: { Success: 'success' },
}));
function screen() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <PlanItemDetailScreen id={itemId} />
        <AfterwardsToast bottom={0} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}
beforeEach(() => {
  mockItem = itemFixture();
  mockFocus = null;
  forgetAfterwards();
  jest.clearAllMocks();
});
test('completion haptic waits for confirmed success and failed completion gives no haptic', async () => {
  mockComplete
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(
      itemFixture({ is_priority: false, completed_at: '2026-10-02T14:00:00Z' }),
    );
  const view = screen();
  fireEvent.press(view.getByRole('button', { name: 'Mark as done' }));
  await waitFor(() => expect(mockComplete).toHaveBeenCalledTimes(1));
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  fireEvent.press(view.getByRole('button', { name: 'Mark as done' }));
  await waitFor(() => expect(Haptics.notificationAsync).toHaveBeenCalledWith('success'));
});
test('confirmed detail is a record with no misleading disabled mutation controls', () => {
  mockItem = itemFixture({ is_priority: false, completed_at: '2026-10-02T14:00:00Z' });
  const view = screen();
  expect(view.getByText('This completion is confirmed.')).toBeTruthy();
  expect(view.getByText('No time scheduled')).toBeTruthy();
  expect(view.queryByRole('button', { name: 'Mark as done' })).toBeNull();
  expect(view.queryByRole('button', { name: 'Edit' })).toBeNull();
});

test('the header holds Back, "Task" and Edit; the only bottom button is Mark as done', () => {
  const view = screen();
  expect(view.getByRole('header', { name: 'Task' })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Back from Task' })).toBeTruthy();
  const edit = view.getByRole('button', { name: 'Edit' });
  fireEvent.press(edit);
  expect(mockOpen).toHaveBeenCalledWith('plan_item.update', itemId);
  expect(view.getAllByRole('button', { name: 'Edit' })).toHaveLength(1);
  expect(view.getByRole('button', { name: 'Mark as done' })).toBeTruthy();
});

test('the star is given and taken with one tap; Date and Time are rows', () => {
  mockItem = itemFixture({ is_priority: true });
  const view = screen();
  fireEvent.press(view.getByRole('checkbox', { name: 'Priority, It has a star' }));
  expect(mockUpdate).toHaveBeenCalledWith({ expected_version: 1, is_priority: false });
  expect(view.getByText('Date')).toBeTruthy();
  expect(view.getByText('Time')).toBeTruthy();
  expect(view.queryByText('Planned')).toBeNull();
  mockItem = itemFixture({ is_priority: false });
  view.unmount();
  expect(screen().getByText('Tap to give it a star')).toBeTruthy();
});

test('done closes the page and offers Undo with the star it had', async () => {
  mockItem = itemFixture({ is_priority: true });
  const saved = itemFixture({ completed_at: '2026-10-02T14:00:00Z', version: 2 });
  mockComplete.mockResolvedValueOnce(saved);
  const view = screen();
  fireEvent.press(view.getByRole('button', { name: 'Mark as done' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  fireEvent.press(view.getByRole('button', { name: 'Undo' }));
  expect(mockActions.reopen).toHaveBeenCalledWith(saved, true);
});

test('delete asks first, says what went wrong, then goes back with Undo', async () => {
  const { title } = mockItem;
  const view = screen();
  fireEvent.press(view.getByRole('button', { name: `Delete ${title}` }));
  expect(view.getByText(`Delete “${title}”?`)).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Keep it' }));
  expect(mockActions.remove).not.toHaveBeenCalled();
  fireEvent.press(view.getByRole('button', { name: `Delete ${title}` }));
  mockActions.remove.mockResolvedValueOnce({ ok: false, message: 'No signal.' });
  fireEvent.press(view.getByRole('button', { name: 'Delete' }));
  expect(await view.findByText('No signal.')).toBeTruthy();
  expect(mockBack).not.toHaveBeenCalled();
  mockActions.remove.mockResolvedValueOnce({ ok: true });
  fireEvent.press(view.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  fireEvent.press(view.getByRole('button', { name: 'Undo' }));
  expect(mockActions.restore).toHaveBeenCalledWith(mockItem);
});

test('Focus is offered for a task of today only', () => {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  mockItem = itemFixture({ scheduled_for_date: '2020-01-01' });
  const other = screen();
  expect(other.queryByRole('button', { name: /^Focus on/ })).toBeNull();
  other.unmount();
  mockItem = itemFixture({ scheduled_for_date: today });
  const view = screen();
  fireEvent.press(view.getByRole('button', { name: /^Focus on/ }));
  expect(mockNavigate).toHaveBeenCalledWith(
    expect.objectContaining({ params: { item: mockItem.id } }),
  );
});
