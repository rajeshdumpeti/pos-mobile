import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { Redirect, useIsFocused, useRouter } from 'expo-router';
import {
  Banner,
  DayScreen,
  DayText,
  Icon,
  Skeleton,
  SkeletonGroup,
  StateCard,
  Toast,
  daylightHaptics,
  useConfirm,
  useFloatingChrome,
  useReducedMotion,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { LifeTabBar } from '@/features/app-shell/LifeTabBar';
import { Action, PageHeader } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { useAfterSheet } from '@/features/workout/components/useAfterSheet';
import { addDays, longDate } from '@/features/workout/logic/dates';
import { randomId } from '@/lib/ids/randomId';
import { routes, useSafeNavigation } from '@/navigation';
import { useFood } from '../FoodContext';
import { CoachLine } from '../components/CoachLine';
import { DayNumbers } from '../components/DayNumbers';
import { DayPicker } from '../components/DayPicker';
import { DaySheet, type DaySheetPage } from '../components/DaySheet';
import { FlyingFood } from '../components/FlyingFood';
import { MealCard } from '../components/MealCard';
import { PortionSheet } from '../components/PortionSheet';
import { WaitingFood } from '../components/WaitingFood';
import { WeekChart } from '../components/WeekChart';
import { ESTIMATES, SAMPLE } from '../components/words';
import { isSampleList } from '../foods/catalog';
import { foodCoach } from '../logic/coach';
import { mealNames, meals, ofDay, ofMeal } from '../logic/day';
import { foodRoutes } from '../routes';
import type { FoodEntry, FoodSettings, Meal } from '../types';
import { GoalsScreen } from './GoalsScreen';

/** Goals first. Without them there is nothing to fill. */
export function FoodHomeScreen() {
  const { overview, off } = useFood();
  if (off) return <Redirect href={routes.app.life} />;
  if (!overview) return <NotLoaded />;
  return overview.settings ? <Day settings={overview.settings} /> : <GoalsScreen />;
}

function NotLoaded() {
  const navigation = useSafeNavigation();
  const router = useRouter();
  const { loading, offline, failure, refresh, waiting } = useFood();
  const noSignal = offline || failure?.kind === 'offline';
  return (
    <DayScreen overlay={<LifeTabBar />}>
      <PageHeader title="Food" onBack={() => navigation.backOrReplace(routes.app.index)} />
      {loading ? (
        <SkeletonGroup accessibilityLabel="Loading your food" style={{ gap: 14 }}>
          <Skeleton height={70} radius="summary" />
          <Skeleton height={210} radius="summary" />
          <Skeleton height={260} radius="summary" />
        </SkeletonGroup>
      ) : (
        <>
          {waiting.entries.length ? <WaitingFood /> : null}
          <StateCard
            tone={noSignal ? 'notice' : 'error'}
            icon={noSignal ? 'wifi' : undefined}
            title={noSignal ? 'No signal' : 'We can’t load your food'}
            body={
              noSignal
                ? 'Everything you saved is safe. You can add food now, and it goes out later.'
                : (failure?.message ?? 'Try again in a moment.')
            }
            actionLabel="Try again"
            onAction={() => void refresh()}
          />
          {noSignal ? (
            <Action
              kind="primary"
              icon="plus"
              label="Add food"
              onPress={() => router.navigate(foodRoutes.add)}
            />
          ) : null}
        </>
      )}
    </DayScreen>
  );
}

const DAYS = 7;
type Note = { id: number; text: string; undo?: () => void };

function Day({ settings }: { settings: FoodSettings }) {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const { daylight } = useTheme();
  const { colors } = daylight;
  const chrome = useFloatingChrome();
  const food = useFood();
  const { today, entries: week, add, change, remove, justAdded, shown } = food;
  const [chosen, setChosen] = useState<string>();
  const [page, setPage] = useState<DaySheetPage>();
  const [editing, setEditing] = useState<string>();
  const [note, setNote] = useState<Note>();
  const [flight, setFlight] = useState<readonly FoodEntry[]>([]);
  const [bright, setBright] = useState<ReadonlySet<string>>(new Set());
  const { ask, dialog } = useConfirm();
  const afterSheet = useAfterSheet();
  const plates = {
    protein: useRef<View>(null),
    carbs: useRef<View>(null),
    fiber: useRef<View>(null),
  };
  const days = useMemo(
    () => Array.from({ length: DAYS }, (_, index) => addDays(today, index - DAYS + 1)),
    [today],
  );
  // At midnight a day can leave the strip.
  const date = chosen && days.includes(chosen) ? chosen : today;
  const isToday = date === today;
  const entries = ofDay(week, date);
  const before = ofDay(week, addDays(date, -1));
  const edited = entries.find((entry) => entry.id === editing);
  const say = (text: string, undo?: () => void) =>
    setNote((old) => ({ id: (old?.id ?? 0) + 1, text, undo }));

  // Food that was just added, here or on the page before: show its day, let it land, offer Undo.
  useEffect(() => {
    if (!focused || !justAdded.length) return;
    const added = week.filter((entry) => justAdded.includes(entry.id));
    if (added[0]) {
      const ids = [...justAdded];
      setChosen(added[0].local_date);
      setBright(new Set(ids));
      if (!reduced) setFlight(added);
      daylightHaptics.success();
      say(`Added to ${mealNames[added[0].meal].toLowerCase()}`, () => ids.forEach(remove));
    }
    shown();
  }, [focused, justAdded, reduced, remove, shown, week]);
  useEffect(() => {
    if (!bright.size) return;
    const timer = setTimeout(() => setBright(new Set()), 2200);
    return () => clearTimeout(timer);
  }, [bright]);

  const open = (more: { meal?: Meal; say?: '1'; pick?: string }) =>
    router.navigate({ pathname: foodRoutes.add, params: { date, ...more } });
  const askDelete = (entry: FoodEntry) =>
    ask({
      title: `Delete ${entry.portion.name}?`,
      body: `It is taken out of ${mealNames[entry.meal].toLowerCase()} and all charts. You can undo it.`,
      action: 'Delete',
      run: () => {
        remove(entry.id);
        // A new ID: the server may have deleted the old one already.
        say(`${entry.portion.name} deleted`, () => add([{ ...entry, id: randomId() }]));
      },
    });
  const again = (meal: Meal) =>
    add(
      ofMeal(before, meal).map((entry) => ({
        ...entry,
        id: randomId(),
        local_date: date,
        source: 'again' as const,
        note: null,
      })),
    );
  return (
    <View style={{ flex: 1 }}>
      <DayScreen
        testID="food-home"
        floatingActions
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => void food.refresh()}
            tintColor={colors.accent}
          />
        }
        overlay={
          <>
            {note ? (
              <Toast
                key={note.id}
                visible
                message={note.text}
                actionLabel={note.undo ? 'Undo' : undefined}
                onAction={() => {
                  note.undo?.();
                  setNote(undefined);
                }}
                onDismiss={() => setNote(undefined)}
                duration={note.undo ? 6000 : undefined}
                bottom={chrome.actionsBottom + 68}
              />
            ) : null}
            <Dock
              bottom={chrome.actionsBottom}
              onFind={() => open({})}
              onSay={() => open({ say: '1' })}
            />
            <LifeTabBar />
          </>
        }
      >
        <PageHeader
          title="Food"
          line={isToday ? `Today, ${longDate(date).split(', ')[1]}` : longDate(date)}
          onBack={() => navigation.backOrReplace(routes.app.index)}
          trailing={
            <Touch
              accessibilityRole="button"
              accessibilityLabel="Your goals"
              onPress={() => router.navigate(foodRoutes.goals)}
              radius={22}
              style={{
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
                paddingHorizontal: 15,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              }}
            >
              <Icon name="sliders" size={18} />
              <DayText variant="buttonCompact">Goals</DayText>
            </Touch>
          }
        />
        {isSampleList ? <Banner variant="notice" message={SAMPLE} /> : null}
        <WaitingFood />
        {food.failure && !food.offline ? (
          <Banner
            variant="error"
            message={food.failure.message}
            actionLabel="Try again"
            onAction={() => void food.refresh()}
          />
        ) : null}
        <DayPicker
          days={days}
          selected={date}
          known={new Set(week.map((entry) => entry.local_date))}
          onSelect={setChosen}
        />
        <DayNumbers
          entries={entries}
          settings={settings}
          flying={new Set([...justAdded, ...flight.map((entry) => entry.id)])}
          plates={plates}
          onNutrient={(nutrient) => setPage({ kind: 'nutrient', nutrient })}
          onMore={() => setPage({ kind: 'more' })}
        />
        <CoachLine
          key={date}
          coach={foodCoach({ entries, settings, minute: food.now(), isToday })}
          onIdea={(idea) => open({ pick: idea.reference })}
        />
        {meals.map((meal) => (
          <MealCard
            key={meal}
            meal={meal}
            entries={ofMeal(entries, meal)}
            hideCalories={settings.are_calories_hidden}
            sameLabel={
              ofMeal(before, meal).length
                ? isToday
                  ? 'Same as yesterday'
                  : 'Same as day before'
                : undefined
            }
            bright={bright}
            onAdd={() => open({ meal })}
            onSame={() => again(meal)}
            onMeal={() => setPage({ kind: 'meal', meal })}
            onEntry={(entry) => setEditing(entry.id)}
            onAmount={(entry, quantity_milli) =>
              quantity_milli < 1
                ? askDelete(entry)
                : change({ ...entry, portion: { ...entry.portion, quantity_milli } })
            }
          />
        ))}
        <WeekChart days={days} entries={week} settings={settings} />
        <Touch
          accessibilityRole="button"
          accessibilityLabel={`${ESTIMATES}. About these numbers`}
          onPress={() => setPage({ kind: 'about' })}
          radius={16}
          style={{
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 7,
          }}
        >
          <Icon name="info" size={16} color="textSecondary" />
          <DayText
            variant="support"
            color="textSecondary"
            style={{ textDecorationLine: 'underline' }}
          >
            {ESTIMATES}
          </DayText>
        </Touch>
      </DayScreen>
      {flight.length ? (
        <FlyingFood
          key={flight[0]!.id}
          entries={flight}
          settings={settings}
          plates={plates}
          onLanded={() => setFlight([])}
        />
      ) : null}
      <DaySheet
        page={page}
        onPage={setPage}
        entries={entries}
        week={week}
        days={days}
        settings={settings}
        onAddTo={(meal) => {
          setPage(undefined);
          afterSheet(() => open({ meal }));
        }}
        onSaveMeal={async (name, meal) => {
          const problem = await food.saveMeal({
            id: randomId(),
            name,
            items: ofMeal(entries, meal).map((entry) => entry.portion),
          });
          if (!problem) {
            setPage(undefined);
            say('Meal saved');
          }
          return problem;
        }}
        onClose={() => setPage(undefined)}
      />
      <PortionSheet
        portion={edited?.portion}
        eaten={edited && { meal: edited.meal, minute: edited.eaten_minute, note: edited.note }}
        hideCalories={settings.are_calories_hidden}
        onSave={(portion, eaten) => {
          if (edited && eaten)
            change({
              ...edited,
              portion,
              meal: eaten.meal,
              eaten_minute: eaten.minute,
              note: eaten.note,
            });
          setEditing(undefined);
        }}
        onDelete={() => {
          setEditing(undefined);
          if (edited) afterSheet(() => askDelete(edited));
        }}
        onClose={() => setEditing(undefined)}
      />
      {dialog}
    </View>
  );
}

/** Always in reach: search for a food, or say what you ate. */
function Dock({
  bottom,
  onFind,
  onSay,
}: {
  bottom: number;
  onFind: () => void;
  onSay: () => void;
}) {
  const { daylight } = useTheme();
  const { colors, spacing, elevation } = daylight;
  return (
    <View
      style={{
        position: 'absolute',
        left: spacing.screen,
        right: spacing.screen,
        bottom,
        flexDirection: 'row',
        gap: 10,
      }}
    >
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Search food"
        onPress={onFind}
        radius={29}
        outerStyle={{ flex: 1 }}
        style={{
          height: 58,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 11,
          paddingHorizontal: 20,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          ...elevation.float,
        }}
      >
        <Icon name="plus" size={20} strokeWidth={2.2} color="textSecondary" />
        <DayText variant="label" color="textSecondary" maxFontSizeMultiplier={1.5}>
          Add food
        </DayText>
      </Touch>
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Say what you ate"
        onPress={onSay}
        radius={29}
        style={{
          width: 58,
          height: 58,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.accent,
          ...elevation.float,
        }}
      >
        <Icon name="mic" size={24} color="onAccent" />
      </Touch>
    </View>
  );
}
