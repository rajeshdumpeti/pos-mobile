import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';

import { RISE_STEP_MS, Rise } from './motion';

async function show(reduced: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduced);
  render(
    <Rise index={3}>
      <Text>card</Text>
    </Rise>,
  );
  await act(async () => {});
}

describe('Rise', () => {
  afterEach(() => jest.restoreAllMocks());

  it('steps 0.1 seconds from one card to the next', () => {
    expect(RISE_STEP_MS).toBe(100);
  });

  it('keeps the card readable and in the tree while it moves', async () => {
    await show(false);
    expect(screen.getByText('card')).toBeTruthy();
  });

  it('with Reduce Motion on, there is no slide', async () => {
    await show(true);
    const wrapper = screen.getByText('card').parent?.parent;
    const style = StyleSheet.flatten(wrapper?.props.style) as { transform?: unknown[] };
    expect(style.transform ?? []).toEqual([]);
  });

  it('with Reduce Motion off, it slides up', async () => {
    await show(false);
    const wrapper = screen.getByText('card').parent?.parent;
    const style = StyleSheet.flatten(wrapper?.props.style) as { transform?: unknown[] };
    expect(style.transform?.length).toBe(1);
  });
});
