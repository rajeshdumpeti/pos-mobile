import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Keyboard, StyleSheet } from 'react-native';
import { useSyncExternalStore } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import { itemFixture } from '@/features/today/testFixtures';
import type { PlanItem } from '@/features/today/types';
import { createVoiceSessionController } from '../session/controller';
import { isActive } from '../session/reducer';
import { fakeNative } from '../testSupport';
import { VoiceSheet, type VoiceSheetActions } from './VoiceSheet';

jest.mock('@/features/today/NativePicker', () => ({ NativePicker: () => null }));
let mockFontScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}));

const NY_NOW = new Date('2026-11-18T19:00:00.000Z');

function setup(options: { consentSeen?: boolean; create?: jest.Mock; now?: Date } = {}) {
  const { native, emit } = fakeNative();
  const create =
    options.create ??
    jest.fn(async (_c: string, body: { title: string }, _k: string): Promise<PlanItem> =>
      itemFixture({ title: body.title, scheduled_for_date: '2026-11-19' }),
    );
  const controller = createVoiceSessionController({
    native,
    planning: {
      account: 'a',
      service: { create },
      credential: () => 't',
      current: () => true,
      recover: jest.fn().mockResolvedValue(undefined),
    },
    timezone: () => 'America/New_York',
    connectivity: () => 'online',
    consentSeen: () => options.consentSeen ?? true,
    markConsentSeen: jest.fn(),
    onCreated: jest.fn(),
    now: options.now ? () => options.now! : undefined,
  });
  const actions: VoiceSheetActions = {
    openSettings: jest.fn(),
    typeInstead: jest.fn(),
    viewToday: jest.fn(),
  };
  function Harness() {
    const state = useSyncExternalStore(controller.subscribe, controller.getState);
    return (
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference="light">
          <VoiceSheet
            visible={isActive(state.phase) || state.phase === 'failed'}
            state={state}
            controller={controller}
            actions={actions}
          />
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }
  render(<Harness />);
  return { controller, native, emit, create, actions };
}

async function flush() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
}

async function speak(t: ReturnType<typeof setup>, text: string) {
  act(() => {
    t.controller.open('today', '2026-11-18');
  });
  await flush();
  act(() => {
    t.emit.listening();
    t.emit.partial(text);
    t.emit.final(text);
    t.emit.end('silence');
  });
  await flush();
}

beforeEach(() => {
  mockFontScale = 1;
  jest.useFakeTimers({ now: NY_NOW });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('consent and permission', () => {
  it('shows the explainer first with the exact copy and no OS prompt yet', async () => {
    const t = setup({ consentSeen: false });
    act(() => {
      t.controller.open('today', '2026-11-18');
    });
    expect(screen.getByText('Add a task by voice')).toBeTruthy();
    expect(
      screen.getByText(
        'Speak one task. Your iPhone turns it into text on the device, and POS never records or keeps your audio. Only the task you check and Add is saved to your plan. The next screen shows Apple’s standard notice for speech access.',
      ),
    ).toBeTruthy();
    expect(t.native.requestPermissions).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Continue'));
    await flush();
    expect(t.native.requestPermissions).toHaveBeenCalledTimes(1);
    expect(t.native.start).toHaveBeenCalledTimes(1);
  });

  it('Not now closes without asking for anything', async () => {
    const t = setup({ consentSeen: false });
    act(() => {
      t.controller.open('today', '2026-11-18');
    });
    fireEvent.press(screen.getByLabelText('Not now'));
    await flush();
    expect(t.native.requestPermissions).not.toHaveBeenCalled();
    expect(screen.queryByText('Add a task by voice')).toBeNull();
  });

  it('denied permission offers Open Settings and Type it instead', async () => {
    const t = setup();
    t.native.requestPermissions.mockResolvedValue({ microphone: 'denied', speech: 'granted' });
    act(() => {
      t.controller.open('today', '2026-11-18');
    });
    await flush();
    expect(screen.getByText(/needs microphone and speech access/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Open Settings'));
    expect(t.actions.openSettings).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByLabelText('Type it instead'));
    expect(t.actions.typeInstead).toHaveBeenCalledTimes(1);
    expect(t.native.start).not.toHaveBeenCalled();
  });
});

describe('listening', () => {
  it('shows live words, a countdown and Stop and Cancel', async () => {
    const t = setup();
    act(() => {
      t.controller.open('today', '2026-11-18');
    });
    await flush();
    act(() => {
      t.emit.listening();
      t.emit.partial('Workout tomorrow');
    });
    expect(screen.getByText('Workout tomorrow')).toBeTruthy();
    expect(screen.getByLabelText('30 seconds left')).toBeTruthy();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_250);
    });
    expect(screen.getByLabelText('20 seconds left')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Stop'));
    expect(t.native.stop).toHaveBeenCalledTimes(1);
  });

  it('Cancel discards and writes nothing', async () => {
    const t = setup();
    act(() => {
      t.controller.open('today', '2026-11-18');
    });
    await flush();
    act(() => t.emit.listening());
    fireEvent.press(screen.getByLabelText('Cancel'));
    await flush();
    expect(t.native.cancel).toHaveBeenCalled();
    expect(t.create).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Stop')).toBeNull();
  });

  it.each(['interrupted', 'backgrounded', 'error'])(
    '%s shows Try again and Type it instead',
    async (reason) => {
      const t = setup();
      act(() => {
        t.controller.open('today', '2026-11-18');
      });
      await flush();
      act(() => {
        t.emit.listening();
        t.emit.end(reason);
      });
      await flush();
      expect(screen.getByText('Voice stopped. Try again.')).toBeTruthy();
      expect(screen.getByLabelText('Try again')).toBeTruthy();
      expect(screen.getByLabelText('Type it instead')).toBeTruthy();
      expect(t.create).not.toHaveBeenCalled();
    },
  );
});

describe('rejections', () => {
  it.each([
    ['Mark gym as done', 'Voice can add new tasks only. Edit or complete tasks on the list.'],
    ['Gym at 7 and dentist at 3', 'One task at a time for now.'],
    ['Yesterday call Sam', 'Voice can’t add items to past days yet.'],
    [' ', 'Didn’t catch that.'],
  ])('%j -> %s with Try again and Type it instead', async (text, message) => {
    const t = setup();
    await speak(t, text);
    expect(screen.getByText(message)).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Type it instead'));
    expect(t.actions.typeInstead).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByLabelText('Try again'));
    await flush();
    expect(t.native.start).toHaveBeenCalledTimes(2);
  });
});

describe('review card', () => {
  it('shows what was heard with the parsed values, all editable', async () => {
    const t = setup();
    await speak(t, 'Urgent: workout tomorrow at 7 am');
    expect(screen.getByDisplayValue('Workout')).toBeTruthy();
    expect(screen.getByLabelText('Date, Tomorrow')).toBeTruthy();
    expect(screen.getByLabelText(/^Starts, 7:00/)).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Priority' }).props.accessibilityState.checked).toBe(
      true,
    );
    expect(screen.getByLabelText('Heard: Urgent: workout tomorrow at 7 am')).toBeTruthy();
    expect(screen.getByLabelText(/^Add to /).props.accessibilityState.disabled).toBe(false);
    fireEvent.changeText(screen.getByLabelText('Title'), 'Leg day');
    expect(t.controller.getState().draft?.title).toBe('Leg day');
    fireEvent.press(screen.getByRole('switch', { name: 'Priority' }));
    expect(t.controller.getState().draft?.priority).toBe(false);
  });

  it('shows a short line for each hint', async () => {
    const t = setup();
    await speak(t, 'Water plants daily');
    expect(screen.getByText('Repeating tasks aren’t supported yet — this adds one.')).toBeTruthy();
    expect(t.controller.getState().phase).toBe('review');
  });

  it('end before start is an inline error and nothing is sent', async () => {
    const t = setup();
    await speak(t, 'Deep work 9 to 11 am tomorrow');
    act(() => {
      t.controller.edit({ end: '2026-11-19T08:00:00-05:00' });
    });
    fireEvent.press(screen.getByLabelText(/^Add to /));
    expect(screen.getByText('Choose an end time later than the start.')).toBeTruthy();
    expect(t.create).not.toHaveBeenCalled();
  });

  it('Cancel on the card writes nothing', async () => {
    const t = setup();
    await speak(t, 'Call mom tomorrow');
    fireEvent.press(screen.getByLabelText('Cancel'));
    await flush();
    expect(t.create).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/^Add to /)).toBeNull();
  });
});

describe('clarifications block Add until resolved', () => {
  const add = () => screen.getByLabelText(/^Add to /).props.accessibilityState.disabled as boolean;

  it('meridiem: two chips', async () => {
    await speak(setup(), 'Meeting at 3');
    expect(screen.getByText('Which time do you mean?')).toBeTruthy();
    expect(add()).toBe(true);
    fireEvent.press(screen.getByLabelText('3 PM'));
    expect(add()).toBe(false);
    expect(screen.queryByText('Which time do you mean?')).toBeNull();
  });

  it('next weekday: two date chips', async () => {
    await speak(setup(), 'Next Friday dinner with Priya');
    expect(add()).toBe(true);
    expect(screen.getByLabelText('Fri, Nov 20')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Fri, Nov 27'));
    expect(add()).toBe(false);
  });

  it('midnight: Pick a time', async () => {
    const t = setup();
    await speak(t, 'Submit at midnight');
    expect(add()).toBe(true);
    fireEvent.press(screen.getByLabelText('Pick a time'));
    expect(t.controller.getState().draft?.scheduled).toBe(true);
    expect(add()).toBe(true);
    act(() => {
      t.controller.edit({ start: '2026-11-18T23:59:00-05:00' });
    });
    expect(add()).toBe(false);
  });

  it('time passed: Keep today and Move to tomorrow', async () => {
    const t = setup();
    await speak(t, 'Gym at 7 am');
    expect(add()).toBe(true);
    fireEvent.press(screen.getByLabelText('Move to tomorrow'));
    expect(add()).toBe(false);
    expect(t.controller.getState().draft?.date).toBe('2026-11-19');
  });

  it('date invalid: Pick a date', async () => {
    const t = setup();
    await speak(t, 'Pay rent february 30');
    expect(add()).toBe(true);
    fireEvent.press(screen.getByLabelText('Pick a date'));
    act(() => {
      t.controller.markDatePicked();
    });
    expect(add()).toBe(false);
  });

  it('title missing: asks for a title and unblocks once typed', async () => {
    await speak(setup(), 'Tomorrow at 5 pm');
    expect(screen.getByText('What’s the task? Add a title.')).toBeTruthy();
    expect(add()).toBe(true);
    fireEvent.changeText(screen.getByLabelText('Title'), 'Call mom');
    expect(add()).toBe(false);
  });

  it('fold: two offset chips', async () => {
    const t = setup({ now: new Date('2027-11-06T17:00:00.000Z') });
    act(() => {
      t.controller.open('today', '2027-11-07');
    });
    await flush();
    act(() => {
      t.emit.listening();
      t.emit.final('Call at 1:30 am');
      t.emit.end('silence');
    });
    await flush();
    expect(
      screen.getByText('This time happens twice that day. Which one do you mean?'),
    ).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Later · UTC-05:00'));
    expect(add()).toBe(false);
  });
});

describe('saving', () => {
  it('Add tapped five times sends one request and locks the card', async () => {
    let finish: (item: PlanItem) => void = () => undefined;
    const create = jest.fn(() => new Promise<PlanItem>((resolve) => (finish = resolve)));
    const t = setup({ create });
    await speak(t, 'Call mom tomorrow');
    const add = screen.getByLabelText(/^Add to /);
    for (let i = 0; i < 5; i += 1) fireEvent.press(add);
    await flush();
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Adding…').props.accessibilityState).toMatchObject({
      busy: true,
      disabled: true,
    });
    expect(screen.queryByLabelText('Cancel')).toBeNull();
    expect(screen.getByLabelText('Title').props.editable).toBe(false);
    await act(async () => {
      finish(itemFixture({ title: 'Call mom', scheduled_for_date: '2026-11-19' }));
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(t.controller.getState().phase).toBe('done');
  });

  it('shows an honest unknown outcome with View Today and Try again', async () => {
    const create = jest.fn().mockRejectedValue(new ApiError('timeout', 'timeout'));
    const t = setup({ create });
    await speak(t, 'Call mom tomorrow');
    fireEvent.press(screen.getByLabelText(/^Add to /));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(14_000);
    });
    expect(screen.getByText('Couldn’t confirm. Check Today before adding it again.')).toBeTruthy();
    expect(screen.queryByText(/saved/i)).toBeNull();
    fireEvent.press(screen.getByLabelText('View Today'));
    expect(t.actions.viewToday).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Cancel')).toBeNull();
    create.mockResolvedValue(itemFixture({ title: 'Call mom', scheduled_for_date: '2026-11-19' }));
    fireEvent.press(screen.getByLabelText('Try again'));
    await flush();
    expect(create.mock.calls.at(-1)?.[2]).toBe(create.mock.calls[0]?.[2]);
  });
});

describe('accessibility', () => {
  it('every button and field has an accessible name', async () => {
    const t = setup();
    await speak(t, 'Meeting at 3');
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(3);
    for (const button of buttons) {
      expect(String(button.props.accessibilityLabel ?? '').length).toBeGreaterThan(0);
    }
    expect(screen.getByLabelText('Title')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Priority' })).toBeTruthy();
    // The primary action is the only filled button; Add is disabled while a choice is pending.
    expect(screen.getByLabelText(/^Add to /).props.accessibilityState.disabled).toBe(true);
  });

  it('the listening countdown and live words are announced with labels', async () => {
    const t = setup();
    act(() => {
      t.controller.open('today', '2026-11-18');
    });
    await flush();
    act(() => {
      t.emit.listening();
      t.emit.partial('Call mom');
    });
    expect(screen.getByLabelText('Heard so far: Call mom')).toBeTruthy();
    expect(screen.getByLabelText('30 seconds left').props.accessibilityRole).toBe('timer');
  });
});

describe('UI-M1 review step', () => {
  it('shows the new header, "You said", the privacy line and the day-named button', async () => {
    const t = setup();
    await speak(t, 'Call mom tomorrow');
    expect(screen.getByRole('header', { name: 'Check before adding' })).toBeTruthy();
    expect(screen.getByText('You said')).toBeTruthy();
    expect(screen.getByLabelText('Heard: Call mom tomorrow')).toBeTruthy();
    expect(screen.getByText('Turned into text on your iPhone. Audio is never kept.')).toBeTruthy();
    // The heard date is tomorrow (2026-11-19), a Thursday, but "tomorrow" is the word.
    expect(screen.getByLabelText('Add to tomorrow')).toBeTruthy();
    expect(screen.queryByLabelText('Review the task')).toBeNull();
  });

  it('the X does what Cancel did and writes nothing', async () => {
    const t = setup();
    await speak(t, 'Call mom tomorrow');
    fireEvent.press(screen.getByLabelText('Cancel'));
    await flush();
    expect(t.create).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/^Add to /)).toBeNull();
  });

  it('Say it again clears the old card and listens again', async () => {
    const t = setup();
    await speak(t, 'Call mom tomorrow');
    expect(screen.getByDisplayValue('Call mom')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Say it again'));
    await flush();
    expect(t.native.start).toHaveBeenCalledTimes(2);
    expect(screen.queryByDisplayValue('Call mom')).toBeNull();
    expect(screen.queryByLabelText('Heard: Call mom tomorrow')).toBeNull();
    expect(screen.queryByLabelText(/^Add to /)).toBeNull();
    expect(t.create).not.toHaveBeenCalled();
  });

  it('Say it again is not offered while saving', async () => {
    const t = setup();
    t.create.mockImplementation(() => new Promise(() => undefined));
    await speak(t, 'Call mom tomorrow');
    fireEvent.press(screen.getByLabelText(/^Add to /));
    await flush();
    expect(screen.queryByLabelText('Say it again')).toBeNull();
    expect(screen.queryByLabelText('Type it instead')).toBeNull();
    expect(screen.getByLabelText('Adding…')).toBeTruthy();
  });

  it('keeps Type it instead as a small text button', async () => {
    const t = setup();
    await speak(t, 'Call mom tomorrow');
    fireEvent.press(screen.getByLabelText('Type it instead'));
    expect(t.actions.typeInstead).toHaveBeenCalledTimes(1);
  });
});

describe('UI-M6 review sheet', () => {
  const longSpeech = `Buy ${'milk and bread and eggs and cheese '.repeat(3)}`.trim();
  const overLimit = `Buy ${'milk and bread and eggs and cheese '.repeat(8)}`.trim();
  const scroll = () => screen.getByTestId('bottom-sheet-scroll');
  const footer = () => screen.getByTestId('bottom-sheet-footer');
  const header = () => screen.getByTestId('bottom-sheet-header');
  const cutAfterTwoLines = (lines: number) =>
    fireEvent(
      screen.getByTestId('you-said-measure', { includeHiddenElements: true }),
      'textLayout',
      {
        nativeEvent: { lines: Array.from({ length: lines }, () => ({})) },
      },
    );

  it('the X and the title are fixed at the top, Add and the two buttons fixed at the bottom', async () => {
    await speak(setup(), 'Call mom tomorrow');
    expect(within(header()).getByLabelText('Cancel')).toBeTruthy();
    expect(within(header()).getByRole('header', { name: 'Check before adding' })).toBeTruthy();
    // Add is never inside the scrolling part, and neither are the other two buttons.
    expect(within(scroll()).queryByLabelText(/^Add to /)).toBeNull();
    expect(within(scroll()).queryByLabelText('Say it again')).toBeNull();
    expect(within(footer()).getByLabelText('Add to tomorrow')).toBeTruthy();
    expect(within(footer()).getByLabelText('Say it again')).toBeTruthy();
    expect(within(scroll()).getByLabelText('Title')).toBeTruthy();
    // The privacy line is last in the scrolling part, with its shield.
    expect(
      within(scroll()).getByText('Turned into text on your iPhone. Audio is never kept.'),
    ).toBeTruthy();
  });

  it('the scroll area reaches the sheet edges with the side padding inside it', async () => {
    await speak(setup(), 'Call mom tomorrow');
    const content = StyleSheet.flatten(scroll().props.contentContainerStyle);
    expect(content.paddingHorizontal).toBe(22);
  });

  it('Say it again and Type it sit side by side with their icons; Type it is spoken "Type it instead"', async () => {
    const t = setup();
    await speak(t, 'Call mom tomorrow');
    expect(within(footer()).getByText('Type it')).toBeTruthy();
    const type = within(footer()).getByLabelText('Type it instead');
    fireEvent.press(type);
    expect(t.actions.typeInstead).toHaveBeenCalledTimes(1);
  });

  it('at large text sizes the two buttons stack', async () => {
    mockFontScale = 2;
    await speak(setup(), 'Call mom tomorrow');
    const row = within(footer()).getByTestId('review-secondary-buttons');
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('column');
  });

  describe('"You said"', () => {
    it('one word: no Show all, 16 regular, two lines at most', async () => {
      await speak(setup(), 'Groceries');
      const said = screen.getByTestId('you-said');
      expect(said.props.numberOfLines).toBe(2);
      expect(StyleSheet.flatten(said.props.style).fontSize).toBe(16);
      cutAfterTwoLines(1);
      expect(screen.queryByLabelText('Show all')).toBeNull();
    });

    it('exactly two lines: still no Show all', async () => {
      await speak(setup(), 'Call mom tomorrow');
      cutAfterTwoLines(2);
      expect(screen.queryByLabelText('Show all')).toBeNull();
    });

    it('three lines or more: Show all opens it, Show less closes it; VoiceOver always has everything', async () => {
      await speak(setup(), longSpeech);
      cutAfterTwoLines(5);
      const full = `Heard: ${longSpeech}`;
      expect(screen.getByLabelText(full)).toBeTruthy();
      expect(screen.getByTestId('you-said').props.numberOfLines).toBe(2);
      fireEvent.press(screen.getByLabelText('Show all'));
      expect(screen.getByTestId('you-said').props.numberOfLines).toBeUndefined();
      expect(screen.getByLabelText('Show less').props.accessibilityState).toMatchObject({
        expanded: true,
      });
      expect(screen.getByLabelText(full)).toBeTruthy();
      fireEvent.press(screen.getByLabelText('Show less'));
      expect(screen.getByTestId('you-said').props.numberOfLines).toBe(2);
      expect(screen.getByLabelText(full)).toBeTruthy();
    });
  });

  describe('title field', () => {
    const title = () => screen.getByLabelText('Title');
    it('is sized by React Native: fixed limits, and measuring events change nothing', async () => {
      await speak(setup(), 'Call mom tomorrow');
      const style = () => StyleSheet.flatten(title().props.style);
      const before = JSON.stringify(style());
      const scroll = title().props.scrollEnabled;
      expect(title().props.multiline).toBe(true);
      expect(style().height).toBeUndefined();
      expect(style().minHeight).toBe(54);
      // lineHeight 22, padding 15 a side, 1 pt border: 3 lines = 66 + 30 + 2.
      expect(style().maxHeight).toBe(98);
      expect(title().props.onContentSizeChange).toBeUndefined();
      for (const height of [22, 44, 66, 110, 22, 66, 22]) {
        fireEvent(title(), 'contentSizeChange', { nativeEvent: { contentSize: { height } } });
        fireEvent(title(), 'layout', {
          nativeEvent: { layout: { x: 0, y: 0, width: 300, height } },
        });
      }
      expect(JSON.stringify(style())).toBe(before);
      expect(title().props.scrollEnabled).toBe(scroll);
    });

    it('the outer size is the same one line, three lines, 200 characters, focused or not', async () => {
      const t = setup();
      await speak(t, 'Call mom tomorrow');
      const outer = () => {
        const s = StyleSheet.flatten(title().props.style);
        return [
          s.minHeight,
          s.maxHeight,
          (s.paddingTop as number) + (s.paddingBottom as number) + 2 * (s.borderWidth as number),
        ];
      };
      const resting = outer();
      fireEvent(title(), 'focus');
      expect(outer()).toEqual(resting);
      for (const text of ['a '.repeat(60).trim(), 'a'.repeat(200)]) {
        act(() => t.controller.edit({ title: text }));
        expect(outer()).toEqual(resting);
        expect(title().props.scrollEnabled).toBe(true);
      }
      fireEvent(title(), 'blur');
      expect(outer()).toEqual(resting);
    });

    it('hides Say it again and Type it while the keyboard is open; Add stays; they return', async () => {
      const handlers: Record<string, ((event: unknown) => void)[]> = {};
      jest.spyOn(Keyboard, 'addListener').mockImplementation(((
        name: string,
        handler: (event: unknown) => void,
      ) => {
        (handlers[name] ??= []).push(handler);
        return { remove: jest.fn() };
      }) as never);
      const emit = (kind: 'Show' | 'Hide', event: unknown) =>
        act(() =>
          Object.entries(handlers)
            .filter(([name]) => name.endsWith(kind))
            .forEach(([, list]) => list.forEach((handler) => handler(event))),
        );
      await speak(setup(), 'Call mom tomorrow');
      expect(screen.getByTestId('review-secondary-buttons')).toBeTruthy();
      emit('Show', { endCoordinates: { height: 300 } });
      expect(screen.queryByTestId('review-secondary-buttons')).toBeNull();
      expect(within(screen.getByTestId('bottom-sheet-footer')).getByText(/^Add to /)).toBeTruthy();
      emit('Hide', {});
      expect(screen.getByTestId('review-secondary-buttons')).toBeTruthy();
    });

    it('keeps equal space above and below the text', async () => {
      await speak(setup(), 'Call mom tomorrow');
      const style = StyleSheet.flatten(title().props.style);
      expect(style.paddingTop).toBe(style.paddingBottom);
    });

    it('Return closes the keyboard and never adds a line break; pasted breaks become spaces', async () => {
      const t = setup();
      await speak(t, 'Call mom tomorrow');
      expect(title().props.submitBehavior).toBe('blurAndSubmit');
      fireEvent.changeText(title(), 'Line one\nLine two\r\nLine three');
      expect(t.controller.getState().draft?.title).toBe('Line one Line two Line three');
    });

    it('the counter shows from 160 characters and the tip over 80; the limit is 200', async () => {
      const t = setup();
      await speak(t, 'Call mom tomorrow');
      expect(title().props.maxLength).toBe(200);
      expect(screen.queryByText(/ of 200$/)).toBeNull();
      expect(screen.queryByText(/That’s long for a task/)).toBeNull();
      act(() => t.controller.edit({ title: 'a'.repeat(81) }));
      expect(
        screen.getByText('That’s long for a task. A short title is easier to read later.'),
      ).toBeTruthy();
      expect(screen.queryByText(/ of 200$/)).toBeNull();
      act(() => t.controller.edit({ title: 'a'.repeat(159) }));
      expect(screen.queryByText(/ of 200$/)).toBeNull();
      act(() => t.controller.edit({ title: 'a'.repeat(160) }));
      expect(screen.getByText('160 of 200')).toBeTruthy();
    });

    it('an error replaces the tip', async () => {
      const t = setup();
      await speak(t, 'Call mom tomorrow');
      act(() => t.controller.edit({ title: 'a'.repeat(100) }));
      expect(screen.getByText(/That’s long for a task/)).toBeTruthy();
      act(() => t.controller.edit({ title: '   ' }));
      expect(screen.queryByText(/That’s long for a task/)).toBeNull();
    });

    it('a title cut to 200 shows the counter and tip instead of the banner, announced once', async () => {
      const announce = jest
        .spyOn(AccessibilityInfo, 'announceForAccessibility')
        .mockImplementation(() => undefined);
      const t = setup();
      await speak(t, overLimit);
      expect(t.controller.getState().hints).toContain('title_truncated');
      expect(screen.getByText(/^\d{3} of 200$/)).toBeTruthy();
      expect(screen.getByText(/That’s long for a task/)).toBeTruthy();
      expect(screen.queryByText('The title was shortened to 200 characters.')).toBeNull();
      const said = announce.mock.calls.filter(
        ([text]) => text === 'The title was shortened to 200 characters.',
      );
      expect(said).toHaveLength(1);
      act(() => t.controller.edit({ priority: true }));
      expect(
        announce.mock.calls.filter(
          ([text]) => text === 'The title was shortened to 200 characters.',
        ),
      ).toHaveLength(1);
      announce.mockRestore();
    });

    it('other hints keep their banner', async () => {
      await speak(setup(), 'Take vitamins every day');
      expect(screen.getByText(/Repeating tasks aren’t supported yet/)).toBeTruthy();
    });
  });

  it('Date, Starts and Ends are clear pill buttons on surfaceMuted', async () => {
    const t = setup();
    await speak(t, 'Call mom tomorrow at 9 am');
    for (const name of ['date', 'start']) {
      const pill = screen.getByTestId(`${name}-pill`);
      const style = StyleSheet.flatten(pill.props.style);
      expect(style.minHeight).toBe(44);
      expect(style.backgroundColor).toBe('#ECEFF2');
    }
  });

  it('a waiting question stays above the card, inside the scrolling part, and Add waits in the footer', async () => {
    await speak(setup(), 'Meeting at 3');
    const question = within(scroll()).getByText('Which time do you mean?');
    expect(question).toBeTruthy();
    expect(within(footer()).getByLabelText(/^Add to /).props.accessibilityState.disabled).toBe(
      true,
    );
    // Moving the question into view needs the layout; it must not throw.
    const box = question.parent!;
    fireEvent(box, 'layout', { nativeEvent: { layout: { x: 0, y: 120, width: 300, height: 90 } } });
    fireEvent.press(screen.getByLabelText('3 PM'));
    expect(within(footer()).getByLabelText(/^Add to /).props.accessibilityState.disabled).toBe(
      false,
    );
  });

  it('while saving only Add shows, loading; the X is gone', async () => {
    const t = setup();
    t.create.mockImplementation(() => new Promise(() => undefined));
    await speak(t, 'Call mom tomorrow');
    fireEvent.press(screen.getByLabelText('Add to tomorrow'));
    await flush();
    expect(within(footer()).getByLabelText('Adding…')).toBeTruthy();
    expect(screen.queryByLabelText('Say it again')).toBeNull();
    expect(screen.queryByLabelText('Type it instead')).toBeNull();
    expect(screen.queryByLabelText('Cancel')).toBeNull();
  });

  it('other steps of the sheet have no fixed header or footer', async () => {
    const t = setup({ consentSeen: false });
    act(() => {
      t.controller.open('today', '2026-11-18');
    });
    expect(screen.getByText('Add a task by voice')).toBeTruthy();
    expect(screen.queryByTestId('bottom-sheet-header')).toBeNull();
    expect(screen.queryByTestId('bottom-sheet-footer')).toBeNull();
    expect(screen.queryByTestId('bottom-sheet-scroll')).toBeNull();
  });
});
