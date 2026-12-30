import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import { FoodProvider } from '../FoodProvider';
import { useFood } from '../FoodContext';
import { FoodLogTile } from '../components/FoodLogTile';
import { examples } from '../components/VoiceSheet';
import { everyday } from '../foods/catalog';
import { understandFood, wordsFor } from '../logic/say';
import { LifeFoodTile } from '../components/LifeFoodTile';
import {
  entryFixture,
  overviewFixture,
  productFixture,
  settingsFixture,
  TODAY,
  uuid,
  YESTERDAY,
} from '../testFixtures';
import type { FoodEntryChange, FoodOverview, FoodSettings } from '../types';
import { AddFoodScreen } from './AddFoodScreen';
import { FoodHomeScreen } from './FoodHomeScreen';
import { GoalsScreen } from './GoalsScreen';

const mockService = {
  overview: jest.fn(),
  searchProducts: jest.fn(),
  aboutYou: jest.fn(),
  saveEntries: jest.fn(),
  deleteEntry: jest.fn(),
  saveSettings: jest.fn(),
  saveOwnFood: jest.fn(),
  deleteOwnFood: jest.fn(),
  saveMeal: jest.fn(),
  deleteMeal: jest.fn(),
};
jest.mock('../data/service', () => ({
  get foodService() {
    return mockService;
  },
}));
jest.mock('@/features/today/PlanningProvider', () => {
  const planning = {
    account: 'account-1',
    credential: () => 'token',
    current: () => true,
    recover: async () => undefined,
  };
  return { planningRoot: ['daily-planning'], usePlanning: () => planning };
});
let mockConnectivity = 'online';
const mockNet = new Set<() => void>();
jest.mock('@/features/auth/integration/useConnectivity', () => {
  const { useSyncExternalStore } = jest.requireActual('react');
  return {
    useAuthenticationConnectivity: () =>
      useSyncExternalStore(
        (listener: () => void) => {
          mockNet.add(listener);
          return () => mockNet.delete(listener);
        },
        () => mockConnectivity,
      ),
  };
});
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));
let mockParams: Record<string, string> = {};
const mockRouter = { navigate: jest.fn() };
const mockBack = jest.fn();
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
    useIsFocused: () => true,
    Redirect: ({ href }: { href: string }) => <Text>{`Redirect ${href}`}</Text>,
  };
});
jest.mock('@/navigation', () => ({
  routes: { app: { index: '/', life: '/life' } },
  useSafeNavigation: () => ({ backOrReplace: mockBack }),
}));
jest.mock('@/features/app-shell/LifeTabBar', () => ({ LifeTabBar: () => null }));
jest.mock('@/features/app-shell/LifeTiles', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    LifeTile: ({ line, onPress }: { line: string; onPress: () => void }) => (
      <Text onPress={onPress}>{line}</Text>
    ),
    LifeTileLoading: () => <Text>Loading</Text>,
  };
});
jest.mock('@/features/voice/VoiceEntryProvider', () => ({ useVoiceEntry: () => undefined }));
jest.mock('@/features/voice/availability', () => ({
  useVoiceAvailability: () => ({ enabled: false }),
}));
jest.mock('@/features/voice/sheet/ListeningView', () => ({ ListeningView: () => null }));

/** 1 PM in New York. */
const NOW = Date.parse('2027-01-18T18:00:00Z');
let server: FoodOverview;
let food: ReturnType<typeof useFood>;
const Reader = () => {
  food = useFood();
  return null;
};
const flush = async (ms = 5) => {
  for (let i = 0; i < 8; i += 1)
    await act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
};
const net = async (state: 'online' | 'offline') => {
  mockConnectivity = state;
  await act(async () => mockNet.forEach((listener) => listener()));
  await flush();
};
const page = (child: React.ReactElement, client: QueryClient) => (
  <QueryClientProvider client={client}>
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <FoodProvider>
          <Reader />
          {child}
        </FoodProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  </QueryClientProvider>
);
async function open(child: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const view = await render(page(child, client));
  await flush();
  return {
    ...view,
    go: async (next: React.ReactElement) => {
      await view.rerender(page(next, client));
      await flush();
    },
  };
}
const tap = async (label: string | RegExp) => {
  await act(async () => void fireEvent.press(screen.getByLabelText(label)));
  await flush();
};
const type = async (label: string | RegExp, text: string) => {
  await act(async () => void fireEvent.changeText(screen.getByLabelText(label), text));
  await flush();
};
const sent = (call = 0): FoodEntryChange[] => mockService.saveEntries.mock.calls[call]![2];
const error = (code: string) => new ApiError('unexpected', 'x', { code, status: 409 } as never);

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: () => undefined } as never);
  process.env.EXPO_PUBLIC_FOOD_ENABLED = 'true';
  mockConnectivity = 'online';
  mockParams = {};
  await AsyncStorage.clear();
  jest.clearAllMocks();
  server = overviewFixture();
  mockService.overview.mockImplementation(async () => server);
  mockService.searchProducts.mockResolvedValue([]);
  mockService.aboutYou.mockResolvedValue({ weight_grams: 70_000 });
  mockService.saveEntries.mockImplementation(
    async (_token: string, _zone: string, entries: FoodEntryChange[]) => {
      const plain = entries.map((change) => {
        const entry: Partial<FoodEntryChange> = { ...change };
        delete entry.is_new;
        return entry as FoodOverview['entries'][number];
      });
      const ids = new Set(plain.map((one) => one.id));
      server = {
        ...server,
        entries: [...server.entries.filter((one) => !ids.has(one.id)), ...plain],
      };
      return plain;
    },
  );
  mockService.deleteEntry.mockImplementation(async (_token: string, id: string) => {
    server = { ...server, entries: server.entries.filter((one) => one.id !== id) };
  });
  mockService.saveSettings.mockImplementation(async (_token: string, settings: FoodSettings) => {
    server = { ...server, settings };
    return settings;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('goals', () => {
  test('come before Food, are never set by themselves, and open the page once saved', async () => {
    server = overviewFixture({ settings: null });
    await open(<FoodHomeScreen />);
    expect(screen.getByText('First, set your goals')).toBeOnTheScreen();
    await tap('Start with Food');
    expect(screen.getByText('Please check your goals above.')).toBeOnTheScreen();
    expect(mockService.saveSettings).not.toHaveBeenCalled();
    await type(/^Calories/, '900');
    await tap('Use 80 for protein');
    await tap('Use 28 for fiber');
    await tap('Start with Food');
    expect(screen.getByText(/does not take goals under 1,200/)).toBeOnTheScreen();
    await tap('Use 2000 for calories');
    await tap('Start with Food');
    expect(mockService.saveSettings.mock.calls[0]![1]).toEqual(
      settingsFixture({ protein_goal_grams: 80 }),
    );
    expect(screen.getByLabelText('Your goals')).toBeOnTheScreen();
  });
  test('can change later, also calories that are hidden and what is not eaten', async () => {
    await open(<GoalsScreen />);
    await tap('Show calories');
    await tap('Fish');
    await tap('Save goals');
    expect(mockService.saveSettings.mock.calls[0]![1]).toEqual(
      settingsFixture({ are_calories_hidden: true, avoided: ['fish'] }),
    );
    expect(mockBack).toHaveBeenCalled();
  });
  test('say when they could not be saved', async () => {
    mockService.saveSettings.mockRejectedValue(new ApiError('network', 'x'));
    await open(<GoalsScreen />);
    await tap('Save goals');
    expect(screen.getByText(/Nothing was changed/)).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('the page', () => {
  test('shows the day, and hides calories everywhere when asked', async () => {
    server = overviewFixture({ entries: [entryFixture(1, 'egg', 'breakfast', { quantity: 2 })] });
    const view = await open(<FoodHomeScreen />);
    expect(screen.getByLabelText(/^Protein, \d+ grams of 110$/)).toBeOnTheScreen();
    expect(screen.getAllByText(/kcal/).length).toBeGreaterThan(0);
    await view.unmount();
    server = { ...server, settings: settingsFixture({ are_calories_hidden: true }) };
    await open(<FoodHomeScreen />);
    expect(screen.queryByText(/kcal|Calories/)).toBeNull();
  });
  test('+ and − change the amount, and the last one asks before it deletes', async () => {
    server = overviewFixture({ entries: [entryFixture(1, 'egg')] });
    await open(<FoodHomeScreen />);
    await tap('More Egg');
    expect(sent()).toMatchObject([
      { id: uuid(1), is_new: false, portion: { quantity_milli: 2000 } },
    ]);
    await tap('Less Egg');
    await tap('Less Egg');
    expect(screen.getByText('Delete Egg?')).toBeOnTheScreen();
    expect(mockService.deleteEntry).not.toHaveBeenCalled();
    await tap('Delete');
    expect(mockService.deleteEntry).toHaveBeenCalledWith('token', uuid(1));
    expect(food.entries).toEqual([]);
    await tap('Undo');
    expect(food.entries).toHaveLength(1);
    // The server deleted the old one already, so it comes back as a new one.
    expect(food.entries[0]!.id).not.toBe(uuid(1));
  });
  test('adds the same as yesterday with one tap, and takes it back with Undo', async () => {
    server = overviewFixture({
      entries: [
        entryFixture(1, 'egg', 'lunch', { local_date: YESTERDAY }),
        entryFixture(2, 'apple', 'lunch', { local_date: YESTERDAY }),
      ],
    });
    await open(<FoodHomeScreen />);
    await tap('Lunch: Same as yesterday');
    expect(sent().map((one) => [one.local_date, one.meal, one.source, one.is_new])).toEqual([
      [TODAY, 'lunch', 'again', true],
      [TODAY, 'lunch', 'again', true],
    ]);
    expect(screen.getByText('Added to lunch')).toBeOnTheScreen();
    await tap('Undo');
    expect(food.entries.filter((one) => one.local_date === TODAY)).toEqual([]);
  });
  test('opens one food to change meal, time and note', async () => {
    server = overviewFixture({ entries: [entryFixture(1, 'egg')] });
    await open(<FoodHomeScreen />);
    await tap(/^Egg, /);
    await type('Amount', '1,5');
    await tap('15 minutes later');
    await type('Note', ' Ate out ');
    await act(async () => void fireEvent.press(screen.getByRole('tab', { name: 'Lunch' })));
    await tap('Done');
    expect(sent()[0]).toMatchObject({
      meal: 'lunch',
      eaten_minute: 495,
      note: 'Ate out',
      portion: { quantity_milli: 1500 },
    });
  });
  test('an off switch on the server hides Food', async () => {
    mockService.overview.mockRejectedValue(error('food_not_enabled'));
    await open(<FoodHomeScreen />);
    expect(screen.getByText('Redirect /life')).toBeOnTheScreen();
  });
});

describe('adding', () => {
  test('every example that POS shows is understood completely', () => {
    const words = wordsFor(everyday);
    for (const text of Object.values(examples).flat()) {
      const { foods, unknown } = understandFood(text, words);
      expect([text, foods.length > 1, unknown]).toEqual([text, true, []]);
    }
  });
  test('search, plus, add: saved at once with this meal and time', async () => {
    await open(<AddFoodScreen />);
    await type('Search food', 'banana');
    await tap('Add Banana');
    await tap(/^Add to lunch, 1:00/);
    expect(sent()).toMatchObject([
      {
        local_date: TODAY,
        meal: 'lunch',
        eaten_minute: 780,
        is_new: true,
        portion: { food_reference: 'pos:banana', quantity_milli: 1000 },
      },
    ]);
    expect(mockBack).toHaveBeenCalled();
  });
  test('a written meal fills the basket, says what it did not find, and saves nothing yet', async () => {
    mockParams = { say: '1', meal: 'breakfast' };
    await open(<AddFoodScreen />);
    await type('Write what you ate', 'two eggs and dragonfruit');
    await tap('Next');
    expect(screen.getByText('Is this right?')).toBeOnTheScreen();
    expect(screen.getByText('I did not find “dragonfruit”.')).toBeOnTheScreen();
    expect(mockService.saveEntries).not.toHaveBeenCalled();
    await tap(/^Add to breakfast/);
    expect(sent()).toMatchObject([{ source: 'voice', portion: { quantity_milli: 2000 } }]);
  });
  test('an own food keeps unknown numbers unknown', async () => {
    mockService.saveOwnFood.mockImplementation(async (_token: string, one: unknown) => one);
    await open(<AddFoodScreen />);
    await type('Search food', 'grandma soup');
    await tap(/Add “grandma soup” as my own food/);
    await type('Protein, g', '12');
    await tap('Save and add');
    expect(mockService.saveOwnFood.mock.calls[0]![1]).toMatchObject({
      name: 'Grandma soup',
      nutrients: { protein_milligrams: 12_000, energy_calories: null, fiber_milligrams: null },
    });
    expect(screen.getByText(/^1 food for lunch$/)).toBeOnTheScreen();
  });
  test('asks before a full basket is left', async () => {
    mockParams = { pick: 'pos:tuna' };
    await open(<AddFoodScreen />);
    await tap('Back from Is this right?');
    await tap('Back from Add food');
    expect(screen.getByText('Leave without adding?')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    await tap('Leave');
    await flush(100);
    expect(mockBack).toHaveBeenCalled();
    expect(mockService.saveEntries).not.toHaveBeenCalled();
  });
});

describe('packaged foods', () => {
  const search = async (text: string) => {
    await type('Search food', text);
    await flush(100);
  };
  test('are asked once the typing stops, and added with the numbers of the label', async () => {
    mockService.searchProducts.mockResolvedValue([productFixture()]);
    await open(<AddFoodScreen />);
    await type('Search food', 'qu');
    await type('Search food', 'que');
    await search('Quest');
    expect(mockService.searchProducts.mock.calls.map((call) => call[1])).toEqual(['quest']);
    expect(screen.getByText('Packaged foods')).toBeOnTheScreen();
    expect(screen.getByText('Label from 2022 · 1 bar')).toBeOnTheScreen();
    await tap('Add Protein Bar, Rocky Road (Quest)');
    await tap(/^Add to lunch, 1:00/);
    expect(sent()[0]!.portion).toMatchObject({
      food_reference: 'usda:gtin-888849000012',
      numbers_from: 'label',
      nutrients: { fiber_milligrams: null },
    });
  });
  test('two letters are not worth asking', async () => {
    await open(<AddFoodScreen />);
    await search('qu');
    expect(mockService.searchProducts).not.toHaveBeenCalled();
  });
  test('show six first, and the rest with one tap', async () => {
    mockService.searchProducts.mockResolvedValue(
      Array.from({ length: 9 }, (_, i) =>
        productFixture({ food_reference: `usda:gtin-${i + 1}`, name: `Zed bar ${i + 1}` }),
      ),
    );
    await open(<AddFoodScreen />);
    await search('zed bar');
    expect(screen.getAllByLabelText(/^Add Zed bar/)).toHaveLength(6);
    await tap('Show 3 more. Packaged foods');
    expect(screen.getAllByLabelText(/^Add Zed bar/)).toHaveLength(9);
  });
  test('a pack that says something else becomes the own food, with the same amount', async () => {
    mockService.searchProducts.mockResolvedValue([productFixture()]);
    mockService.saveOwnFood.mockImplementation(async (_token: string, own: unknown) => own);
    await open(<AddFoodScreen />);
    await search('quest');
    await tap(/^Protein Bar, Rocky Road/);
    expect(screen.queryByLabelText('Add to favorites')).toBeNull();
    await tap('My pack says something else');
    await flush(100);
    expect(screen.getByLabelText('Protein, g').props.value).toBe('20');
    expect(screen.getByLabelText('Fiber, g').props.value).toBe('');
    await type('Fiber, g', '12');
    await tap('Save and add');
    expect(mockService.saveOwnFood.mock.calls[0]![1]).toMatchObject({
      name: 'Protein Bar, Rocky Road (Quest)',
      unit_name: 'bar',
      unit_milligrams: 60_000,
      nutrients: { energy_calories: 210_000, fiber_milligrams: 12_000 },
    });
    await tap(/^Add to lunch, 1:00/);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]!.portion).toMatchObject({
      numbers_from: 'own',
      quantity_milli: 1000,
      nutrients: { fiber_milligrams: 12_000 },
    });
  });
  test('a failure or no signal never hides the other foods', async () => {
    mockService.searchProducts.mockRejectedValueOnce(new ApiError('network', 'x'));
    await open(<AddFoodScreen />);
    await search('banana');
    expect(screen.getByLabelText('Add Banana')).toBeOnTheScreen();
    expect(screen.getByText('Packaged foods did not load.')).toBeOnTheScreen();
    mockService.searchProducts.mockResolvedValue([productFixture({ name: 'Banana chips (Zed)' })]);
    await tap('Try again');
    expect(screen.getByLabelText('Add Banana chips (Zed)')).toBeOnTheScreen();
    await net('offline');
    await search('apple');
    expect(screen.getByText(/Packaged foods need one/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Add Apple')).toBeOnTheScreen();
    expect(mockService.searchProducts).toHaveBeenCalledTimes(2);
  });
});

describe('without a signal', () => {
  const add = async () => {
    await act(async () => food.add([entryFixture(7, 'apple')]));
    await flush();
  };
  test('food waits on the phone, survives a restart and goes out by itself', async () => {
    const first = await open(<FoodHomeScreen />);
    await net('offline');
    await add();
    expect(mockService.saveEntries).not.toHaveBeenCalled();
    expect(screen.getByText(/1 food is safe on this phone/)).toBeOnTheScreen();
    await first.unmount();
    await open(<FoodHomeScreen />);
    expect(food.waiting.entries).toHaveLength(1);
    // Without an answer from the server food can still be added.
    expect(screen.getByLabelText('Add food')).toBeOnTheScreen();
    await net('online');
    expect(sent()).toMatchObject([{ id: uuid(7), is_new: true }]);
    expect(food.waiting.entries).toEqual([]);
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
  test('a lost answer sends the same food again with the same ID', async () => {
    await open(<FoodHomeScreen />);
    mockService.saveEntries.mockRejectedValueOnce(new ApiError('timeout', 'x'));
    await add();
    expect(food.waiting.entries).toHaveLength(1);
    await act(async () => food.retry());
    await flush();
    expect(sent(1)[0]!.id).toBe(sent(0)[0]!.id);
    expect(food.waiting.entries).toEqual([]);
  });
  test('one refused food does not hold back the others, and is never lost silently', async () => {
    await open(<FoodHomeScreen />);
    const save = mockService.saveEntries.getMockImplementation()!;
    mockService.saveEntries.mockImplementation(
      async (token: string, zone: string, entries: FoodEntryChange[]) => {
        if (entries.some((one) => one.id === uuid(8))) throw error('food_conflict');
        return save(token, zone, entries);
      },
    );
    await act(async () => food.add([entryFixture(7, 'apple'), entryFixture(8, 'egg')]));
    await flush();
    expect(server.entries.map((one) => one.id)).toEqual([uuid(7)]);
    expect(food.waiting.entries).toMatchObject([{ entry: { id: uuid(8) }, isNew: true }]);
    expect(screen.getByText(/The server did not accept this/)).toBeOnTheScreen();
  });
  test('food added before there were goals goes out once they are set', async () => {
    server = overviewFixture({ settings: null });
    const save = mockService.saveEntries.getMockImplementation()!;
    mockService.saveEntries.mockImplementation(
      async (token: string, zone: string, entries: FoodEntryChange[]) => {
        if (!server.settings) throw error('food_goals_missing');
        return save(token, zone, entries);
      },
    );
    await open(<FoodHomeScreen />);
    await add();
    expect(food.waiting.entries[0]!.refused).toBe('Set your goals first.');
    await act(async () => void (await food.saveSettings(settingsFixture())));
    await flush();
    expect(food.waiting.entries).toEqual([]);
    expect(server.entries).toHaveLength(1);
  });
});

describe('the way in', () => {
  test('Life shows today, or asks for goals', async () => {
    server = overviewFixture({ entries: [entryFixture(1, 'egg')] });
    const view = await open(<LifeFoodTile />);
    expect(screen.getByText(/Protein \d+ of 110 g/)).toBeOnTheScreen();
    await view.unmount();
    server = overviewFixture({ settings: null });
    await open(<LifeFoodTile />);
    expect(screen.getByText('Set your goals to start')).toBeOnTheScreen();
  });
  test('Quick Log goes straight to adding', async () => {
    await open(<FoodLogTile soon={null} />);
    await tap('Add food');
    expect(mockRouter.navigate.mock.calls.map(([href]) => href)).toEqual([
      '/(app)/food',
      '/(app)/food/add',
    ]);
  });
});
