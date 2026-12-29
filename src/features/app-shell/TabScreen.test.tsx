import { fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { floatingChromeLayout } from '@/design-system/daylight';
import { ThemeProvider } from '@/design-system/theme';
import { planningKeys } from '@/features/today/PlanningProvider';
import { resolveTimeZone } from '@/features/today/time';
import { ComingSoonScreen } from './ShellScreens';
import { TabScreen } from './TabScreen';

const mockOpen = jest.fn(),
  mockPlanAction = jest.fn(),
  mockVoiceOpen = jest.fn();
let mockVoiceEnabled = true;
jest.mock('@/features/today/usePlanAction', () => ({
  usePlanAction: (context?: unknown) => {
    mockPlanAction(context);
    return mockOpen;
  },
}));
jest.mock('@/features/today/useReturnFocus', () => ({ useReturnFocus: () => jest.fn() }));
jest.mock('@/features/voice/availability', () => ({
  useVoiceAvailability: () => ({ enabled: mockVoiceEnabled }),
}));
jest.mock('@/features/voice/VoiceEntryProvider', () => ({
  useVoiceEntry: () => ({ open: mockVoiceOpen }),
}));
jest.mock('@/features/app-shell/ShellHeader', () => ({ ShellHeader: () => null }));

function client(canCreate: boolean) {
  const queries = new QueryClient();
  // What Today has already loaded; the tab reads it and never starts a request.
  if (canCreate)
    queries.setQueryData(planningKeys.today('none', resolveTimeZone() ?? 'unresolved'), {
      capabilities: { actions: ['plan_item.view', 'plan_item.create'] },
    });
  return queries;
}
function wrap(children: React.ReactNode, queries = client(true), mode: 'light' | 'dark' = 'light') {
  return (
    <QueryClientProvider client={queries}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference={mode}>{children}</ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  mockVoiceEnabled = true;
});

describe.each([
  ['Life', 'grid'],
  ['Review', 'moon'],
] as const)('%s tab', (title, icon) => {
  test('shows the mic and the T button; the mic opens voice for today, T opens New item', () => {
    const view = render(wrap(<ComingSoonScreen title={title} icon={icon} body="Soon" />));
    fireEvent.press(view.getByRole('button', { name: 'Add by voice' }));
    expect(mockVoiceOpen).toHaveBeenCalledWith(
      'today',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
    fireEvent.press(view.getByRole('button', { name: 'Add plan item' }));
    expect(mockOpen).toHaveBeenCalledWith('plan_item.create');
    // Today's date, no Plan context.
    expect(mockPlanAction).toHaveBeenLastCalledWith(undefined);
  });

  test('no mic without voice, no T without the create capability', () => {
    mockVoiceEnabled = false;
    const noVoice = render(wrap(<ComingSoonScreen title={title} icon={icon} body="Soon" />));
    expect(noVoice.queryByRole('button', { name: 'Add by voice' })).toBeNull();
    expect(noVoice.getByRole('button', { name: 'Add plan item' })).toBeTruthy();
    noVoice.unmount();
    mockVoiceEnabled = true;
    const noCreate = render(
      wrap(<ComingSoonScreen title={title} icon={icon} body="Soon" />, client(false)),
    );
    expect(noCreate.queryByRole('button', { name: 'Add plan item' })).toBeNull();
    expect(noCreate.getByRole('button', { name: 'Add by voice' })).toBeTruthy();
  });
});

test('a new module screen gets both buttons by default, 58 pt, with room to scroll clear of them', () => {
  const view = render(
    wrap(
      <TabScreen testID="module-screen">
        <></>
      </TabScreen>,
    ),
  );
  const voice = view.getByRole('button', { name: 'Add by voice' }),
    add = view.getByRole('button', { name: 'Add plan item' });
  for (const button of [voice, add])
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ width: 58, height: 58 });
  const chrome = floatingChromeLayout(34);
  const content = StyleSheet.flatten(view.getByTestId('module-screen').props.contentContainerStyle);
  expect(content.paddingBottom).toBe(chrome.actionsBottom + 58 + 20);
});

test('both buttons slide away while reading on, and come back when scrolling up or at the top', () => {
  const view = render(
    wrap(
      <TabScreen testID="module-screen">
        <></>
      </TabScreen>,
    ),
  );
  const at = (y: number) =>
    fireEvent.scroll(view.getByTestId('module-screen'), {
      nativeEvent: {
        contentOffset: { x: 0, y },
        contentSize: { width: 390, height: 3000 },
        layoutMeasurement: { width: 390, height: 800 },
      },
    });
  const away = () =>
    view.getByTestId('floating-actions', { includeHiddenElements: true }).props.pointerEvents ===
    'none';
  expect(away()).toBe(false);
  at(40);
  at(120);
  expect(away()).toBe(true);
  at(116);
  expect(away()).toBe(true);
  at(90);
  expect(away()).toBe(false);
  at(2200);
  // The bounce at the end is not a way back up.
  at(2199);
  expect(away()).toBe(true);
  at(0);
  expect(away()).toBe(false);
});

test('with neither button, the usual room under the bar is kept', () => {
  mockVoiceEnabled = false;
  const view = render(
    wrap(
      <TabScreen testID="module-screen">
        <></>
      </TabScreen>,
      client(false),
    ),
  );
  expect(view.queryByTestId('floating-actions')).toBeNull();
  const content = StyleSheet.flatten(view.getByTestId('module-screen').props.contentContainerStyle);
  expect(content.paddingBottom).toBe(floatingChromeLayout(34).contentBottom);
});

test('Plan: both buttons use the selected date', () => {
  const view = render(
    wrap(
      <TabScreen entry="plan" contextDate="2026-12-25" canAdd>
        <></>
      </TabScreen>,
    ),
  );
  fireEvent.press(view.getByRole('button', { name: 'Add by voice' }));
  expect(mockVoiceOpen).toHaveBeenCalledWith('plan', '2026-12-25');
  fireEvent.press(view.getByRole('button', { name: 'Add plan item' }));
  expect(mockPlanAction).toHaveBeenLastCalledWith({ origin: 'plan', selectedDate: '2026-12-25' });
  expect(mockOpen).toHaveBeenCalledWith('plan_item.create');
});
