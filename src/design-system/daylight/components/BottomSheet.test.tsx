import { act, fireEvent, render } from '@testing-library/react-native';
import { Dimensions, StyleSheet, Text } from 'react-native';

import { ThemeProvider } from '@/design-system/theme';

import { BottomSheet } from './BottomSheet';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

test('the sheet is limited to 92% of the window height so its content scrolls instead of clipping', () => {
  const view = render(
    <ThemeProvider preference="light">
      <BottomSheet visible accessibilityLabel="Sheet">
        <Text>Content</Text>
      </BottomSheet>
    </ThemeProvider>,
  );
  const { height } = Dimensions.get('window');
  const sheet = view.getByLabelText('Sheet', { hidden: true });
  expect(StyleSheet.flatten(sheet.props.style).maxHeight).toBe(Math.round(height * 0.92));
});

describe('Daylight look', () => {
  async function sheet(dismissOnBackdrop = true) {
    const onRequestClose = jest.fn();
    const view = render(
      <ThemeProvider preference="light">
        <BottomSheet
          visible
          accessibilityLabel="Sheet"
          onRequestClose={onRequestClose}
          dismissOnBackdrop={dismissOnBackdrop}
        >
          <Text>Content</Text>
        </BottomSheet>
      </ThemeProvider>,
    );
    await act(async () => undefined);
    const hosts = (color: string) =>
      view.UNSAFE_root.findAll(
        (n) =>
          typeof n.type === 'string' &&
          (StyleSheet.flatten(n.props.style) as { backgroundColor?: string } | undefined)
            ?.backgroundColor === color,
      );
    return { view, onRequestClose, hosts };
  }

  test('uses the Pro radius, surface, grab handle and scrim', async () => {
    const { view, hosts } = await sheet();
    expect(view.getByTestId('bottom-sheet-grab-handle', { hidden: true })).toBeTruthy();
    const flat = StyleSheet.flatten(view.getByLabelText('Sheet', { hidden: true }).props.style);
    expect(flat).toMatchObject({
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      backgroundColor: '#FFFFFF',
      maxHeight: Math.round(Dimensions.get('window').height * 0.92),
    });
    expect(hosts('rgba(18, 22, 29, 0.42)').length).toBeGreaterThan(0);
  });

  test('the backdrop closes only when allowed', async () => {
    const allowed = await sheet(true);
    fireEvent.press(allowed.hosts('rgba(18, 22, 29, 0.42)')[0]!);
    expect(allowed.onRequestClose).toHaveBeenCalledTimes(1);
    const locked = await sheet(false);
    fireEvent.press(locked.hosts('rgba(18, 22, 29, 0.42)')[0]!);
    expect(locked.onRequestClose).not.toHaveBeenCalled();
  });
});
