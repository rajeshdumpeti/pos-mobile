import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  View,
  findNodeHandle,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DayText,
  Icon,
  RoundButton,
  Skeleton,
  SkeletonGroup,
  daylightHaptics,
  getDaylightTokens,
  useConfirm,
  useReducedMotion,
  withFade,
} from '@/design-system/daylight';
import { ThemeProvider, useTheme } from '@/design-system/theme';
import { STAGE_GLOW } from '@/features/today/board/art';
import { validCalendarDate } from '@/features/plan/calendar';
import { Touch } from '@/features/workout/components/Touch';
import { isoWeekday } from '@/features/workout/logic/dates';
import { routes, useSafeNavigation } from '@/navigation';
import { isIn, sunDays, weekSpoken } from '../components/Board';
import {
  CalmPath,
  ComingWeek,
  DayArc,
  MovePath,
  OnStage,
  WeekSun,
} from '../components/charts/Charts';
import { Reasons, TwoGlasses } from '../components/Details';
import { Choice, Choices } from '../components/parts';
import { Proof, SheetHost, When, Words } from '../components/Sheets';
import { useNote } from '../data/useNote';
import { useReviewActions } from '../data/useReviewActions';
import { useReviewWeek } from '../data/useReviewWeek';
import { goodSlot, ideas, observe, wins, type Idea, type Slot } from '../logic/coach';
import { countFinished } from '../logic/facts';
import { countOf, dayAndTime } from '../logic/words';
import { REASON_LIMIT } from './ReviewScreen';

const PICTURES = 4;
const LAST = PICTURES - 1;
type Sheet =
  { kind: 'proof' } | { kind: 'reason' } | { kind: 'when' } | { kind: 'own'; title: string };
type RealIdea = Exclude<Idea, { type: 'own' }>;
type Planned = { idea: RealIdea; slot?: Slot; title: string };

/** The week as four pictures: what moved forward, what I noticed, what got in the way, one change. */
export function PicturesScreen() {
  const params = useLocalSearchParams<{ week?: string }>();
  const start = typeof params.week === 'string' ? params.week : undefined;
  if (!start || !validCalendarDate(start) || isoWeekday(start) !== 1)
    return <Redirect href={routes.app.review} />;
  return (
    // Always the dark coach stage, in light mode too. The whole page reads the dark tokens.
    <ThemeProvider preference="dark">
      <StatusBar style="light" />
      <Pictures key={start} start={start} />
    </ThemeProvider>
  );
}

function Pictures({ start }: { start: string }) {
  const navigation = useSafeNavigation();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const { week, facts, unit, zone, offline, off, loading } = useReviewWeek(start);
  const actions = useReviewActions(start, zone, offline);
  const { say, warn, report, toast, clear } = useNote();
  const { ask, dialog } = useConfirm();
  const pager = useRef<ScrollView>(null);
  const headings = useRef<(View | null)[]>([]);
  const [step, setStep] = useState(0);
  /** A picture draws itself the first time it is seen. */
  const [seen, setSeen] = useState(0);
  const [foot, setFoot] = useState(150);
  const [sheet, setSheet] = useState<Sheet>();
  const [turn, setTurn] = useState(0);
  const [own, setOwn] = useState<string>();
  const [slot, setSlot] = useState<Slot>();
  const [planned, setPlanned] = useState<Planned>();
  const leave = () => navigation.backOrReplace(routes.app.index);

  if (off || (!loading && !facts)) return <Redirect href={routes.app.review} />;
  if (!facts || !week || !zone)
    return (
      <Stage>
        <View style={{ flex: 1, paddingTop: insets.top + 90, paddingHorizontal: 30, gap: 24 }}>
          <SkeletonGroup accessibilityLabel="Loading your week" style={{ gap: 24 }}>
            <Skeleton height={300} radius="coach" />
            <Skeleton height={40} radius="card" />
          </SkeletonGroup>
        </View>
      </Stage>
    );

  const { review, left_out: leftOut, coming_days: coming } = week;
  const { said, leftOut: silent } = observe(facts, {
    leftOut,
    lastWeek: week.before.review?.observation,
  });
  const stood = wins(facts, unit, week.before.review?.change?.plan_item_id);
  const stuck = facts.putOff.find(({ item }) => !item.completed_at);
  const all = ideas(facts, { coming, reason: review?.reason?.code, leftOut });
  const mine: Idea | undefined = own
    ? { type: 'new', title: own, ...goodSlot(coming, undefined, zone) }
    : undefined;
  const idea = mine ?? all[turn % all.length]!;
  const at = idea.type === 'move' || idea.type === 'new' ? (slot ?? idea.slot) : undefined;

  /* ---------- moving between the pictures ---------- */
  const show = (next: number) => {
    if (next < 0 || next > LAST) return;
    clear();
    pager.current?.scrollTo({ x: next * width, animated: !reduced });
    if (reduced) arrive(next);
    // A screen reader goes on with the new picture.
    setTimeout(() => {
      const node = headings.current[next] && findNodeHandle(headings.current[next]);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 450);
  };
  const arrive = (next: number) => {
    setStep(next);
    setSeen((before) => Math.max(before, next));
  };
  const scrolled = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.max(0, Math.min(LAST, Math.round(nativeEvent.contentOffset.x / width)));
    if (next !== step) arrive(next);
  };

  /* ---------- the change ---------- */
  const fresh = () => {
    setSlot(undefined);
    setOwn(undefined);
  };
  const accept = (chosen: RealIdea) => {
    if (chosen.type !== 'let_go') return void put(chosen);
    // Letting go deletes the task.
    ask({
      title: `Delete “${chosen.title}”?`,
      body: 'It will be removed from your plan.',
      action: 'Delete',
      run: () => put(chosen),
    });
  };
  const put = async (chosen: RealIdea) => {
    const { outcome, undo, noted } = await actions.accept(
      chosen,
      at ? { slot: at, title: chosen.title } : undefined,
      said?.code,
    );
    const done = () => {
      setPlanned({ idea: chosen, slot: at, title: chosen.title });
      daylightHaptics.success();
    };
    const takeBack =
      undo &&
      (() =>
        void undo().then((taken) =>
          report(taken, () => {
            setPlanned(undefined);
            say('Taken back');
          }),
        ));
    if (outcome?.ok) {
      done();
      say(chosen.type === 'let_go' ? 'Let go' : 'Added to your plan', takeBack);
    } else if (outcome && noted) {
      // The plan did change, so the picture says so. Only the note about it is missing.
      done();
      const again = () =>
        void noted().then((next) => {
          if (next && !next.ok) warn(outcome.message, again);
          else if (next) say('Saved now', takeBack);
        });
      warn(outcome.message, again);
    } else report(outcome);
  };
  const noChange = async () => {
    const outcome = await actions.noChange(said?.code);
    report(outcome, leave);
  };
  const star = (key: string, title: string) =>
    void actions
      .answer({ proud: review?.proud?.key === key ? null : { key, title } })
      .then((outcome) => report(outcome));
  const setOut = (code: string, isLeftOut: boolean) =>
    void actions
      .leaveOut(code, isLeftOut)
      .then((outcome) =>
        report(outcome, () =>
          say(
            isLeftOut ? 'Left out. I won’t say it again' : 'It is back',
            isLeftOut ? () => setOut(code, false) : undefined,
          ),
        ),
      );

  /* ---------- the four pictures ---------- */
  const figure = Math.min(width - 48, 330);
  const tall = Math.min(height * (height < 700 ? 0.33 : 0.38), 320);
  const pictures: { picture: ReactNode; title: string; line: string; more?: ReactNode }[] = [
    {
      picture: (
        <View accessible accessibilityRole="image" accessibilityLabel={weekSpoken(facts)}>
          <WeekSun
            days={sunDays(facts)}
            dates={facts.dates}
            total={countFinished(facts)}
            size={Math.min(tall, width - 48)}
          />
        </View>
      ),
      title: 'What moved forward',
      line: stood.length ? 'Proud of one?' : 'Every small thing counts.',
      more: stood.length ? (
        <Choices center>
          {stood.map((win) => (
            <Choice
              key={win.key}
              onDark
              icon={win.icon === 'chevUp' ? 'chevUp' : 'star'}
              label={win.short.length > 34 ? `${win.short.slice(0, 33)}…` : win.short}
              spoken={`I am proud of: ${win.title}. ${win.line}`}
              selected={review?.proud?.key === win.key}
              onPress={() => star(win.key, win.title)}
            />
          ))}
        </Choices>
      ) : null,
    },
    said
      ? {
          picture:
            said.code === 'water_training' ? (
              <TwoGlasses
                training={said.training}
                other={said.other}
                goal={facts.water?.goal ?? 8}
                size={Math.min(74, tall / 3.6)}
                play={seen >= 1}
              />
            ) : (
              <DayArc
                labels
                minutes={facts.finished.map((one) => one.minute)}
                isBest={(minute) => isIn(minute, said.code)}
                width={figure}
                play={seen >= 1}
              />
            ),
          title: said.headline,
          line: said.line,
          more: (
            <Choices center>
              <Choice
                onDark
                icon="eye"
                label="How I know"
                onPress={() => setSheet({ kind: 'proof' })}
              />
              <Choice
                onDark
                label="Not right"
                spoken="That is not right"
                onPress={() => setOut(said.code, true)}
              />
            </Choices>
          ),
        }
      : {
          picture: <DayArc labels minutes={[]} isBest={() => false} width={figure} />,
          title: silent ? 'Okay, left out' : 'Nothing new to say',
          line: silent ? 'I won’t say it again.' : 'I don’t guess.',
          more: silent ? (
            <Choices center>
              <Choice onDark label="Bring it back" onPress={() => setOut(silent, false)} />
            </Choices>
          ) : null,
        },
    stuck
      ? {
          picture: (
            <MovePath
              labels
              path={stuck.path}
              start={facts.start}
              width={figure}
              play={seen >= 2}
            />
          ),
          title: stuck.item.title,
          line: `Moved ${countOf(stuck.moves, 'time')}. Why?`,
          more: (
            <Reasons
              onDark
              answers={review}
              actions={{
                setReason: (code) => {
                  fresh();
                  setTurn(0);
                  void actions
                    .answer({
                      reason: {
                        code,
                        text: review?.reason?.text ?? null,
                        plan_item_id: stuck.item.id,
                      },
                    })
                    .then((outcome) => report(outcome));
                },
                ownWords: () => setSheet({ kind: 'reason' }),
              }}
            />
          ),
        }
      : {
          picture: <CalmPath width={figure} play={seen >= 2} />,
          title: planned?.idea.type === 'let_go' ? 'You let it go' : 'Nothing got stuck',
          line:
            planned?.idea.type === 'let_go'
              ? 'One thing less to carry.'
              : 'Nothing was moved more than once.',
        },
    change(),
  ];
  function change() {
    const dates = coming.map((day) => day.local_date);
    if (planned) {
      const gone = planned.idea.type === 'let_go';
      return {
        picture: gone ? (
          <CalmPath width={figure} />
        ) : (
          <ComingWeek planned dates={dates} chosen={planned.slot!.date} height={tall * 0.62} />
        ),
        title: gone ? 'You let it go' : 'In your plan',
        line: gone
          ? 'One thing less to carry.'
          : `${planned.title}\n${dayAndTime(planned.slot!, zone!)}`,
      };
    }
    if (idea.type === 'own')
      return {
        picture: <ComingWeek dates={dates} chosen="" planned={false} height={tall * 0.62} />,
        title: 'One thing for next week?',
        line: 'Something small that matters to you.',
      };
    if (idea.type === 'let_go')
      return {
        picture: stuck ? (
          <MovePath
            labels
            gone
            path={stuck.path}
            start={facts!.start}
            width={figure}
            play={seen >= 3}
          />
        ) : (
          <CalmPath width={figure} />
        ),
        title: `Let “${idea.title}” go`,
        line: idea.why,
      };
    return {
      picture: <ComingWeek dates={dates} chosen={at!.date} planned={false} height={tall * 0.62} />,
      title: idea.title,
      line: slot ? '' : idea.why,
      more: (
        <Choices center>
          <Choice
            onDark
            icon="clock"
            label={at!.start ? dayAndTime(at!, zone!) : `${dayAndTime(at!, zone!)}, any time`}
            spoken={`${dayAndTime(at!, zone!)}. Change it`}
            onPress={() => setSheet({ kind: 'when' })}
          />
          {idea.type === 'new' ? (
            <Choice
              onDark
              icon="edit"
              label="Words"
              spoken="Change the words"
              onPress={() => setSheet({ kind: 'own', title: idea.title })}
            />
          ) : null}
        </Choices>
      ),
    };
  }

  const answered = Boolean(review?.reason?.code || review?.reason?.text);
  return (
    <Stage>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        testID="review-pictures"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={scrolled}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
      >
        {pictures.map(({ picture, title, line, more }, index) => (
          <View
            key={index}
            testID={`picture-${index + 1}`}
            accessibilityElementsHidden={index !== step}
            importantForAccessibility={index === step ? 'auto' : 'no-hide-descendants'}
            style={{ width }}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                alignItems: 'center',
                paddingTop: insets.top + 66,
                paddingHorizontal: 22,
                paddingBottom: foot + 14,
                gap: 6,
              }}
            >
              <View
                style={{
                  flexGrow: 1,
                  minHeight: tall,
                  alignSelf: 'stretch',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingBottom: 10,
                }}
              >
                {picture}
              </View>
              <View
                ref={(node) => {
                  headings.current[index] = node;
                }}
                accessible
                accessibilityRole="header"
                accessibilityLabel={[title, line].filter(Boolean).join('. ')}
                style={{ alignItems: 'center', gap: 6 }}
              >
                <DayText
                  variant="title"
                  style={{
                    textAlign: 'center',
                    fontSize: title.length > 60 ? 22 : 27,
                    lineHeight: title.length > 60 ? 28 : 33,
                  }}
                >
                  {title}
                </DayText>
                {line ? (
                  <DayText
                    variant="bodyLarge"
                    color="coachTextSecondary"
                    style={{ textAlign: 'center' }}
                  >
                    {line}
                  </DayText>
                ) : null}
              </View>
              {more ? <View style={{ marginTop: 10 }}>{more}</View> : null}
            </ScrollView>
          </View>
        ))}
      </ScrollView>

      <View
        style={{
          position: 'absolute',
          top: insets.top + 6,
          left: 16,
          right: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 48,
        }}
      >
        {step > 0 ? (
          <RoundButton
            tone="soft"
            icon="back"
            accessibilityLabel="Picture before"
            onPress={() => show(step - 1)}
          />
        ) : null}
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Picture ${step + 1} of ${PICTURES}`}
          style={{ flex: 1, flexDirection: 'row', gap: 6 }}
        >
          {pictures.map((_, index) => (
            <Bar key={index} on={index <= step} />
          ))}
        </View>
        <RoundButton tone="soft" icon="close" accessibilityLabel="Close" onPress={leave} />
      </View>

      <View
        onLayout={({ nativeEvent }) => setFoot(nativeEvent.layout.height)}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          gap: 9,
          paddingTop: 14,
          paddingHorizontal: 20,
          paddingBottom: Math.max(insets.bottom, 16) + 4,
          backgroundColor: STAGE_BOTTOM,
        }}
      >
        {step < LAST ? (
          <Big
            label={step === 2 && stuck && !answered ? 'Skip' : 'Next'}
            onPress={() => show(step + 1)}
          />
        ) : planned ? (
          <Big label="Done" onPress={leave} />
        ) : (
          <>
            {idea.type === 'own' ? (
              <Big label="Write it" onPress={() => setSheet({ kind: 'own', title: '' })} />
            ) : (
              <Big
                label={idea.type === 'let_go' ? 'Yes, let it go' : 'Yes, plan it'}
                busy={actions.busy}
                onPress={() => void accept(idea)}
              />
            )}
            <View style={{ flexDirection: 'row', gap: 9 }}>
              {all.length > 1 || own ? (
                <Quiet
                  label="Other idea"
                  disabled={actions.busy}
                  onPress={() => {
                    if (!own) setTurn(turn + 1);
                    fresh();
                  }}
                />
              ) : null}
              <Quiet label="No change" disabled={actions.busy} onPress={() => void noChange()} />
            </View>
          </>
        )}
      </View>
      {sheet ? null : toast(foot + 8)}
      {dialog}

      <SheetHost sheet={sheet} onClose={() => setSheet(undefined)}>
        {(one) => {
          const close = () => setSheet(undefined);
          if (one.kind === 'proof')
            return said ? <Proof said={said} facts={facts} onClose={close} /> : null;
          if (one.kind === 'when')
            return at ? (
              <When
                slot={at}
                dates={coming.map((day) => day.local_date)}
                zone={zone}
                onSave={(next) => {
                  setSlot(next);
                  close();
                }}
              />
            ) : null;
          if (one.kind === 'own')
            return (
              <Words
                key="own"
                label="One small thing"
                hint="It goes into your plan when you say yes."
                value={one.title}
                limit={200}
                required
                busy={actions.busy}
                onSave={(title) => {
                  setOwn(title ?? undefined);
                  close();
                }}
              />
            );
          return (
            <Words
              key="reason"
              label="What got in the way?"
              value={review?.reason?.text ?? null}
              limit={REASON_LIMIT}
              busy={actions.busy}
              onSave={(text) => {
                close();
                void actions
                  .answer({
                    reason: {
                      text,
                      code: review?.reason?.code ?? null,
                      plan_item_id: stuck?.item.id ?? null,
                    },
                  })
                  .then((outcome) => report(outcome));
              }}
            />
          );
        }}
      </SheetHost>
    </Stage>
  );
}

/** One stage for light and dark mode, as on the coach card. It ends in one colour under the buttons. */
const [STAGE_TOP, STAGE_BOTTOM] = getDaylightTokens('light').layered.coachGradient;
function Stage({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: STAGE_BOTTOM }}>
      <StageLight />
      <OnStage.Provider value>{children}</OnStage.Provider>
    </View>
  );
}

function StageLight() {
  const { colors } = useTheme().daylight;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="reviewStage" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={STAGE_TOP} />
            <Stop offset={0.8} stopColor={STAGE_BOTTOM} />
          </LinearGradient>
          <RadialGradient id="reviewGlow" cx="100%" cy="0%" rx="90%" ry="50%" fx="100%" fy="0%">
            <Stop offset={0} stopColor={colors.accent} stopOpacity={STAGE_GLOW} />
            <Stop offset={1} stopColor={colors.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#reviewStage)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#reviewGlow)" />
      </Svg>
    </View>
  );
}

function Bar({ on }: { on: boolean }) {
  const { colors } = useTheme().daylight;
  const reduced = useReducedMotion();
  const shown = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    shown.value = withFade(on ? 1 : 0, 'gentle', reduced);
  }, [on, reduced, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <View
      style={{
        flex: 1,
        height: 5,
        borderRadius: 3,
        overflow: 'hidden',
        backgroundColor: 'rgba(255,255,255,0.26)',
      }}
    >
      <Animated.View style={[{ flex: 1, backgroundColor: colors.accent }, style]} />
    </View>
  );
}

function Big({
  label,
  busy = false,
  onPress,
}: {
  label: string;
  busy?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme().daylight;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={onPress}
      radius={27}
      style={{
        minHeight: 54,
        paddingHorizontal: 20,
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.accent,
        opacity: busy ? 0.75 : 1,
      }}
    >
      <DayText variant="button" color="onAccent">
        {busy ? 'One moment' : label}
      </DayText>
      {label === 'Next' ? <Icon name="chev" size={17} strokeWidth={2.4} color="onAccent" /> : null}
    </Touch>
  );
}
function Quiet({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      radius={26}
      glow="light"
      outerStyle={{ flex: 1 }}
      style={{
        minHeight: 52,
        paddingHorizontal: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.13)',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <DayText variant="button" style={{ textAlign: 'center' }}>
        {label}
      </DayText>
    </Touch>
  );
}
