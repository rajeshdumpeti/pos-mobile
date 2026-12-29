import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet, DayText, daylightHaptics } from '@/design-system/daylight';
import { ThemeModeOverride, useTheme } from '@/design-system/theme';
import { useRinging } from '@/features/notification-permission/useRinging';
import { usePlanning } from '@/features/today/PlanningProvider';
import { friendlyTime } from '@/features/today/presentation';
import { resolveTimeZone } from '@/features/today/time';
import { Appear } from '@/features/workout/components/Appear';
import { useClock } from '@/lib/time/useClock';
import { routes, useSafeNavigation } from '@/navigation';
import { WaterButton } from '../components/BreakButtons';
import { End, NotSaved, type Did } from '../components/End';
import { KindCards } from '../components/KindCards';
import { Orb } from '../components/Orb';
import { MinutesSheet, SoundSheet, StopSheet } from '../components/Sheets';
import {
  Pair,
  Quiet,
  RoundTouch,
  StageButton,
  StageField,
  Suggestions,
  Title,
  Words,
} from '../components/stage';
import { useFocusChoice } from '../data/choice';
import { useFocusTasks } from '../data/useFocusTasks';
import { useFocusView } from '../data/useFocusView';
import { useFocus } from '../FocusProvider';
import { kindOf, littleMore, runLine } from '../logic/kinds';
import {
  LONGEST_MINUTES,
  MINUTE,
  MORE_MINUTES,
  breakEndsAt,
  breakFor,
  breakLeftMs,
  clock,
  endsAt,
  focusedMs,
  leftMs,
  lengthOf,
  minutesLabel,
  totalMinutes,
} from '../logic/timer';
import { breakTips, keptLine, minutesSoFar } from '../logic/words';

type Bye = { minutes: number; name: string; did: Did };
type Sheet = 'stop' | 'sound' | 'minutes';
const TIP_MS = 7_000;
const STEP = 5;
/** Up to here the ring is one hour of a clock, above it is four hours. */
const HOUR = 60;

/** Always dark, in light mode too: the light of the ball is the only thing to look at. */
export function FocusScreen() {
  return (
    <ThemeModeOverride mode="dark">
      <Stage />
    </ThemeModeOverride>
  );
}

/**
 * Focus: one quiet timer with a glass ball that fills with light. Nothing starts without a tap. The
 * timer itself lives in FocusProvider, so leaving this screen never stops it.
 */
function Stage() {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { height, width } = useWindowDimensions();
  const params = useLocalSearchParams<{ item?: string }>();
  const { account } = usePlanning();
  const choice = useFocusChoice(account);
  const timer = useFocus();
  const { focus, ready } = timer;
  const today = useFocusView();
  const tasks = useFocusTasks();
  const ringing = useRinging('Ring when it ends');

  const [what, setWhat] = useState('');
  const [picked, setPicked] = useState<number>();
  const minutes = picked ?? choice.minutes;
  const [sheet, setSheet] = useState<Sheet>();
  // A sheet has its own keyboard. The page behind it stays as it is.
  const typing = useTyping() && !sheet;
  const wasPaused = useRef(false);
  const [bye, setBye] = useState<Bye>();
  const [moment, setMoment] = useState(0);

  const { round } = focus ?? {};
  const running = focus?.phase === 'run' && round?.pausedAt === null;
  const counting = running ? endsAt(round!) : focus?.phase === 'break' ? breakEndsAt(focus) : 0;
  const now = useClock(Boolean(counting), counting);
  const step = bye ? 'bye' : (focus?.phase ?? 'set');
  const paused = step === 'run' && !running;
  const picking = step === 'set' || step === 'again';
  const total = focus ? totalMinutes(focus, now) : (bye?.minutes ?? 0);
  const last = focus?.done.at(-1);
  // The round that is on or just over, and the words that belong to it.
  const length = round?.minutes ?? last?.minutes ?? 0;
  const added = length === MORE_MINUTES && (focus?.done.length ?? 0) > (round ? 0 : 1);
  const kind = added ? littleMore : kindOf(length);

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
  const suggestions = [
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
  const before = useRef(step);
  useEffect(() => {
    const was = before.current;
    before.current = step;
    if (step === was) return;
    if (was === 'run' && step === 'up' && last) {
      setMoment((all) => all + 1);
      AccessibilityInfo.announceForAccessibility(
        `Time is up. ${minutesLabel(last.minutes)}. ${kind.last}`,
      );
    }
    if (was === 'break' && step === 'again')
      AccessibilityInfo.announceForAccessibility('Your break is over. Ready for another round?');
  }, [kind.last, last, step]);

  const start = (chosen = minutes) => {
    Keyboard.dismiss();
    daylightHaptics.lightImpact();
    if (picking) choice.change({ minutes });
    timer.start(focus ? { what: name, itemId: focus.itemId } : subject, chosen);
    AccessibilityInfo.announceForAccessibility(`${minutesLabel(chosen)} started`);
  };
  const ask = () => {
    wasPaused.current = paused;
    setSheet('stop');
    timer.pause();
  };
  const goOn = () => {
    if (!wasPaused.current) timer.resume();
    setSheet(undefined);
  };
  const stop = (keep: boolean) => {
    if (!keep && !what) setWhat(name);
    setSheet(undefined);
    timer.stop(keep);
  };
  const back = () => navigation.backOrReplace(routes.app.index);
  const toToday = () =>
    router.canDismiss() ? router.dismissTo(routes.app.index) : router.replace(routes.app.index);
  const farewell = (did: Did, called = name) => {
    setBye({ minutes: total, name: called, did });
    timer.close();
  };
  const change = (next: number) => {
    daylightHaptics.selection();
    setPicked(Math.min(LONGEST_MINUTES, Math.max(1, next)));
  };

  /* ---------- the picture ---------- */
  const small = height < 640;
  const share = typing ? 0.13 : { set: 0.17, again: 0.2, run: 0.34, break: 0.34 }[step as 'run'];
  const size = Math.round(Math.min(width * 0.8, height * ((share ?? 0.28) * (small ? 0.78 : 1))));
  const fill = picking
    ? minutes / (minutes > HOUR ? LONGEST_MINUTES : HOUR)
    : step === 'run'
      ? focusedMs(round!, now) / lengthOf(round!)
      : step === 'break'
        ? breakLeftMs(focus!, now) / focus!.breakMs
        : 1;

  if (today.off)
    return (
      <Frame back={back}>
        <Orb size={Math.round(height * 0.26)} fill={0} ring={false} breath="calm" />
        <Title>Focus is not here yet</Title>
        <Words>It is not turned on for your account.</Words>
      </Frame>
    );

  const pill =
    step === 'run' || step === 'up'
      ? { text: `${kind.name}, ${length} min`, spoken: `${kind.name}, ${minutesLabel(length)}` }
      : step === 'break'
        ? { text: 'Break', spoken: 'Break' }
        : picking && today.minutesToday
          ? {
              text: `${today.minutesToday} min today`,
              spoken: `${minutesLabel(today.minutesToday)} of focus today`,
            }
          : undefined;
  const steps = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <RoundTouch
        icon="minus"
        label="5 minutes less"
        onPress={() => change(Math.ceil(minutes / STEP) * STEP - STEP)}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${minutesLabel(minutes)}. Tap to type`}
        onPress={() => setSheet('minutes')}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      >
        <Big text={String(minutes)} small="min" />
      </Pressable>
      <RoundTouch
        icon="plus"
        label="5 minutes more"
        onPress={() => change(Math.floor(minutes / STEP) * STEP + STEP)}
      />
    </View>
  );

  return (
    <Frame back={back} pill={pill} onSound={() => setSheet('sound')}>
      <Orb
        size={size}
        fill={fill}
        ring={step === 'run' || picking}
        breath={step === 'break' ? 'slow' : paused ? 'still' : 'calm'}
        quick={picking || step === 'up' || step === 'end'}
        moment={moment}
      />
      {!ready || !choice.ready ? null : step === 'set' ? (
        // The field keeps its place in the tree, so the keyboard stays while the rest makes room.
        <Column key="set">
          {typing ? null : steps}
          {typing ? null : <Title>How deep do you want to go?</Title>}
          {typing ? null : <KindCards minutes={minutes} onChoose={change} />}
          {typing && suggestions.length ? (
            <Suggestions titles={suggestions} chosen={words} onChoose={setWhat} />
          ) : null}
          <StageField
            key="field"
            label="What gets your focus?"
            value={what}
            onChangeText={setWhat}
          />
          <StageButton main label="Start" onPress={() => start()} />
        </Column>
      ) : step === 'run' ? (
        <Column key="run">
          <Big
            text={clock(leftMs(round!, now))}
            spoken={`${minutesLabel(Math.max(1, Math.ceil(leftMs(round!, now) / MINUTE)))} left`}
          />
          <View style={{ gap: 3 }}>
            <Title>{name || kind.name}</Title>
            <Words accessibilityLiveRegion="polite">
              {paused ? 'Paused. Take your time.' : runLine(kind.first, fill)}
            </Words>
            {paused ? null : (
              <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
                {`Ends at ${friendlyTime(new Date(counting!).toISOString(), resolveTimeZone() ?? 'UTC')}`}
              </DayText>
            )}
          </View>
          <Buttons>
            <StageButton
              main
              label={paused ? 'Go on' : 'Pause'}
              onPress={paused ? timer.resume : timer.pause}
            />
            <Pair>
              <StageButton
                label="+5 min"
                spoken="5 minutes more"
                disabled={round!.minutes >= LONGEST_MINUTES}
                onPress={() => {
                  timer.extend();
                  AccessibilityInfo.announceForAccessibility('5 minutes more');
                }}
              />
              <StageButton label="Stop" onPress={ask} />
            </Pair>
            {ringing ? <Quiet label={ringing.label} onPress={ringing.onPress} /> : null}
          </Buttons>
        </Column>
      ) : step === 'up' ? (
        <Column key="up">
          <Big text={String(last?.minutes ?? 0)} small="min" />
          <View style={{ gap: 3 }}>
            <Title>Time is up</Title>
            <Words>{kind.last}</Words>
          </View>
          <Buttons>
            <StageButton
              main
              label={`Take a ${breakFor(last?.minutes ?? 0) / MINUTE} min break`}
              onPress={timer.takeBreak}
            />
            <Pair>
              <StageButton
                label={`${MORE_MINUTES} more min`}
                spoken={`${minutesLabel(MORE_MINUTES)} more`}
                onPress={() => start(MORE_MINUTES)}
              />
              <StageButton label="I’m finished" onPress={timer.finish} />
            </Pair>
            <NotSaved />
          </Buttons>
        </Column>
      ) : step === 'break' ? (
        <Column key="break">
          <Big
            text={clock(breakLeftMs(focus!, now))}
            spoken={`${minutesLabel(Math.max(1, Math.ceil(breakLeftMs(focus!, now) / MINUTE)))} of break left`}
          />
          <View style={{ gap: 3 }}>
            <Title>Take a breath</Title>
            <Tip />
          </View>
          <Buttons>
            <Pair>
              <WaterButton />
              <StageButton label="Skip break" onPress={timer.skipBreak} />
            </Pair>
            <NotSaved />
          </Buttons>
        </Column>
      ) : step === 'again' ? (
        <Column key="again">
          {steps}
          <View style={{ gap: 3 }}>
            <Title>Ready for another round?</Title>
            <Words>{`${name ? `${name}. ` : ''}It only starts when you tap.`}</Words>
          </View>
          <Buttons>
            <StageButton main label="Start" onPress={() => start()} />
            <StageButton label="I’m finished" onPress={timer.finish} />
            <NotSaved />
          </Buttons>
        </Column>
      ) : step === 'end' ? (
        <Column key="end">
          {typing ? null : <Big text={String(total)} small="min" spoken={minutesLabel(total)} />}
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
        </Column>
      ) : (
        <Column key="bye">
          <Title>
            {bye!.did === 'added'
              ? `${bye!.name} is in your day`
              : bye!.did === 'done'
                ? `${bye!.name} is done`
                : 'See you soon'}
          </Title>
          <Words>{keptLine(bye!.minutes, bye!.name)}</Words>
          <Buttons>
            <StageButton main label="Back to Today" onPress={toToday} />
          </Buttons>
        </Column>
      )}

      <BottomSheet
        visible={sheet === 'stop' && step === 'run'}
        glass
        dismissOnBackdrop
        accessibilityLabel="Stop the timer"
        onRequestClose={goOn}
      >
        {step === 'run' ? (
          <StopSheet minutes={minutesSoFar(focus, now)} go={goOn} stop={stop} />
        ) : null}
      </BottomSheet>
      <BottomSheet
        visible={sheet === 'sound'}
        glass
        dismissOnBackdrop
        accessibilityLabel="Sound and vibration"
        onRequestClose={() => setSheet(undefined)}
      >
        <SoundSheet
          sound={choice.sound}
          vibration={choice.vibration}
          onChange={choice.change}
          onClose={() => setSheet(undefined)}
        />
      </BottomSheet>
      <BottomSheet
        visible={sheet === 'minutes' && picking}
        glass
        dismissOnBackdrop
        accessibilityLabel="Type the minutes"
        onRequestClose={() => setSheet(undefined)}
      >
        <MinutesSheet
          key={String(sheet === 'minutes')}
          minutes={minutes}
          onSet={(next) => {
            setSheet(undefined);
            change(next);
          }}
          onClose={() => setSheet(undefined)}
        />
      </BottomSheet>
    </Frame>
  );
}

/* ---------- the parts of the page ---------- */
function Frame({
  back,
  pill,
  onSound,
  children,
}: {
  back: () => void;
  pill?: { text: string; spoken: string };
  onSound?: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { daylight } = useTheme();
  return (
    <View
      testID="focus-screen"
      style={{ flex: 1, paddingTop: insets.top, backgroundColor: daylight.layered.pageBase }}
    >
      <StatusBar style="light" />
      <View
        style={{
          zIndex: 1,
          minHeight: 60,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <RoundTouch icon="back" label="Back from Focus" onPress={back} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          {pill ? (
            <View
              accessible
              accessibilityLabel={pill.spoken}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 15,
                borderRadius: 19,
                backgroundColor: daylight.colors.surface,
              }}
            >
              <DayText variant="label" color="textSecondary" maxFontSizeMultiplier={1.5}>
                {pill.text}
              </DayText>
            </View>
          ) : null}
        </View>
        {onSound ? (
          <RoundTouch icon="bell" label="Sound and vibration" onPress={onSound} />
        ) : (
          <View style={{ width: 48 }} />
        )}
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          // The light of the ball goes on behind the buttons at the top.
          style={{ overflow: 'visible' }}
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            paddingHorizontal: 20,
            paddingBottom: Math.max(insets.bottom, 14) + 6,
          }}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
function Column({ children }: { children: ReactNode }) {
  return (
    <Appear style={{ alignSelf: 'stretch' }}>
      <View style={{ gap: 14, alignItems: 'stretch' }}>{children}</View>
    </Appear>
  );
}
function Buttons({ children }: { children: ReactNode }) {
  return <View style={{ gap: 10, marginTop: 8 }}>{children}</View>;
}

function Big({ text, small, spoken }: { text: string; small?: string; spoken?: string }) {
  const { width } = useWindowDimensions();
  const size = Math.min(84, width * (text.length > 5 ? 0.17 : 0.2));
  return (
    <View
      accessible
      accessibilityLabel={spoken ?? `${text} minutes`}
      style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 7 }}
    >
      <DayText
        variant="metric"
        allowFontScaling={false}
        style={{ fontSize: size, lineHeight: size * 1.12, fontVariant: ['tabular-nums'] }}
      >
        {text}
      </DayText>
      {small ? (
        <DayText variant="heading" color="textSecondary" allowFontScaling={false}>
          {small}
        </DayText>
      ) : null}
    </View>
  );
}
function Tip() {
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTip((all) => (all + 1) % breakTips.length), TIP_MS);
    return () => clearInterval(timer);
  }, []);
  return <Words>{breakTips[tip]}</Words>;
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
