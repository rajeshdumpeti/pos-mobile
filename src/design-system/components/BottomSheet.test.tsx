import { render } from '@testing-library/react-native';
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
