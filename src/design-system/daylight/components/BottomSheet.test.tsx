import { render, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { BottomSheet } from './BottomSheet';

function sheet(props: Partial<React.ComponentProps<typeof BottomSheet>> = {}) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <BottomSheet visible accessibilityLabel="A sheet" {...props}>
          <Text>Middle</Text>
        </BottomSheet>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

test('without header and footer the sheet is as before: padded, one scroll view, no slots', () => {
  const view = sheet();
  expect(view.getByText('Middle')).toBeTruthy();
  expect(view.queryByTestId('bottom-sheet-header')).toBeNull();
  expect(view.queryByTestId('bottom-sheet-footer')).toBeNull();
  expect(view.queryByTestId('bottom-sheet-scroll')).toBeNull();
});

test('with header and footer only the middle scrolls, with a hairline on each side', () => {
  const view = sheet({ header: <Text>Top</Text>, footer: <Text>Bottom</Text> });
  const scroll = view.getByTestId('bottom-sheet-scroll');
  expect(within(scroll).getByText('Middle')).toBeTruthy();
  expect(within(scroll).queryByText('Top')).toBeNull();
  expect(within(scroll).queryByText('Bottom')).toBeNull();
  expect(within(view.getByTestId('bottom-sheet-header')).getByText('Top')).toBeTruthy();
  expect(within(view.getByTestId('bottom-sheet-footer')).getByText('Bottom')).toBeTruthy();
  expect(
    StyleSheet.flatten(view.getByTestId('bottom-sheet-header').props.style).borderBottomWidth,
  ).toBe(StyleSheet.hairlineWidth);
  expect(
    StyleSheet.flatten(view.getByTestId('bottom-sheet-footer').props.style).borderTopWidth,
  ).toBe(StyleSheet.hairlineWidth);
  // Side padding lives inside the scroll content so shadows are not clipped.
  expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingHorizontal).toBe(22);
});

test('the footer sits above the home indicator', () => {
  const view = sheet({ footer: <Text>Bottom</Text> });
  expect(
    StyleSheet.flatten(view.getByTestId('bottom-sheet-footer').props.style).paddingBottom,
  ).toBeGreaterThanOrEqual(34);
});
