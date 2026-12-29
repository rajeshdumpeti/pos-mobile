import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, View, useWindowDimensions } from 'react-native';
import {
  Banner,
  BottomSheet,
  DayScreen,
  DayText,
  GlassCard,
  Icon,
  ProgressBar,
  RoundButton,
  daylightHaptics,
  useConfirm,
  useFlyingLight,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { useRinging } from '@/features/notification-permission/useRinging';
import { routes, useSafeNavigation } from '@/navigation';
import { useTraining } from '../TrainingContext';
import { useTellCoach } from '../tell/TellCoachContext';
import { Appear } from '../components/Appear';
import { BodyPicture } from '../components/BodyPicture';
import { RestBar } from '../components/RestBar';
import { SetTable, WIDEST_TABLE_TEXT } from '../components/SetTable';
import {
  TrainingSheet,
  sheetNames,
  type SheetActions,
  type SheetView,
} from '../components/TrainingSheet';
import { TrainingToast } from '../components/TrainingToast';
import { Touch } from '../components/Touch';
import { Action, BottomBar, PageHeader } from '../components/parts';
import { useAfterSheet } from '../components/useAfterSheet';
import { useCoachFacts } from '../data/useStart';
import {
  MOST_SETS,
  addSet,
  changeRest,
  changeSet,
  counts,
  endRest,
  goTo,
  longerRest,
  nextOpen,
  openSet,
  removeSet,
  setDone,
  skip,
  swap,
  type Training,
} from '../logic/training';
import { praiseSet } from '../logic/praise';
import { setLabel, setSpoken, setsLine } from '../logic/words';
import { workoutRoutes } from '../routes';

/** How long kind words stay before the coach's line comes back. */
const KIND_MS = 4_000;

/** At the gym: one exercise at a time, and one big button that is always the next step. */
export function TrainingScreen() {
  const { training, ready } = useTraining();
  // Finished or deleted here: this page is already on its way out.
  const seen = useRef(false);
  if (training) seen.current = true;
  if (training) return <Gym training={training} />;
  return ready && !seen.current ? <Redirect href={workoutRoutes.home} /> : null;
}

function Gym({ training }: { training: Training }) {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { change, changeWithUndo, discard, finish, setRestSeconds, phoneFull } = useTraining();
  const { context, mine } = useCoachFacts();
  const coach = useTellCoach();
  const offline = useAuthenticationConnectivity() === 'offline';
  const ringing = useRinging('Ring when the rest is over');
  // Large text leaves no room for last time in the table, so it stands here.
  const { fontScale } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<SheetView>({ kind: 'all' });
  const afterSheet = useAfterSheet();
  const { ask, dialog } = useConfirm();
  const { root, light, fly } = useFlyingLight();
  const bar = useRef<View>(null);
  const button = useRef<View>(null);
  /** Sets whose light is still in the air: the bar waits for them. */
  const [inTheAir, setInTheAir] = useState(0);
  const [kind, setKind] = useState<{ key: string; text: string }>();

  const { colors } = useTheme().daylight;
  const { unit } = training;
  const exercise = training.exercises[training.at];
  const current = exercise ? openSet(exercise) : -1;
  const { done, all, left } = counts(training);
  const next = current >= 0 ? -1 : nextOpen(training);
  /** The last set that is not done yet. The only set always stays. */
  const spare =
    exercise && exercise.sets.length > 1 ? exercise.sets.findLastIndex((one) => !one.done) : -1;

  const show = (kind: SheetView) => {
    setView(kind);
    setOpen(true);
  };
  const close = () => setOpen(false);
  /** Closes the sheet first, then goes to another page. */
  const leave = (go: () => void) => {
    close();
    afterSheet(go);
  };
  const pause = () => navigation.backOrReplace(routes.app.index);
  const end = () => {
    const go = () => {
      const id = finish();
      if (id) router.replace({ pathname: workoutRoutes.finished, params: { id } });
    };
    if (open) leave(go);
    else go();
  };
  /** A set is done: a light flies to the bar, and the coach says something short. */
  const cheer = (next: Training, from?: RefObject<View | null>) => {
    const text = praiseSet(next);
    const now = next.exercises[next.at];
    if (text && now) {
      setKind({ key: now.key, text });
      AccessibilityInfo.announceForAccessibility(text);
    }
    if (!from) return;
    setInTheAir((count) => count + 1);
    fly(from, bar, () => setInTheAir((count) => Math.max(0, count - 1)));
  };
  const tick = (index: number, isDone: boolean, from?: RefObject<View | null>) => {
    const set = exercise?.sets[index];
    if (!set) return;
    // The very first weight: only the person can know it.
    if (isDone && exercise.measure === 'load_reps' && set.loadGrams === null)
      return show({ kind: 'numbers', index });
    if (isDone) {
      daylightHaptics.lightImpact();
      cheer(setDone(training, index, true, Date.now()), from);
    } else setKind(undefined);
    change((now, at) => setDone(now, index, isDone, at));
  };

  const on: SheetActions = {
    show,
    close,
    numbers: (index, values) => {
      const fresh = !exercise?.sets[index]?.done;
      close();
      if (fresh) {
        daylightHaptics.lightImpact();
        cheer(setDone(changeSet(training, index, values), index, true, Date.now()));
      }
      change((now, at) => {
        const changed = changeSet(now, index, values);
        return fresh ? setDone(changed, index, true, at) : changed;
      });
    },
    removeSet: (index) => {
      close();
      changeWithUndo('Set removed', (now) => removeSet(now, index));
    },
    goTo: (index) => {
      close();
      change((now) => goTo(now, index));
    },
    addExercises: () =>
      leave(() =>
        router.navigate({ pathname: workoutRoutes.exercises, params: { to: 'training' } }),
      ),
    swap: (other) => {
      close();
      changeWithUndo(`${other.name} instead`, (now) => swap(now, other, context));
    },
    skip: () => {
      close();
      changeWithUndo(`${exercise?.name} skipped today`, skip);
    },
    rest: (seconds) => {
      setRestSeconds(seconds);
      change((now, at) => changeRest(now, seconds, at));
    },
    pause: () => leave(pause),
    finish: end,
    discard: () =>
      leave(() =>
        ask({
          title: `Delete ${training.name}?`,
          body: done
            ? `The ${done} ${done === 1 ? 'set' : 'sets'} you did today ${done === 1 ? 'is' : 'are'} not kept.`
            : 'You have not logged a set yet.',
          action: 'Delete',
          run: () => undefined,
          after: () => {
            discard();
            // Workout's own page shows Undo.
            if (router.canDismiss()) router.dismissTo(workoutRoutes.home);
            else router.replace(workoutRoutes.home);
          },
        }),
      ),
  };

  const set = exercise?.sets[current];
  const main = !exercise
    ? undefined
    : set
      ? {
          label: `Done: ${setLabel(exercise.measure, set, unit)}`,
          spoken: `Set ${current + 1} done, ${setSpoken(exercise.measure, set, unit)}`,
          onPress: () => tick(current, true, button),
        }
      : next >= 0
        ? {
            label: `Next: ${training.exercises[next]!.name}`,
            onPress: () => change((now) => goTo(now, next)),
          }
        : done > 0
          ? { label: 'Finish workout', onPress: end }
          : { label: 'Finish', onPress: () => show({ kind: 'finish' }) };
  const tell = coach.can ? (
    <Action icon="mic" label="Tell your coach" onPress={coach.open} />
  ) : null;
  const key = exercise?.key;
  useEffect(() => {
    if (!kind) return;
    const timer = setTimeout(() => setKind(undefined), KIND_MS);
    return () => clearTimeout(timer);
  }, [kind]);
  const spokenFor = useRef(key);
  useEffect(() => {
    if (spokenFor.current === key || !exercise) return;
    spokenFor.current = key;
    AccessibilityInfo.announceForAccessibility(exercise.name);
  }, [exercise, key]);

  const landed = done - Math.min(done, inTheAir);
  return (
    <View ref={root} collapsable={false} style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="workout-training" overlay={<TrainingToast bottom={12} />}>
          <PageHeader
            title={training.name}
            line={all ? `${done} of ${all} sets` : 'Your own workout'}
            onBack={pause}
            trailing={
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {exercise ? (
                  <RoundButton
                    icon="list"
                    accessibilityLabel="All exercises"
                    onPress={() => show({ kind: 'all' })}
                  />
                ) : null}
                <RoundButton
                  icon="more"
                  accessibilityLabel="More"
                  onPress={() => show({ kind: 'menu' })}
                />
              </View>
            }
          />
          {phoneFull ? (
            <Banner
              variant="error"
              message="Your phone has no space left. Keep POS open, or your last sets may get lost."
            />
          ) : offline ? (
            <Banner variant="offline" message="No signal. Everything is saved on this phone." />
          ) : null}
          {exercise ? (
            <>
              <View ref={bar} collapsable={false}>
                <ProgressBar
                  value={all ? landed / all : 0}
                  accessibilityLabel="Workout"
                  valueText={`${done} of ${all} sets`}
                  height={8}
                />
              </View>
              <Appear key={exercise.key} style={{ gap: 14 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                    paddingHorizontal: 4,
                  }}
                >
                  <BodyPicture areas={[exercise.area]} size={64} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <DayText variant="title" accessibilityRole="header" style={{ fontSize: 25 }}>
                      {exercise.name}
                    </DayText>
                    <DayText color="textSecondary">
                      {`Exercise ${training.at + 1} of ${training.exercises.length}${
                        exercise.replaces ? `, instead of ${exercise.replaces.name}` : ''
                      }`}
                    </DayText>
                  </View>
                </View>
                <CoachLine
                  text={
                    exercise.skipped
                      ? 'Skipped for today. Mark a set as done to bring it back.'
                      : kind && kind.key === exercise.key
                        ? kind.text
                        : exercise.why
                  }
                  line={
                    exercise.last.length && fontScale > WIDEST_TABLE_TEXT
                      ? `Last: ${setsLine(
                          exercise.last.map((item) => ({
                            amount: item.amount,
                            load_grams: item.loadGrams,
                            distance_meters: item.distanceMeters,
                          })),
                          exercise.measure,
                          unit,
                        )}`
                      : undefined
                  }
                />
                <SetTable
                  exercise={exercise}
                  unit={unit}
                  current={current}
                  onNumbers={(index) => show({ kind: 'numbers', index })}
                  onDone={tick}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Action
                      icon="minus"
                      label="Remove set"
                      spoken="Remove a set"
                      // Only one that is not done yet. A finished set is removed by tapping it.
                      disabled={spare < 0}
                      onPress={() => changeWithUndo('Set removed', (now) => removeSet(now, spare))}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Action
                      icon="plus"
                      label="Add set"
                      spoken="Add a set"
                      disabled={exercise.sets.length >= MOST_SETS}
                      onPress={() => changeWithUndo('Set added', addSet)}
                    />
                  </View>
                </View>
                <Action label="Swap this exercise" onPress={() => show({ kind: 'swap' })} />
              </Appear>
            </>
          ) : (
            <Appear style={{ gap: 14 }}>
              <GlassCard radius={24} style={{ padding: 18 }}>
                <DayText color="textSecondary">
                  What do you want to train? Pick one or more exercises, or write your own.
                </DayText>
              </GlassCard>
              <Action
                kind="primary"
                icon="plus"
                label="Choose exercises"
                onPress={() =>
                  router.navigate({
                    pathname: workoutRoutes.exercises,
                    params: { to: 'training' },
                  })
                }
              />
              {tell}
            </Appear>
          )}
        </DayScreen>
      </View>
      {main ? (
        <BottomBar>
          {training.restUntil !== null && left > 0 ? (
            <RestBar
              until={training.restUntil}
              seconds={training.restSeconds}
              onMore={() => change((now, at) => longerRest(now, at))}
              onEnd={() => change(endRest)}
            />
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {coach.can ? (
              <Touch
                accessibilityRole="button"
                accessibilityLabel="Tell your coach"
                onPress={coach.open}
                radius={27}
                glow="light"
                style={{
                  width: 54,
                  height: 54,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.textPrimary,
                }}
              >
                <Icon name="mic" size={22} color="background" />
              </Touch>
            ) : null}
            <View ref={button} collapsable={false} style={{ flex: 1 }}>
              <Action
                kind="primary"
                label={main.label}
                spoken={main.spoken}
                onPress={main.onPress}
              />
            </View>
          </View>
        </BottomBar>
      ) : null}
      {dialog}
      <BottomSheet
        visible={open}
        glass
        dismissOnBackdrop
        accessibilityLabel={sheetNames[view.kind]}
        onRequestClose={close}
      >
        <TrainingSheet
          view={view}
          training={training}
          mine={mine}
          ringing={ringing && { ...ringing, onPress: () => leave(ringing.onPress) }}
          on={on}
        />
      </BottomSheet>
      {light}
    </View>
  );
}

/** Why these numbers, in the coach's words, and what happened last time. */
function CoachLine({ text, line }: { text: string; line?: string }) {
  return (
    <GlassCard radius={20} style={{ padding: 14, flexDirection: 'row', gap: 11 }}>
      <Icon name="sun" size={20} color="accentStrong" />
      <View style={{ flex: 1, gap: 2 }}>
        <DayText variant="label">{text}</DayText>
        {line ? (
          <DayText variant="support" color="textSecondary">
            {line}
          </DayText>
        ) : null}
      </View>
    </GlassCard>
  );
}
