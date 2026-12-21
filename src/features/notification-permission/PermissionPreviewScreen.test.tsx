import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { PermissionPreviewScreen } from './PermissionPreviewScreen';

let mockState: string | undefined;
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ state: mockState }),
  useRouter: () => ({ back: jest.fn() }),
  Redirect: () => null,
}));

const wrap = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <PermissionPreviewScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

test.each([
  ['not-asked', 'Enable Notifications'],
  ['denied', 'Open Settings'],
  ['granted', 'Continue'],
  ['failed', 'Check again'],
] as const)('the %s preview shows its primary action', (state, label) => {
  mockState = state;
  const view = wrap();
  expect(view.getByRole('button', { name: label })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Close notification permission' })).toBeTruthy();
});
