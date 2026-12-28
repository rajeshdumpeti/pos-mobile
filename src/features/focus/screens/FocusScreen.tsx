import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BottomSheet, DayText, daylightHaptics } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import type { Result } from '@/features/today/board/data/useBoardActions';
import { Appear } from '@/features/workout/components/Appear';
import { Action } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { useRinging } from '@/features/notification-permission/useRinging';
import { useClock } from '@/lib/time/useClock';
import { routes, useSafeNavigation } from '@/navigation';
import { sky as art } from '../art';
import { WaterButton } from '../components/BreakButtons';
import {
  Buttons,
  Choice,
  SideRow,
  SkyButton,
  SkyField,
  Title,
  Words,
} from '../components/controls';
import { Dial, inRange } from '../components/Dial';
import { FocusSky } from '../components/sky/FocusSky';
import { skyFor } from '../components/sky/geometry';
import { BREATH_MS } from '../components/sky/Sun';
import { useFocusTasks } from '../data/useFocusTasks';
import { useFocusView } from '../data/useFocusView';
import { useFocus } from '../FocusProvider';
import { focusPicture, morningPicture, pickPicture } from '../logic/picture';
import {
  LONGEST_MINUTES,
  MINUTE_CHOICES,
  breakEndsAt,
  breakLeftMs,
  clock,
  endsAt,
  leftMs,
  minutesLabel,
  totalMinutes,
} from '../logic/timer';
import { breakTips, keptLine, minutesSoFar } from '../logic/words';

type Did = 'done' | 'added' | 'nothing';
type Bye = { minutes: number; name: string; did: Did };

/** "Well done" stays this long. The break has already begun. */
const WELL_DONE_MS = 4_000;
const TIP_MS = 7_000;
const USUAL_MINUTES = 25;
const TRY_AGAIN = 'That didn’t work. Please try again.';

/**
 * Focus: one quiet timer. The sun is the clock, every finished minute becomes a star, and nothing
 * starts without a tap except the break. The timer itself lives in FocusProvider, so leaving this
 * screen never stops it.
 */
export function FocusScreen() {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ item?: string }>();
  const timer = useFocus();
  const { focus, ready } = timer;
  const today = useFocusView();
  const tasks = useFocusTasks();
  const ringing = useRinging('Ring when it ends');

  const [what, setWhat] = useState('');
  const [minutes, setMinutes] = useState(USUAL_MINUTES);
  const [asking, setAsking] = useState<{ wasPaused: boolean }>();
  const [bye, setBye] = useState<Bye>();
  const [light, setLight] = useState({ moment: 0, big: false });
  const typing = useTyping();

  const { round } = focus ?? {};
  const running = focus?.phase === 'run' && round?.pausedAt === null;
  const counting = running ? endsAt(round!) : focus?.phase === 'break' ? breakEndsAt(focus) : 0;
  const now = useClock(Boolean(counting), counting);
  const step = bye
    ? 'bye'
    : !focus
      ? 'set'
      : focus.phase === 'break' && now - focus.breakFrom < WELL_DONE_MS
        ? 'up'
        : focus.phase;
  const paused = step === 'run' && !running;
  const picking = step === 'set' || step === 'again';
  const total = focus ? totalMinutes(focus, now) : 0;
  const last = focus?.done.at(-1);

  /* ---------- what it is about ---------- */
  const task = tasks.find(focus?.itemId ?? null);
  // POS keeps no words on the phone. After it was closed they come back from the server.
  const known =
    today.view?.rounds.find((one) => one.title && focus?.done.some((mine) => mine.id === one.id))
      ?.title ??
    task?.title ??
    '';
  const name = focus?.what || known;
  const { remember } = timer;
  useEffect(() => {
    if (known) remember(known);
  }, [known, remember]);
  const wanted = tasks.find(params.item ?? null);
  const taken = useRef(false);
  useEffect(() => {
    if (!wanted || taken.current) return;
    taken.current = true;
    setWhat(wanted.title);
  }, [wanted]);
  const words = what.trim().replace(/\s+/g, ' ');
  const subject = {
    what: words,
    itemId:
      (wanted?.title === words ? wanted : tasks.open.find((item) => item.title === words))?.id ??
      null,
  };
  const chips = [
    ...new Set([...tasks.chips.map((item) => item.title), ...(today.view?.recent_titles ?? [])]),
  ];

  /* ---------- moments ---------- */
  // Finished and saved, but nobody said good-bye. That is over now.
  const opened = useRef(false);
  const { close } = timer;
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    if (focus?.phase === 'end' && focus.done.every((one) => one.saved)) close();
  }, [close, focus, ready]);
  const before = useRef({ step, rounds: focus?.done.length ?? 0 });
  useEffect(() => {
    const was = before.current;
    before.current = { step, rounds: focus?.done.length ?? 0 };
    if (step === was.step) return;
    if (step === 'again' && last) setMinutes(inRange(last.minutes >= 25 ? 15 : last.minutes));
    if (was.step === 'run' && (step === 'up' || step === 'break') && last) {
      daylightHaptics.success();
      setLight(({ moment }) => ({ moment: moment + 1, big: true }));
      AccessibilityInfo.announceForAccessibility(
        `Well done. ${minutesLabel(last.minutes)}. Your break starts now.`,
      );
    }
    if (step === 'again' && (was.step === 'break' || was.step === 'up')) {
      daylightHaptics.success();
      AccessibilityInfo.announceForAccessibility('Your break is over. Ready for another round?');
    }
  }, [focus?.done.length, last, step]);

  const start = () => {
    Keyboard.dismiss();
    daylightHaptics.lightImpact();
    timer.start(step === 'again' ? { what: name, itemId: focus!.itemId } : subject, minutes);
    AccessibilityInfo.announceForAccessibility(`${minutesLabel(minutes)} started`);
  };
  const ask = () => {
    setAsking({ wasPaused: paused });
    timer.pause();
  };
  const goOn = () => {
    if (asking && !asking.wasPaused) timer.resume();
    setAsking(undefined);
  };
  const stop = (keep: boolean) => {
    if (!keep && !what) setWhat(name);
    setAsking(undefined);
    timer.stop(keep);
  };
  const back = () => navigation.backOrReplace(routes.app.index);
  const toToday = () =>
    router.canDismiss() ? router.dismissTo(routes.app.index) : router.replace(routes.app.index);
  const farewell = (did: Did, called = name) => {
    setBye({ minutes: total, name: called, did });
    timer.close();
  };

  const sky = skyFor(width, height);
  const picture = bye
    ? morningPicture(bye.minutes)
    : !focus || picking
      ? pickPicture(minutes, focus, now)
      : focusPicture(focus, now);
  const pill = focus ? total : bye ? 0 : today.minutesToday;

  if (today.off)
    return (
      <Frame top={insets.top} back={back} scene={<FocusSky sky={sky} {...pictureProps} />}>
        <Panel bottom={insets.bottom} height={height}>
          <Title>Focus is not here yet</Title>
          <Words style={{ marginTop: 5 }}>It is not turned on for your account.</Words>
        </Panel>
      </Frame>
    );

  return (
    <Frame
      top={insets.top}
      back={back}
      pill={
        pill
          ? focus
            ? { text: minutesLabel(pill), spoken: `${minutesLabel(pill)} of focus` }
            : { text: `${pill} min today`, spoken: `${minutesLabel(pill)} of focus today` }
          : undefined
      }
      scene={
        <FocusSky
          sky={sky}
          night={picture.night}
          lengths={picture.lengths}
          minutes={picture.stars}
          angle={picture.angle}
          picking={picking}
          dimmed={paused}
          breath={step === 'break' ? 'slow' : paused || step === 'up' ? 'still' : 'calm'}
          gather={step === 'bye'}
          celebrate={light.moment}
          big={light.big}
        />
      }
    >
      <Face radius={sky.radius} x={sky.x} y={sky.y}>
        {step === 'up' ? (
          <Svg width={40} height={40} viewBox="0 0 24 24">
            <Path
              d="M5 12.5l4.500 4.500L19 7.500"
              fill="none"
              stroke={art.ink}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        ) : step === 'run' ? (
          <Big
            size={sky.radius}
            text={clock(leftMs(round!, now))}
            small={focus!.done.length ? `round ${focus!.done.length + 1}` : undefined}
            spoken={`${minutesLabel(Math.max(1, Math.ceil(leftMs(round!, now) / 60_000)))} left`}
          />
        ) : step === 'break' ? (
          <Big
            size={sky.radius}
            text={clock(breakLeftMs(focus!, now))}
            small={<Breathe />}
            spoken={`${minutesLabel(Math.max(1, Math.ceil(breakLeftMs(focus!, now) / 60_000)))} of break left`}
          />
        ) : picking ? (
          <Big size={sky.radius} text={String(minutes)} small="minutes" />
        ) : step === 'end' ? (
          <Big
            size={sky.radius}
            text={String(total)}
            small={total === 1 ? 'minute' : 'minutes'}
            spoken={minutesLabel(total)}
          />
        ) : null}
      </Face>
      {picking && ready ? <Dial sky={sky} minutes={minutes} onChange={setMinutes} /> : null}
      {typing ? (
        <Pressable
          accessibilityLabel="Close the keyboard"
          onPress={Keyboard.dismiss}
          style={[StyleSheet.absoluteFill, { backgroundColor: art.dim }]}
        />
      ) : null}

      <Panel bottom={insets.bottom} height={height}>
        {!ready ? null : step === 'set' ? (
          <Appear key="set">
            <SkyField label="What gets your focus?" value={what} onChangeText={setWhat} />
            {chips.length ? (
              <SideRow>
                {chips.map((title) => (
                  <Choice
                    key={title}
                    label={title}
                    selected={words === title}
                    onPress={() => setWhat(words === title ? '' : title)}
                  />
                ))}
              </SideRow>
            ) : null}
            <Minutes value={minutes} onChange={setMinutes} />
            <Buttons>
              <SkyButton main label="Start" onPress={start} />
            </Buttons>
          </Appear>
        ) : step === 'run' ? (
          <Appear key="run">
            <Title>{paused ? 'Paused' : name || 'Your time'}</Title>
            <Words style={{ marginTop: 5 }}>
              {paused ? 'Take your time. The sun waits for you.' : 'Only this, nothing else.'}
            </Words>
            <Buttons>
              <SkyButton
                label={paused ? 'Go on' : 'Pause'}
                main={paused}
                onPress={paused ? timer.resume : timer.pause}
              />
              <SkyButton
                label="+5 min"
                spoken="5 minutes more"
                disabled={round!.minutes >= LONGEST_MINUTES}
                onPress={() => {
                  timer.extend();
                  AccessibilityInfo.announceForAccessibility('5 minutes more');
                }}
              />
              <SkyButton label="Done" main={!paused} onPress={ask} />
            </Buttons>
            {ringing ? <Quiet label={ringing.label} onPress={ringing.onPress} /> : null}
          </Appear>
        ) : step === 'up' ? (
          <Appear key="up">
            <Title>Well done</Title>
            <Words style={{ marginTop: 5 }}>
              {`${minutesLabel(last?.minutes ?? 0)} of real focus. Your break starts now.`}
            </Words>
          </Appear>
        ) : step === 'break' ? (
          <Appear key="break">
            <Title>{`Take ${minutesLabel(Math.round(focus!.breakMs / 60_000))}`}</Title>
            <Tip />
            <Buttons>
              <WaterButton
                onDrink={() => setLight(({ moment }) => ({ moment: moment + 1, big: false }))}
              />
              <SkyButton label="Skip break" onPress={timer.skipBreak} />
            </Buttons>
            <NotSaved />
          </Appear>
        ) : step === 'again' ? (
          <Appear key="again">
            <Title>Ready for another round?</Title>
            <Words style={{ marginTop: 5 }}>
              {`${name ? `${name}. ` : ''}It only starts when you tap.`}
            </Words>
            <Minutes value={minutes} onChange={setMinutes} />
            <Buttons>
              <SkyButton main label="Start" onPress={start} />
              <SkyButton label="I’m finished" onPress={timer.finish} />
            </Buttons>
            <NotSaved />
          </Appear>
        ) : step === 'end' ? (
          <Appear key="end">
            <End
              name={name}
              question={Boolean(task && !task.completed_at && tasks.canComplete)}
              canAdd={!focus!.itemId && tasks.canAdd}
              onDone={() => tasks.complete(task!)}
              onAdd={() => tasks.add(name)}
              onBye={farewell}
              onLeave={back}
              onDrop={() => {
                timer.close();
                back();
              }}
            />
          </Appear>
        ) : (
          <Appear key="bye">
            <Title>
              {bye!.did === 'added'
                ? `${bye!.name} is in your day`
                : bye!.did === 'done'
                  ? `${bye!.name} is done`
                  : 'See you soon'}
            </Title>
            <Words style={{ marginTop: 5 }}>{keptLine(bye!.minutes, bye!.name)}</Words>
            <Buttons>
              <SkyButton main label="Back to Today" onPress={toToday} />
            </Buttons>
          </Appear>
        )}
      </Panel>

      <BottomSheet
        visible={Boolean(asking) && step === 'run'}
        glass
        dismissOnBackdrop
        accessibilityLabel="Stop the timer"
        onRequestClose={goOn}
      >
        {step === 'run' ? (
          <StopWords minutes={minutesSoFar(focus, now)} go={goOn} stop={stop} />
        ) : null}
      </BottomSheet>
    </Frame>
  );
}

const pictureProps = { ...morningPicture(0), minutes: 0 };

/* ---------- the parts of the page ---------- */
function Frame({
  top,
  back,
  pill,
  scene,
  children,
}: {
  top: number;
  back: () => void;
  pill?: { text: string; spoken: string };
  scene: ReactNode;
  children: ReactNode;
}) {
  const { type } = useTheme().daylight;
  return (
    <View testID="focus-screen" style={{ flex: 1, backgroundColor: art.stages[0].colors[1] }}>
      <StatusBar style="light" />
      {scene}
      {children}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: top + 8,
          left: 18,
          right: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Touch
          accessibilityRole="button"
          accessibilityLabel="Back from Focus"
          onPress={back}
          radius={23}
          glow="light"
          style={{
            width: 46,
            height: 46,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: art.shade,
          }}
        >
          <Svg width={21} height={21} viewBox="0 0 24 24">
            <Path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke={art.white}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Touch>
        {pill ? (
          <View
            accessible
            accessibilityLabel={pill.spoken}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 7,
              minHeight: 36,
              paddingHorizontal: 14,
              borderRadius: 18,
              backgroundColor: art.shade,
            }}
          >
            <Svg width={14} height={14} viewBox="0 0 24 24">
              <Path
                d="M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11 7-1 10-4 11-11z"
                fill={art.star}
              />
            </Svg>
            <Text maxFontSizeMultiplier={1.6} style={[type.label, { color: art.white }]}>
              {pill.text}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The words and buttons at the bottom. They move up with the keyboard and scroll if they are long. */
function Panel({
  bottom,
  height,
  children,
}: {
  bottom: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
        style={{ flexGrow: 0, maxHeight: height * 0.8 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(bottom, 14) + 8 }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** What stands on the sun. */
function Face({
  radius,
  x,
  y,
  children,
}: {
  radius: number;
  x: number;
  y: number;
  children: ReactNode;
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - radius,
        top: y - radius,
        width: radius * 2,
        height: radius * 2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </View>
  );
}
function Big({
  size,
  text,
  small,
  spoken,
}: {
  size: number;
  text: string;
  small?: ReactNode;
  spoken?: string;
}) {
  const { type } = useTheme().daylight;
  return (
    <View
      accessible
      accessibilityLabel={spoken ?? `${text} minutes`}
      style={{ alignItems: 'center' }}
    >
      <Text
        allowFontScaling={false}
        style={[
          type.metric,
          {
            fontSize: size * 0.56,
            lineHeight: size * 0.62,
            color: art.ink,
            fontVariant: ['tabular-nums'],
          },
        ]}
      >
        {text}
      </Text>
      {small ? (
        <Text maxFontSizeMultiplier={1.2} style={[type.label, { fontSize: 14, color: art.ink }]}>
          {small}
        </Text>
      ) : null}
    </View>
  );
}
/** Four seconds in, four seconds out, together with the sun. */
function Breathe() {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTurn((all) => all + 1), BREATH_MS);
    return () => clearInterval(timer);
  }, []);
  return turn % 2 ? 'Breathe out' : 'Breathe in';
}
function Tip() {
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTip((all) => (all + 1) % breakTips.length), TIP_MS);
    return () => clearInterval(timer);
  }, []);
  return <Words style={{ marginTop: 5 }}>{breakTips[tip]}</Words>;
}
function Minutes({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 8,
        marginTop: 12,
      }}
    >
      {MINUTE_CHOICES.map((choice) => (
        <Choice
          key={choice}
          label={String(choice)}
          spoken={minutesLabel(choice)}
          selected={value === choice}
          onPress={() => onChange(choice)}
        />
      ))}
    </View>
  );
}
/** A small offer under the buttons. */
function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  const { type } = useTheme().daylight;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      radius={22}
      glow="light"
      outerStyle={{ alignSelf: 'center', marginTop: 6 }}
      style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}
    >
      <Text
        style={[
          type.label,
          { color: art.white, textAlign: 'center', textDecorationLine: 'underline' },
        ]}
      >
        {label}
      </Text>
    </Touch>
  );
}
/** Finished minutes did not reach the server. Said at once, with a way to try again. */
function NotSaved() {
  const { problem, save } = useFocus();
  if (!problem) return null;
  return <Quiet label={`${problem} Try again`} onPress={() => void save()} />;
}

function StopWords({
  minutes,
  go,
  stop,
}: {
  minutes: number;
  go: () => void;
  stop: (keep: boolean) => void;
}) {
  return (
    <>
      <View style={{ gap: 5 }}>
        <DayText variant="cardTitle" accessibilityRole="header">
          {minutes ? 'Finished already?' : 'Stop here?'}
        </DayText>
        <DayText color="textSecondary">
          {minutes
            ? `You focused ${minutesLabel(minutes)}. That counts.`
            : 'Less than a minute has passed, so there is nothing to keep.'}
        </DayText>
      </View>
      <View style={{ gap: 9 }}>
        <Action kind="primary" label="Go on" onPress={go} />
        {minutes ? (
          <>
            <Action label={`Stop and keep ${minutesLabel(minutes)}`} onPress={() => stop(true)} />
            <Action kind="danger" label="Stop and don’t keep it" onPress={() => stop(false)} />
          </>
        ) : (
          <Action label="Stop" onPress={() => stop(false)} />
        )}
      </View>
    </>
  );
}

/** The last question. It says good-bye only when the minutes really are saved. */
function End({
  name,
  question,
  canAdd,
  onDone,
  onAdd,
  onBye,
  onLeave,
  onDrop,
}: {
  name: string;
  /** It was a task that is still open. */
  question: boolean;
  canAdd: boolean;
  onDone: () => Promise<Result>;
  onAdd: () => Promise<Result>;
  onBye: (did: Did, name?: string) => void;
  onLeave: () => void;
  onDrop: () => void;
}) {
  const { save, describe, problem } = useFocus();
  // The words were asked for here. Typing must not change the question.
  const [nameless] = useState(!name);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState('');
  const [stuck, setStuck] = useState<{ did: Did; name: string }>();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const leave = async (did: Did, called: string, change?: () => Promise<Result>) => {
    Keyboard.dismiss();
    setBusy(true);
    setTrouble('');
    const result = change ? await change() : undefined;
    if (!active.current) return;
    if (change && !result?.ok) {
      setTrouble(result?.message ?? TRY_AGAIN);
      setBusy(false);
      return;
    }
    if (did === 'done') daylightHaptics.success();
    const saved = await save();
    if (!active.current) return;
    setBusy(false);
    if (saved) onBye(did, called);
    else setStuck({ did, name: called });
  };

  if (stuck)
    return (
      <>
        <Title>Not saved yet</Title>
        <Words style={{ marginTop: 5 }} accessibilityLiveRegion="polite">
          {`${problem ?? 'Your minutes are not saved yet.'} They stay on this phone.`}
        </Words>
        <Buttons>
          <SkyButton
            main
            label="Try again"
            busy={busy}
            onPress={() => void leave(stuck.did, stuck.name)}
          />
          <SkyButton label="Later" disabled={busy} onPress={onLeave} />
        </Buttons>
        <Quiet label="Don’t keep these minutes" onPress={onDrop} />
      </>
    );
  const line = (
    <Words style={{ marginTop: 5 }}>
      {trouble || 'Every star up there is one minute you gave it.'}
    </Words>
  );
  if (nameless) {
    const words = text.trim().replace(/\s+/g, ' ');
    return (
      <>
        <Title>That was good</Title>
        <Words style={{ marginTop: 5, marginBottom: 14 }}>
          Write down what it was, if you like.
        </Words>
        <SkyField label="What was it?" value={text} onChangeText={setText} />
        <Buttons>
          <SkyButton
            main
            label="Close"
            busy={busy}
            onPress={() => {
              if (words) describe({ what: words, itemId: null });
              void leave('nothing', words);
            }}
          />
        </Buttons>
      </>
    );
  }
  return question ? (
    <>
      <Title>{`Is “${name}” done?`}</Title>
      {line}
      <Buttons>
        <SkyButton
          main
          label="Yes, it is done"
          busy={busy}
          onPress={() => void leave('done', name, onDone)}
        />
        <SkyButton label="Not yet" disabled={busy} onPress={() => void leave('nothing', name)} />
      </Buttons>
    </>
  ) : (
    <>
      <Title>{name}</Title>
      {line}
      <Buttons>
        <SkyButton main label="Close" busy={busy} onPress={() => void leave('nothing', name)} />
        {canAdd ? (
          <SkyButton
            label="Add to My day"
            disabled={busy}
            onPress={() => void leave('added', name, onAdd)}
          />
        ) : null}
      </Buttons>
    </>
  );
}

function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () =>
      setTyping(true),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setTyping(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return typing;
}
