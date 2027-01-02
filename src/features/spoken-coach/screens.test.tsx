import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import type { SessionState } from '@/features/auth/session';
import { FoodState, type FoodContext } from '@/features/food/FoodContext';
import { SpokenFood } from '@/features/food/SpokenFood';
import {
  entryFixture as food,
  overviewFixture as foodOverview,
  settingsFixture,
  TODAY as FOOD_DAY,
} from '@/features/food/testFixtures';
import { AppSettingsScreen } from '@/features/profile/screens/AppSettingsScreen';
import { FinishedScreen } from '@/features/workout/screens/FinishedScreen';
import { overviewFixture, workoutFixture } from '@/features/workout/testFixtures';
import { renderWorkout } from '@/features/workout/testSupport';
import { spokenChoice } from './choice';

let mockAccount = 'spoken-0';
let mockCanSpeak = true;
const mockSpeak = jest.fn(async (_words: string) => undefined);
jest.mock('./native', () => ({
  canSpeak: () => mockCanSpeak,
  speak: (words: string) => mockSpeak(words),
  stopSpeaking: async () => undefined,
}));
jest.mock('@/features/today/PlanningProvider', () => ({
  ...jest.requireActual('@/features/today/PlanningProvider'),
  usePlanning: () => ({ account: mockAccount }),
}));
jest.mock('@/features/auth/session', () => ({
  useSession: (): SessionState => ({
    status: 'signedIn',
    account: { accountId: mockAccount, onboardingRequired: false, displayName: 'Sam Taylor' },
  }),
}));
const workout = workoutFixture('2027-01-18');
let mockOverview = overviewFixture();
jest.mock('@/features/workout/data/useWorkout', () => ({
  useWorkout: () => ({ overview: mockOverview }),
}));
jest.mock('@/features/workout/TrainingContext', () => ({
  useTraining: () => ({ unsent: [], ready: true, sending: false }),
}));
jest.mock('@/features/profile/components/Page', () => {
  const { View } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/features/profile/components/Page'),
    Page: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    useSay: () => ({ say: jest.fn(), toast: null }),
  };
});
jest.mock('@/navigation', () => ({ routes: { app: { index: '/' } } }));
jest.mock('expo-router', () => ({
  useRouter: () => ({}),
  useLocalSearchParams: () => ({ id: mockOverview.recent_workouts[0]?.id }),
  useIsFocused: () => true,
  Redirect: () => null,
}));

const flush = async (ms = 50) =>
  void (await act(async () => void (await jest.advanceTimersByTimeAsync(ms))));
let count = 0;
beforeEach(() => {
  mockSpeak.mockClear();
  mockCanSpeak = true;
  mockAccount = `spoken-${(count += 1)}`;
  process.env.EXPO_PUBLIC_PROFILE_ENABLED = 'true';
  process.env.EXPO_PUBLIC_FOOD_ENABLED = 'true';
  mockOverview = overviewFixture({ recent_workouts: [workout] });
  jest.useFakeTimers({ now: Date.parse(workout.finished_at) + 2_000 });
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_PROFILE_ENABLED;
  delete process.env.EXPO_PUBLIC_FOOD_ENABLED;
});
const FIRST =
  'Well done, Sam. 1 exercise. 45 minutes. Your first one. Starting is the hardest part.';

test('asked once after a workout, and a yes is heard at once', async () => {
  const view = renderWorkout(<FinishedScreen />);
  await flush();
  expect(mockSpeak).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole('button', { name: 'Yes, let me hear it' }));
  await flush();
  expect(mockSpeak.mock.calls).toEqual([[FIRST]]);
  expect(screen.getByText(/I will talk to you from now on/)).toBeTruthy();
  view.unmount();
  renderWorkout(<FinishedScreen />);
  await flush();
  expect(mockSpeak).toHaveBeenCalledTimes(2);
  expect(screen.queryByText('Want to hear your coach?')).toBeNull();
});

test('a no is kept and nothing is said', async () => {
  const view = renderWorkout(<FinishedScreen />);
  await flush();
  fireEvent.press(screen.getByRole('button', { name: 'No, thanks' }));
  await flush();
  view.unmount();
  renderWorkout(<FinishedScreen />);
  await flush();
  expect(screen.queryByText('Want to hear your coach?')).toBeNull();
  expect(mockSpeak).not.toHaveBeenCalled();
});

test('quiet with VoiceOver, on a later visit, and on a phone that cannot speak', async () => {
  await spokenChoice.change(mockAccount, true);
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  renderWorkout(<FinishedScreen />).unmount();
  await flush();
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  jest.setSystemTime(Date.parse(workout.finished_at) + 60 * 60_000);
  renderWorkout(<FinishedScreen />).unmount();
  await flush();
  jest.setSystemTime(Date.parse(workout.finished_at) + 2_000);
  mockCanSpeak = false;
  mockAccount = 'never-asked';
  renderWorkout(<FinishedScreen />);
  await flush();
  expect(screen.queryByText('Want to hear your coach?')).toBeNull();
  expect(mockSpeak).not.toHaveBeenCalled();
});

test('the switch in App settings says hello, and is hidden on a phone that cannot speak', async () => {
  const view = renderWorkout(<AppSettingsScreen />);
  await flush();
  fireEvent.press(screen.getByRole('switch', { name: /Coach speaks/ }));
  await flush();
  expect(mockSpeak.mock.calls).toEqual([['Hi, Sam. I will tell you when you did something good.']]);
  view.unmount();
  mockCanSpeak = false;
  renderWorkout(<AppSettingsScreen />);
  await flush();
  expect(screen.queryByText('Coach speaks')).toBeNull();
});

test('the protein goal is said once a day, only for food that was just added', async () => {
  await spokenChoice.change(mockAccount, true);
  const eggs = [food(1, 'egg'), food(2, 'egg')];
  const overview = foodOverview({ settings: settingsFixture({ protein_goal_grams: 8 }) });
  const page = (entries: typeof eggs, justAdded: string[]) => (
    <FoodState.Provider
      value={{ overview, entries, justAdded, today: FOOD_DAY } as unknown as FoodContext}
    >
      <SpokenFood />
    </FoodState.Provider>
  );
  const view = renderWorkout(page(eggs, []));
  await flush(3_000);
  expect(mockSpeak).not.toHaveBeenCalled();
  view.show(page(eggs, [eggs[1]!.id]));
  // The page clears the mark when the food has landed.
  await flush(500);
  view.show(page(eggs, []));
  await flush(3_000);
  expect(mockSpeak.mock.calls).toEqual([['Well done, Sam. You reached your protein goal today.']]);
  view.show(page(eggs, [eggs[1]!.id]));
  await flush(3_000);
  expect(mockSpeak).toHaveBeenCalledTimes(1);
});
