import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { RefreshControl, View } from 'react-native';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  BottomSheet,
  DayPressable,
  DayText,
  GlassCard,
  Skeleton,
  SkeletonGroup,
  StateCard,
  Toast,
  FLIGHT_MS,
  daylightHaptics,
  floatingChromeLayout,
  useConfirm,
  useFlyingLight,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { TabScreen } from '@/features/app-shell/TabScreen';
import { useShellDestination } from '@/features/app-shell/useShellDestination';
import { shiftDate } from '@/features/plan/calendar';
import { FocusNowRow, isOn } from '@/features/focus/components/FocusRows';
import { useFocusView } from '@/features/focus/data/useFocusView';
import { useFocus } from '@/features/focus/FocusProvider';
import { focusRoutes } from '@/features/focus/routes';
import { TodayProgramCard } from '@/features/programs/components/ProgramCards';
import { useVoiceEntryAction } from '@/features/voice/VoiceEntryButton';
import { useOptionalFood } from '@/features/food/FoodContext';
import { mealNames } from '@/features/food/logic/day';
import { foodRoutes } from '@/features/food/routes';
import { WaterGlasses } from '@/features/water/components/WaterCard';
import { kindWord } from './logic/kindWords';
import { compliment } from '@/features/water/logic/words';
import { GLASS_COUNT, GLASS_NUMBERS } from '@/features/water/types';
import { Action } from '@/features/workout/components/parts';
import { DaySheet as TrainingDaySheet } from '@/features/workout/components/DaySheet';
import { FeelSheet } from '@/features/workout/components/RestDay';
import { useDayChoices } from '@/features/workout/data/useDayChoices';
import { useStart } from '@/features/workout/data/useStart';
import { useAboutYou, usePlanActions } from '@/features/workout/data/useWorkout';
import { goingLine } from '@/features/workout/logic/words';
import type { DayChange, RestFeeling } from '@/features/workout/types';
import { useTraining } from '@/features/workout/TrainingContext';
import { workoutRoutes } from '@/features/workout/routes';
import { routes } from '@/navigation';
import { mapPlanningFailure } from '../failure';
import { laterChoices, type LaterChoice } from '../laterChoices';
import { Rise } from '../motion';
import { usePlanning } from '../PlanningProvider';
import { friendlyTime } from '../presentation';
import { minutesInZone } from '../time';
import type { PlanItem } from '../types';
import { usePlanAction } from '../usePlanAction';
import { useReturnFocus } from '../useReturnFocus';
import { takeArrival } from './arrival';
import type { SunKind } from './art';
import { CoachStage } from './components/CoachStage';
import { MoreRow, MyDayCard, PartRow, TaskRow } from './components/MyDay';
import {
  DaySheet,
  EarlierSheet,
  ProposalSheet,
  ShowSheet,
  TaskSheet,
  WhySheet,
  type ShowChoice,
} from './components/Sheets';
import { SunCard, weekday, type SunMode } from './components/SunCard';
import { useBoard } from './data/useBoard';
import { useBoardActions, type Result } from './data/useBoardActions';
import { useParts } from './data/useParts';
import { coach, type CoachAction } from './logic/coach';
import { doneInOrder, openInOrder } from './logic/day';
import { proposalFor, type Move, type Proposal } from './logic/different';
import { isUnknown } from './logic/sun';

type Sheet =
  | { kind: 'task'; item: PlanItem }
  | { kind: 'why' }
  | { kind: 'proposal'; proposal: Proposal }
  | { kind: 'earlier' }
  | { kind: 'day'; index: number }
  | { kind: 'water' }
  | { kind: 'feel' }
  | { kind: 'show' };
type Note = { id: number; text: string; undo?: () => void; icon: DaylightIconName };

const NOT_NOW_MS = 60 * 60_000;
/** A question about training is asked once a day. */
const TOMORROW_MS = 20 * 60 * 60_000;
/** A long list starts short. Below this many rows everything is shown. */
const LONG_LIST = 9;
const SHORT_LIST = 7;
/** iOS cannot open a page while a sheet is still leaving. */
const SHEET_LEAVES_MS = 450;
const NOTE_MS = 6_000;
/** The page is open and quiet before the light of a workout leaves. */
const ARRIVAL_MS = 700;

/**
 * The new Today: one coach, the day as a sun, and one list. Everything on it is real: a part that
 * is off, hidden or not built yet is simply not there.
 */
export function TodayBoardScreen() {
  const { colors } = useTheme().daylight;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const planning = usePlanning();
  const { board: confirmed, timezone, offline, now, error, oldDay, refresh } = useBoard();
  const actions = useBoardActions(confirmed, timezone ?? 'unresolved', offline);
  const { board } = actions;
  const parts = useParts(planning.account);
  const { focus } = useFocus();
  const focusView = useFocusView();
  const focusOn = isOn(focus);
  const { training: going } = useTraining();
  const voice = useVoiceEntryAction('today');
  const openItem = usePlanAction();
  const openTab = useShellDestination();

  const [mode, setMode] = useState<SunMode>('today');
  const [all, setAll] = useState(false);
  const [asleep, setAsleep] = useState<Readonly<Record<string, number>>>({});
  const [sheet, setSheet] = useState<Sheet>();
  const [note, setNote] = useState<Note>();
  const [arriveIn, setArriveIn] = useState(0);
  const [pulling, setPulling] = useState(false);
  /** The day whose workout gets another place. It stays while the sheet leaves. */
  const [otherDay, setOtherDay] = useState<{ date: string; open: boolean }>();
  const counter = useRef(0);
  const light = useFlyingLight();
  const stage = useRef<View>(null);
  const chart = useRef<View>(null);
  const markOrigin = useReturnFocus(stage);

  /* ---------- small helpers ---------- */
  const say = useCallback((text: string, undo?: () => void, icon: DaylightIconName = 'check') => {
    counter.current += 1;
    setNote({ id: counter.current, text, undo, icon });
  }, []);
  const warn = useCallback((text: string, undo?: () => void) => say(text, undo, 'alert'), [say]);
  const { ask, dialog } = useConfirm();
  const close = () => setSheet(undefined);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  /** Closes the sheet first, then goes. */
  const leave = (go: () => void) => {
    if (!sheet) return go();
    close();
    clearTimeout(wait.current);
    wait.current = setTimeout(go, SHEET_LEAVES_MS);
  };
  /** Says how a save ended. `after` only when it really is saved. */
  const report = (result: Result, after: (item?: PlanItem) => void) => {
    if (!result) return;
    if (result.ok) after(result.item);
    else warn(result.message);
  };
  /** The light flies from the finished thing to the sun, when both are on screen. */
  const fly = (from?: RefObject<View | null>) =>
    setArriveIn(mode === 'today' && light.fly(from, chart) ? FLIGHT_MS - 120 : 0);

  /** Coming from a finished workout: its light flies into the sun, once. */
  const workoutSpot = useRef<View>(null);
  const [isArriving, setIsArriving] = useState(false);
  const latestFly = useRef(fly);
  latestFly.current = fly;
  useFocusEffect(
    useCallback(() => {
      if (!takeArrival()) return;
      setIsArriving(true);
      const timer = setTimeout(() => {
        latestFly.current(workoutSpot);
        setIsArriving(false);
        say('Workout done. I remember every number.');
      }, ARRIVAL_MS);
      return () => {
        clearTimeout(timer);
        setIsArriving(false);
      };
    }, [say]),
  );

  /** Coming back from adding food: it flies into the sun too. */
  const food = useOptionalFood();
  const foodSpot = useRef<View>(null);
  const focused = useIsFocused();
  const added = food?.justAdded;
  const latestFood = useRef(food);
  latestFood.current = food;
  useEffect(() => {
    if (!focused || !added?.length) return;
    const timer = setTimeout(() => {
      const meal = latestFood.current?.entries.find((entry) => entry.id === added[0])?.meal;
      latestFly.current(foodSpot);
      latestFood.current?.shown();
      if (meal)
        say(`Added to ${mealNames[meal].toLowerCase()}`, () =>
          added.forEach((id) => latestFood.current?.remove(id)),
        );
    }, ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [added, focused, say]);
  const eat = (meal?: 'lunch') =>
    router.navigate({ pathname: foodRoutes.add, params: { say: '1', ...(meal ? { meal } : {}) } });

  /* ---------- what a tap does ---------- */
  const reopen = async (item: PlanItem, priority: boolean) => {
    setArriveIn(0);
    report(await actions.reopen(item, priority), () => undefined);
  };
  const complete = async (item: PlanItem, from?: RefObject<View | null>) => {
    if (!offline) fly(from);
    const result = await actions.complete(item);
    report(result, (saved) => {
      daylightHaptics.success();
      say(
        `${item.title} is done. ${kindWord()}`,
        saved ? () => void reopen(saved, item.is_priority) : undefined,
      );
    });
  };
  const move = async (item: PlanItem, choice: LaterChoice) => {
    if (!choice.change) return leave(() => openItem('plan_item.update', item.id));
    close();
    const result = await actions.move(item, choice.change);
    report(result, (saved) => {
      const at = choice.change?.start;
      const time = at ? friendlyTime(at, item.timezone) : '';
      say(
        `${item.title} is moved to ${choice.key === 'tomorrow' ? ['tomorrow', time].filter(Boolean).join(', ') : time}`,
        saved ? () => void putBack(saved, item) : undefined,
      );
    });
  };
  /** Undo of a move: the date and times it had before. */
  const putBack = async (saved: PlanItem, before: PlanItem) => {
    const result = await actions.move(
      saved,
      {
        date: before.scheduled_for_date,
        start: before.scheduled_start_at,
        end: before.scheduled_end_at,
      },
      before.timezone,
    );
    report(result, () => undefined);
  };
  const tomorrow = (item: PlanItem) => {
    const choice = laterChoices(item, new Date()).find((one) => one.key === 'tomorrow');
    if (choice) void move(item, choice);
  };
  /** Asks first, then deletes. Undo still brings it back. */
  const remove = (item: PlanItem) =>
    leave(() =>
      ask({
        title: `Delete “${item.title}”?`,
        body: 'It will be removed from your plan.',
        action: 'Delete',
        run: async () => {
          report(await actions.remove(item), () =>
            say(
              `${item.title} is deleted`,
              () => void actions.restore(item).then((back) => report(back, () => undefined)),
            ),
          );
        },
      }),
    );
  const notNow = (id: string) => {
    if (id === 'food') {
      // Kept on the phone: someone who is not eating today is not asked again after a restart.
      parts.choices.change({ quietFoodOn: board?.local_date });
      return say(
        'Okay. No more food questions today',
        () => parts.choices.change({ quietFoodOn: undefined }),
        'clock',
      );
    }
    const once = id === 'missed' || id === 'rest';
    setAsleep((map) => ({ ...map, [id]: Date.now() + (once ? TOMORROW_MS : NOT_NOW_MS) }));
    say(
      once ? 'Okay. I won’t ask again today' : 'Okay. I ask again in an hour',
      () => setAsleep((map) => ({ ...map, [id]: 0 })),
      'clock',
    );
  };

  /* ---------- training ---------- */
  const startTraining = useStart();
  const undoDays = useRef<(changes: DayChange[]) => void>(undefined);
  const dayChoices = useDayChoices(({ text, changes }) =>
    say(text, () => undoDays.current?.(changes)),
  );
  undoDays.current = (changes) => void dayChoices.undo(changes);
  const restDay = usePlanActions();
  const trainingProblem = dayChoices.failure ?? restDay.failure;
  useEffect(() => {
    if (trainingProblem) warn(trainingProblem.message);
  }, [trainingProblem, warn]);
  const feel = async (feeling: RestFeeling | null) => {
    if (!parts.training.schedule) return;
    const { today: date } = parts.training.schedule;
    close();
    const rest = { local_date: date, feeling, note: parts.training.restNote(date) };
    if ((await restDay.run({ type: 'rest', rest })) && feeling)
      say(
        feeling === 'very_sore' ? 'Noted. Take it easy next time' : 'Noted. Thank you',
        () => void feel(null),
      );
  };
  const drink = (from?: RefObject<View | null>) => {
    const { water } = parts;
    const glass = GLASS_NUMBERS.find((one) => !water?.glasses?.has(one));
    if (!water || !glass || water.toggle(glass) !== 'pour') return;
    daylightHaptics.lightImpact();
    const count = water.count + 1;
    fly(from);
    say(compliment(count), () => latestWater.current?.toggle(glass));
  };
  const latestWater = useRef(parts.water);
  latestWater.current = parts.water;
  const waterProblem = parts.water?.problem;
  const waterSheetOpen = sheet?.kind === 'water';
  useEffect(() => {
    // Inside the sheet the glasses say it themselves.
    if (!waterProblem || waterSheetOpen || Date.now() - waterProblem.at > 2_000) return;
    warn(
      waterProblem.kind === 'offline'
        ? 'No signal, so the glass is not saved. Try again when you’re connected.'
        : waterProblem.kind === 'new_day'
          ? 'It’s a new day. Fresh glasses for you.'
          : 'The glass didn’t save. Please tap it again.',
    );
  }, [waterProblem]);

  /** Changes several tasks one after another, and tells the truth about how many worked. */
  const changeDay = async (moves: readonly Move[]) => {
    close();
    const changed: { saved: PlanItem; before: PlanItem }[] = [];
    let problem = '';
    for (const one of moves) {
      const result = await actions.move(one.item, one);
      if (result?.ok && result.item) changed.push({ saved: result.item, before: one.item });
      else if (result && !result.ok) problem = result.message;
    }
    const undo = changed.length
      ? () =>
          void (async () => {
            for (const one of changed) await putBack(one.saved, one.before);
          })()
      : undefined;
    if (changed.length === moves.length) say('Your day is changed', undo);
    else
      warn(
        changed.length
          ? `${changed.length} of ${moves.length} are moved. The others didn’t save.`
          : problem,
        undo,
      );
  };
  const askAll = (items: readonly PlanItem[]) =>
    leave(() =>
      ask({
        title: `Delete these ${items.length} tasks?`,
        body: 'They are deleted for good. There is no Undo for all of them at once.',
        action: 'Delete',
        run: () => letAllGo(items),
      }),
    );
  const letAllGo = async (items: readonly PlanItem[]) => {
    let gone = 0;
    let problem = '';
    for (const item of items) {
      const result = await actions.remove(item);
      if (result?.ok) gone += 1;
      else if (result) problem = result.message;
    }
    if (gone === items.length) say('All clear');
    else
      warn(
        gone
          ? `${gone} of ${items.length} are gone. The others didn’t work, please try again.`
          : problem,
      );
  };
  const refreshAll = async () => {
    setPulling(true);
    try {
      parts.training.refresh();
      if (!offline) void parts.refreshFood?.();
      await Promise.all([refresh(), offline ? undefined : parts.refreshWater()]);
    } finally {
      setPulling(false);
    }
  };

  /* ---------- the facts of this moment ---------- */
  const can = {
    create: Boolean(board?.actions.includes('plan_item.create')),
    update: Boolean(board?.actions.includes('plan_item.update')),
    complete: Boolean(board?.actions.includes('plan_item.complete')),
    view: Boolean(board?.actions.includes('plan_item.view')),
  };
  const { water, training } = parts;
  const aboutYou = useAboutYou(Boolean(training.canPlan && board?.earlier_count === 0));
  const waterDone = Boolean(water && water.count >= GLASS_COUNT);
  const trainedToday = training.finished && !isArriving ? 1 : 0;
  const done = (board?.completed_count ?? 0) + (waterDone ? 1 : 0) + trainedToday;
  const total = (board?.item_count ?? 0) + (water ? 1 : 0) + (training.finished ? 1 : 0);
  const days = board ? parts.days(board, isArriving) : [];
  const words = board
    ? coach({
        now,
        minutes: minutesInZone(now, board.timezone),
        items: board.items,
        water: water && { count: water.count, goal: GLASS_COUNT },
        food: parts.food,
        training: training.today,
        trainingAt: training.at,
        firstDay:
          board.earlier_count === 0 && !parts.waterUsed && !parts.foodUsed && days.every(isUnknown),
        canPlanTraining: training.canPlan,
        chosen: aboutYou?.chosen_parts,
        waiting: (id) =>
          (asleep[id] ?? 0) > now.getTime() ||
          (id === 'food' && parts.choices.quietFoodOn === board.local_date),
        done,
        total,
        can: { ...can, say: voice.available },
      })
    : undefined;
  const open = useMemo(() => (board ? openInOrder(board.items) : []), [board]);
  const finished = useMemo(() => (board ? doneInOrder(board.items) : []), [board]);

  const act = (action: CoachAction) => {
    const item = 'id' in action ? board?.items.find((one) => one.id === action.id) : undefined;
    switch (action.type) {
      case 'done':
        return item && void complete(item, stage);
      case 'notNow':
        return notNow(action.id);
      case 'tomorrow':
        return item && tomorrow(item);
      case 'drink':
        return drink(stage);
      case 'eat':
        return eat(action.meal);
      case 'say':
        return voice.open();
      case 'write':
        markOrigin(stage);
        return openItem('plan_item.create');
      case 'planTraining':
        return router.navigate(workoutRoutes.questions);
      case 'seeTraining':
        return router.navigate(workoutRoutes.home);
      case 'startTraining':
        return startTraining(training.schedule?.sessionOn(training.schedule.today));
      case 'goOnTraining':
        return router.navigate(workoutRoutes.training);
      case 'trainMissed':
        return dayChoices.busy ? undefined : void dayChoices.doToday(action.date);
      case 'trainOtherDay':
        return setOtherDay({ date: action.date, open: true });
      case 'seeWorkout':
        return router.navigate({ pathname: workoutRoutes.details, params: { id: action.id } });
      case 'feel':
        return setSheet({ kind: 'feel' });
      case 'seeTomorrow':
        return openTab({
          pathname: routes.app.plan,
          params: {
            selectedDate: (board && shiftDate(board.local_date, 1)) ?? '',
            jump: String(Date.now()),
          },
        });
    }
  };

  /* ---------- the list ---------- */
  const about = words?.about;
  const taskRow = (item: PlanItem) => ({
    key: item.id,
    node: (
      <TaskRow
        key={item.id}
        item={item}
        about={item.id === about}
        tag={item.id === about && words?.label === 'Now' ? 'NOW' : undefined}
        also={
          focusView.minutesOn(item.id) ? `${focusView.minutesOn(item.id)} min of focus` : undefined
        }
        canFinish={can.complete}
        onToggle={(one, from) =>
          one.completed_at ? void reopen(one, false) : void complete(one, from)
        }
        onOpen={(one) => setSheet({ kind: 'task', item: one })}
      />
    ),
  });
  const waterRow = water && {
    key: 'water',
    node: (
      <PartRow
        key="water"
        icon="drop"
        tone="quiet"
        title="Water"
        line={water.count ? `${water.count} of ${GLASS_COUNT} glasses` : 'Nothing logged yet'}
        about={about === 'water'}
        done={waterDone}
        progress={waterDone || !water.count ? undefined : water.count / GLASS_COUNT}
        onPress={() => setSheet({ kind: 'water' })}
        action={
          waterDone ? undefined : { icon: 'plus', spoken: 'Add a glass of water', onPress: drink }
        }
      />
    ),
  };
  const foodRow = parts.food && {
    key: 'food',
    node: (
      <PartRow
        key="food"
        icon="meal"
        tone="success"
        leadRef={foodSpot}
        title="Food"
        line={parts.food.line}
        about={about === 'food'}
        progress={
          parts.food.isKnown ? Math.min(1, parts.food.protein.value / parts.food.goal) : undefined
        }
        progressKind="food"
        onPress={() => router.navigate(foodRoutes.home)}
        action={{ icon: 'mic', spoken: 'Say what you ate', onPress: () => eat() }}
      />
    ),
  };
  const session = training.finished
    ? { name: training.finished.name, line: 'Done', areas: undefined }
    : training.planned;
  // A workout that is going on comes first, whatever the plan says.
  const goingRow = going && {
    key: 'going',
    node: (
      <PartRow
        key="going"
        icon="dumbbell"
        title={going.name}
        line={goingLine(going)}
        about={about === 'going'}
        onPress={() => router.navigate(workoutRoutes.training)}
        action={{
          label: 'Go on',
          spoken: `Go on with ${going.name}`,
          onPress: () => router.navigate(workoutRoutes.training),
        }}
      />
    ),
  };
  const trainingRow = session && {
    key: 'training',
    node: (
      <PartRow
        key="training"
        icon="dumbbell"
        leadRef={workoutSpot}
        areas={session.areas}
        title={session.name}
        line={session.line}
        done={Boolean(training.finished)}
        about={about === 'training'}
        onPress={() => router.navigate(workoutRoutes.home)}
        action={
          training.finished
            ? undefined
            : {
                label: 'See',
                spoken: `See ${session.name}`,
                onPress: () => router.navigate(workoutRoutes.home),
              }
        }
      />
    ),
  };
  const rows = [
    ...(goingRow ? [goingRow] : []),
    ...(focusOn ? [{ key: 'focus', node: <FocusNowRow key="focus" /> }] : []),
    ...open.filter((item) => item.id === about).map(taskRow),
    ...(about === 'food' && foodRow ? [foodRow] : []),
    ...(about === 'water' && waterRow ? [waterRow] : []),
    ...(about === 'training' && trainingRow ? [trainingRow] : []),
    ...open.filter((item) => item.id !== about).map(taskRow),
    ...(trainingRow && !training.finished && !going && about !== 'training' ? [trainingRow] : []),
    ...(foodRow && about !== 'food' ? [foodRow] : []),
    ...(waterRow && about !== 'water' && !waterDone ? [waterRow] : []),
    ...(waterRow && waterDone ? [waterRow] : []),
    ...(trainingRow && training.finished ? [trainingRow] : []),
    ...finished.map(taskRow),
  ];
  const shown = all || rows.length < LONG_LIST ? rows : rows.slice(0, SHORT_LIST);
  const beyond = board ? board.item_count - board.items.length : 0;
  const broken = [
    parts.waterFailed && {
      key: 'Water',
      icon: 'drop' as const,
      again: () => void parts.refreshWater(),
    },
    parts.foodFailed && {
      key: 'Food',
      icon: 'meal' as const,
      again: () => void parts.refreshFood?.(),
    },
    training.failed && { key: 'Training', icon: 'dumbbell' as const, again: training.refresh },
  ].filter((one) => one !== false);
  const list = rows.length + broken.length + (board?.earlier_count ?? 0) > 0;
  const showSun =
    parts.choices.ready && !parts.choices.hideSun && (total > 0 || days.some((d) => !isUnknown(d)));
  const switches: ShowChoice[] = [
    {
      key: 'sun',
      label: 'Your sun',
      shown: !parts.choices.hideSun,
      change: () => parts.choices.change({ hideSun: !parts.choices.hideSun }),
    },
    ...(parts.waterSwitch ? [{ key: 'water', label: 'Water', ...parts.waterSwitch }] : []),
    ...(parts.foodSwitch ? [{ key: 'food', label: 'Food', ...parts.foodSwitch }] : []),
    ...(training.switch ? [{ key: 'training', label: 'Training', ...training.switch }] : []),
  ];
  const openPart = (kind: SunKind) => {
    if (kind === 'water') return setSheet({ kind: 'water' });
    if (kind === 'training') return router.navigate(workoutRoutes.home);
    if (kind === 'food') return router.navigate(foodRoutes.home);
    return openTab({
      pathname: routes.app.plan,
      params: { selectedDate: board!.local_date, jump: String(Date.now()) },
    });
  };

  const failure = error ? mapPlanningFailure(error) : undefined;
  const chrome = floatingChromeLayout(insets.bottom);
  const loading = Boolean(timezone) && !failure && !offline && !(board && parts.settled);

  return (
    <TabScreen
      headerOrnament
      testID="today-board"
      entry="today"
      canAdd={can.create}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => void refreshAll()}
          tintColor={colors.accent}
        />
      }
      overlay={
        <View
          ref={light.root}
          collapsable={false}
          pointerEvents="box-none"
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        >
          {light.light}
          {note && !sheet ? (
            <Toast
              key={note.id}
              visible
              message={note.text}
              icon={note.icon}
              actionLabel={note.undo ? 'Undo' : undefined}
              onAction={() => {
                note.undo?.();
                setNote(undefined);
              }}
              onDismiss={() => setNote((one) => (one?.id === note.id ? undefined : one))}
              duration={NOTE_MS}
              bottom={chrome.actionsBottom + 66}
            />
          ) : null}
        </View>
      }
    >
      <ShellHeader title="Today" glass />
      {!timezone ? (
        <StateCard
          tone="notice"
          title="Timezone unavailable"
          body="POS needs your phone’s timezone to know what today is."
          actionLabel="Try again"
          onAction={() => void refresh()}
        />
      ) : null}
      {timezone && !board && offline ? (
        <StateCard
          tone="notice"
          icon="wifi"
          title="No signal"
          body="Your day hasn’t loaded yet. It comes as soon as you’re connected."
          actionLabel="Try again"
          onAction={() => void refresh()}
        />
      ) : null}
      {timezone && !board && !offline && failure ? (
        <StateCard
          title="Your day couldn’t load"
          body="Nothing is lost. Please try again."
          actionLabel="Try again"
          onAction={() => void refresh()}
          referenceText={failure.requestId ? `Support ID: ${failure.requestId}` : undefined}
        />
      ) : null}
      {loading ? <Loading /> : null}
      {board && !loading ? (
        <>
          {offline || failure || oldDay ? (
            <Banner
              variant={offline ? 'offline' : 'notice'}
              message={
                offline
                  ? 'No signal. You see your day as it was last loaded.'
                  : oldDay
                    ? 'A new day has started. Loading it now.'
                    : 'Couldn’t get the newest. You see your day as it was.'
              }
              detail={`Loaded ${friendlyTime(board.generated_at, board.timezone)}`}
              actionLabel={offline ? undefined : 'Try again'}
              onAction={offline ? undefined : () => void refresh()}
            />
          ) : null}
          <Rise index={0}>
            <CoachStage
              stageRef={stage}
              words={words!}
              onAction={act}
              onWhy={() => setSheet({ kind: 'why' })}
            />
          </Rise>
          {showSun ? (
            <Rise index={1}>
              <SunCard
                mode={mode}
                onMode={setMode}
                days={days}
                done={done}
                total={total}
                arriveIn={arriveIn}
                chartRef={chart}
                onPart={openPart}
                onDay={(index) => setSheet({ kind: 'day', index })}
              />
            </Rise>
          ) : null}
        </>
      ) : null}
      {(board && !loading) || (!board && failure && (rows.length > 0 || broken.length > 0)) ? (
        <Rise index={2}>
          <View style={{ gap: 9 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                paddingHorizontal: 4,
                marginTop: 4,
              }}
            >
              <DayText variant="heading" accessibilityRole="header">
                My day
              </DayText>
              {total > 0 && !showSun ? (
                <DayText variant="support" color="textSecondary">
                  {`${done} of ${total} done`}
                </DayText>
              ) : null}
            </View>
            {list ? (
              <MyDayCard>
                {shown.map((row) => row.node)}
                {broken.map((one) => (
                  <PartRow
                    key={one.key}
                    icon={one.icon}
                    tone="quiet"
                    title={one.key}
                    line="Could not load. Nothing is lost."
                    action={{
                      label: 'Try again',
                      spoken: `Try again to load ${one.key}`,
                      onPress: one.again,
                    }}
                  />
                ))}
                {rows.length > shown.length ? (
                  <MoreRow
                    label={`Show ${rows.length - shown.length} more`}
                    onPress={() => setAll(true)}
                  />
                ) : null}
                {beyond > 0 ? (
                  <MoreRow label={`${beyond} more in Plan`} onPress={() => openPart('tasks')} />
                ) : null}
                {board && board.earlier_count > 0 ? (
                  <MoreRow
                    label={`${board.earlier_count} from before`}
                    onPress={() => setSheet({ kind: 'earlier' })}
                  />
                ) : null}
              </MyDayCard>
            ) : (
              <GlassCard radius={24} style={{ padding: 18 }}>
                <DayText color="textSecondary">
                  Nothing here yet. It fills up as you plan your day.
                </DayText>
              </GlassCard>
            )}
          </View>
        </Rise>
      ) : null}
      <TodayProgramCard />
      {board && !loading ? (
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel="Choose what Today shows"
          onPress={() => setSheet({ kind: 'show' })}
          style={({ pressed }) => ({
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <DayText variant="label" color="textSecondary">
            Choose what Today shows
          </DayText>
        </DayPressable>
      ) : null}
      {training.schedule ? (
        <TrainingDaySheet
          open={Boolean(otherDay?.open)}
          date={otherDay?.date ?? training.schedule.today}
          schedule={training.schedule}
          onClose={() => setOtherDay((one) => one && { ...one, open: false })}
          onKeep={() =>
            notNow(otherDay && otherDay.date < training.schedule!.today ? 'missed' : 'training')
          }
          onChanged={dayChoices.changed}
        />
      ) : null}
      {dialog}
      <SheetHost sheet={sheet} onClose={close}>
        {(one) => {
          switch (one.kind) {
            case 'task': {
              const item = board?.items.find((each) => each.id === one.item.id) ?? one.item;
              return (
                <TaskSheet
                  item={item}
                  now={now}
                  can={can}
                  onDone={() => {
                    close();
                    void complete(item);
                  }}
                  onReopen={() => {
                    close();
                    void reopen(item, false);
                  }}
                  onLater={(choice) => void move(item, choice)}
                  onFocus={
                    focusView.off || focusOn
                      ? undefined
                      : () =>
                          leave(() =>
                            router.navigate({
                              pathname: focusRoutes.timer,
                              params: { item: item.id },
                            }),
                          )
                  }
                  onEdit={() => leave(() => openItem('plan_item.update', item.id))}
                  onRemove={() => remove(item)}
                  onClose={close}
                />
              );
            }
            case 'why':
              return (
                <WhySheet
                  why={words?.why ?? ''}
                  canChange={can.update && open.length > 0}
                  onDifferent={(kind) =>
                    board &&
                    setSheet({
                      kind: 'proposal',
                      proposal: proposalFor(kind, board.items, new Date(), board.local_date),
                    })
                  }
                  onClose={close}
                />
              );
            case 'proposal':
              return (
                <ProposalSheet
                  proposal={one.proposal}
                  onYes={() => void changeDay(one.proposal.moves)}
                  onClose={close}
                />
              );
            case 'earlier':
              return (
                <EarlierSheet
                  items={board?.earlier ?? []}
                  total={board?.earlier_count ?? 0}
                  today={board?.local_date ?? ''}
                  onToday={async (item) => {
                    close();
                    const to = { date: board!.local_date, start: null, end: null };
                    report(await actions.move(item, to, board!.timezone), (saved) =>
                      say(
                        `${item.title} is in your day`,
                        saved ? () => void putBack(saved, item) : undefined,
                      ),
                    );
                  }}
                  onLetGo={remove}
                  onLetAllGo={() => askAll(board?.earlier ?? [])}
                  onClose={close}
                />
              );
            case 'day': {
              const day = days[one.index];
              return day ? (
                <DaySheet
                  day={day}
                  title={one.index === days.length - 1 ? 'Today' : dayTitle(day.date)}
                  onClose={close}
                />
              ) : null;
            }
            case 'feel':
              return <FeelSheet onPick={(feeling) => void feel(feeling)} onClose={close} />;
            case 'water':
              return water?.water && water.glasses ? (
                <>
                  <WaterGlasses
                    key={water.water.local_date}
                    water={water.water}
                    glasses={water.glasses}
                    count={water.count}
                    toggle={water.toggle}
                    problem={water.problem}
                    onLeave={close}
                  />
                  <Action label="Close" onPress={close} />
                </>
              ) : null;
            case 'show':
              return <ShowSheet choices={switches} onClose={close} />;
          }
        }}
      </SheetHost>
    </TabScreen>
  );
}

const dayTitle = (date: string) =>
  `${weekday(date, 'long')}, ${new Intl.DateTimeFormat(undefined, {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))}`;

/** One sheet for everything, so two sheets can never be open at once. It keeps its words while it leaves. */
function SheetHost({
  sheet,
  onClose,
  children,
}: {
  sheet: Sheet | undefined;
  onClose: () => void;
  children: (sheet: Sheet) => React.ReactNode;
}) {
  const last = useRef(sheet);
  if (sheet) last.current = sheet;
  return (
    <BottomSheet
      visible={Boolean(sheet)}
      accessibilityLabel="Today"
      glass
      dismissOnBackdrop
      onRequestClose={onClose}
    >
      {last.current ? children(last.current) : null}
    </BottomSheet>
  );
}

function Loading() {
  return (
    <View style={{ gap: 14 }}>
      <SkeletonGroup accessibilityLabel="Loading your day">
        <Skeleton height={214} radius="coach" />
      </SkeletonGroup>
      <SkeletonGroup accessibilityLabel="Loading your sun">
        <Skeleton height={250} radius="summary" />
      </SkeletonGroup>
      <SkeletonGroup accessibilityLabel="Loading your list">
        <Skeleton height={200} radius="summary" />
      </SkeletonGroup>
    </View>
  );
}
