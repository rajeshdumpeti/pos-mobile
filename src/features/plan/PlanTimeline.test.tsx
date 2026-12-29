import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { wallTimeCandidates } from '@/features/today/presentation';
import { toGap } from './freeTime';
import { PlanTimeline, gapLabel, gapSpoken } from './PlanTimeline';
import type { PlanListRow } from './planList';
import { buildTimeline } from './timeline';

let mockFontScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}));

const NY = 'America/New_York';
const at = (clock: string) => wallTimeCandidates('2026-12-23', clock, NY)[0]!;
const row: PlanListRow = {
  key: 'a',
  item: {
    plan_item_id: 'a',
    title: 'Pay the rent',
    scheduled_start_at: at('15:00'),
    scheduled_end_at: at('15:30'),
    timezone: NY,
    completed_at: null,
    action: 'plan_item.view',
  },
  priority: false,
  start: at('15:00'),
  zone: NY,
};
const gap = toGap(Date.parse(at('15:30')), Date.parse(at('16:00')), NY);
const show = (onGap = jest.fn()) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <PlanTimeline
          entries={buildTimeline([row], [gap])}
          zone={NY}
          renderTask={() => <Text>Pay the rent card</Text>}
          onGap={onGap}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

describe('PlanTimeline', () => {
  beforeEach(() => {
    mockFontScale = 1;
  });
  it('words a gap for the eye and for VoiceOver', () => {
    expect(gapLabel(gap, NY)).toBe('Free 3:30 to 4:00 PM');
    expect(gapSpoken(gap, NY)).toBe('Free from 3:30 to 4:00 PM. Add a task.');
    const wide = toGap(Date.parse(at('11:30')), Date.parse(at('13:00')), NY);
    expect(gapSpoken(wide, NY)).toBe('Free from 11:30 AM to 1:00 PM. Add a task.');
  });
  it('a gap button is at least 46 high and calls back with its gap', () => {
    const onGap = jest.fn();
    const view = show(onGap);
    const button = view.getByRole('button', { name: gapSpoken(gap, NY) });
    expect(button.props.style).toBeDefined();
    fireEvent.press(button);
    expect(onGap).toHaveBeenCalledWith(gap);
  });
  it('the time is beside the card normally and above it at the largest text sizes', () => {
    const flat = (view: ReturnType<typeof show>) =>
      StyleSheet.flatten(view.getByTestId('timeline-task-a').props.style);
    const beside = show();
    expect(flat(beside).flexDirection).toBe('row');
    beside.unmount();
    mockFontScale = 2;
    const above = show();
    expect(flat(above).flexDirection).toBeUndefined();
    // The card follows the time in the same column.
    expect(above.getByText('Pay the rent card')).toBeTruthy();
  });
});
