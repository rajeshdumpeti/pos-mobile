import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { AuthStatesPreviewScreen } from './AuthStatesPreviewScreen';

let mockState: string | undefined;
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ state: mockState }),
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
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
        <AuthStatesPreviewScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

test.each([
  ['offline', 'You’re offline'],
  ['security', 'Something went wrong'],
  ['too-many-attempts', 'Too many attempts'],
] as const)('the %s preview shows its screen with Try Again disabled', (state, title) => {
  mockState = state;
  const view = wrap();
  expect(view.getByRole('header', { name: title })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Try Again' }).props.accessibilityState.disabled).toBe(
    true,
  );
});
