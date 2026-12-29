import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Button,
  DayPressable,
  DayText,
  GlassCard,
  Icon,
  daylightHaptics,
  useFlyingLight,
} from '@/design-system/daylight';
import { useReducedMotion } from '@/design-system/daylight/motion';
import { useTheme } from '@/design-system/theme';
import { isRemindersBuildEnabled, isWaterBuildEnabled } from '@/config/env';
import { usePlanning } from '@/features/today/PlanningProvider';
import { minutesInZone, resolveTimeZone } from '@/features/today/time';
import { useWaterDay, type WaterProblem } from '../data/useWater';
import { useWaterPreferences } from '../data/preferences';
import { useDropShow, type Act } from '../logic/useDropShow';
import { compliment, waterLine } from '../logic/words';
import { GLASS_COUNT, type Glasses, type Water } from '../types';
import { HistorySheet } from './HistorySheet';
import {
  RemindersBlocked,
  sheetGone,
  useWaterReminderChoice,
  type BeforeAsking,
} from './WaterSwitches';
import { WaterScene } from './WaterScene';

const problems: Record<WaterProblem, string> = {
  offline: 'You’re offline. Connect, then tap again.',
  not_saved: 'That didn’t save. Tap the glass again.',
  new_day: 'It’s a new day. Fresh glasses for you.',
};
/** How long a compliment stays before the quiet line comes back. */
const MESSAGE_MS = 4_000;

/**
 * Water on Today: small, below the tasks, and silent about its own problems. It shows nothing
 * until the server has answered, and nothing when Water is off or hidden.
 */
export function WaterCard() {
  return isWaterBuildEnabled() ? <Gate /> : null;
}

function Gate() {
  const { account } = usePlanning();
  const { hidden, ready } = useWaterPreferences(account);
  const day = useWaterDay();
  if (!ready || hidden || !day.water || !day.glasses) return null;
  // A new day starts a new card, so yesterday's show never runs into it.
  return (
    <WaterGlasses key={day.water.local_date} {...day} water={day.water} glasses={day.glasses} />
  );
}

/** The glasses with the drop. Also used by the new Today, inside a sheet. */
export function WaterGlasses({
  water,
  glasses,
  count,
  toggle,
  problem,
  onLeave,
}: Pick<ReturnType<typeof useWaterDay>, 'count' | 'toggle' | 'problem'> & {
  water: Water;
  glasses: Glasses;
  /** Set when this is inside a sheet: closes that sheet before another page opens. */
  onLeave?: () => void;
}) {
  const reduced = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [minutes, setMinutes] = useState(nowMinutes);
  const [message, setMessage] = useState<{ text: string; warm: boolean }>();
  const [history, setHistory] = useState(false);
  const [open, setOpen] = useState(count < GLASS_COUNT);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setMinutes(nowMinutes());
      const timer = setInterval(() => setMinutes(nowMinutes()), 60_000);
      return () => {
        setFocused(false);
        clearInterval(timer);
      };
    }, []),
  );

  const { root, light, fly } = useFlyingLight();
  const poured = useRef<View>(null);
  const counted = useRef<View>(null);
  const latestFly = useRef(fly);
  latestFly.current = fly;
  const onDone = useCallback((act: Act, full: number) => {
    const text = act.kind === 'pour' ? compliment(full) : 'No problem. It’s empty again.';
    setMessage({ text, warm: act.kind === 'pour' });
    AccessibilityInfo.announceForAccessibility(`${text} ${full} of ${GLASS_COUNT}.`);
    if (act.kind === 'pour' && full === GLASS_COUNT) daylightHaptics.success();
    if (act.kind === 'pour') latestFly.current(poured, counted);
  }, []);
  const { show, play, reset } = useDropShow({ glasses, reduced, onDone });
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(undefined), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  // A failed save: the glasses go back to what is really saved, and the card says so.
  const kept = useRef(glasses);
  kept.current = glasses;
  useEffect(() => {
    // Only a problem from just now: a card made later must not repeat an old one.
    if (!problem || Date.now() - problem.at > MESSAGE_MS) return;
    if (problem.kind !== 'offline') reset(kept.current);
    setMessage({ text: problems[problem.kind], warm: false });
    AccessibilityInfo.announceForAccessibility(problems[problem.kind]);
  }, [problem, reset]);

  // After the last glass the card waits for the dance, then becomes one small line.
  const finished = count === GLASS_COUNT && show.shown.size === GLASS_COUNT;
  const resting = finished && show.pose === 'idle' && !message;
  const wasResting = useRef(resting);
  useEffect(() => {
    if (resting && !wasResting.current) setOpen(false);
    if (!finished) setOpen(true);
    wasResting.current = resting;
  }, [finished, resting]);

  const sheet = (
    <HistorySheet
      visible={history}
      days={liveDays(water, count)}
      onClose={() => setHistory(false)}
      beforeAsking={() => {
        setHistory(false);
        onLeave?.();
        return sheetGone();
      }}
    />
  );
  if (finished && !open)
    return (
      <>
        <DoneLine onPress={() => setOpen(true)} />
        {sheet}
      </>
    );
  const tap = (glass: number) => {
    const kind = toggle(glass);
    if (!kind) return;
    daylightHaptics.lightImpact();
    play({ glass, kind });
  };
  return (
    <View ref={root} collapsable={false}>
      <GlassCard
        radius={26}
        testID="water-card"
        style={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8 }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            minHeight: 62,
            paddingHorizontal: 4,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 6 }}
            >
              <DayText variant="label" accessibilityRole="header" style={{ fontSize: 16 }}>
                Water
              </DayText>
              <View ref={counted} collapsable={false}>
                <DayText variant="support" color="textSecondary">
                  {`${count} of ${GLASS_COUNT}`}
                </DayText>
              </View>
            </View>
            <DayText
              variant={message?.warm ? 'label' : 'support'}
              color={message?.warm ? 'success' : 'textSecondary'}
              testID="water-line"
            >
              {message?.text ?? waterLine(show.shown.size, minutes)}
            </DayText>
          </View>
          {resting ? <Pill label="Close" icon="chevUp" onPress={() => setOpen(false)} /> : null}
          {water.has_history ? (
            <Pill label="History" icon="clock" onPress={() => setHistory(true)} />
          ) : null}
        </View>
        <WaterScene
          glasses={glasses}
          show={show}
          reduced={reduced}
          pouredRef={poured}
          floating={focused && !history}
          onTap={tap}
        />
        <ReminderQuestion
          ready={count > 0 && show.pose === 'idle'}
          beforeAsking={
            onLeave &&
            (() => {
              onLeave();
              return sheetGone();
            })
          }
        />
        {sheet}
      </GlassCard>
      {light}
    </View>
  );
}

function Pill({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: 'clock' | 'chevUp';
  onPress: () => void;
}) {
  const { colors } = useTheme().daylight;
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={label === 'History' ? 'Water history' : 'Close the glasses'}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        borderRadius: 22,
        backgroundColor: colors.surfaceMuted,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={16} strokeWidth={2.2} color="textPrimary" />
      <DayText variant="buttonCompact" maxFontSizeMultiplier={1.4}>
        {label}
      </DayText>
    </DayPressable>
  );
}

function nowMinutes() {
  return minutesInZone(new Date(), resolveTimeZone() ?? 'UTC');
}
/** The sheet shows today's taps at once, before the save has come back. */
function liveDays(water: Water, count: number): Water['days'] {
  return water.days.map((day, index) =>
    index === water.days.length - 1 ? { ...day, filled_count: count } : day,
  );
}

function DoneLine({ onPress }: { onPress: () => void }) {
  return (
    <GlassCard variant="success" radius={24} testID="water-done">
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel="Water, 8 glasses done"
        accessibilityHint="Shows the glasses"
        accessibilityState={{ expanded: false }}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 56,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 16,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Icon name="drop" size={22} color="success" />
        <DayText variant="label" color="success" style={{ flex: 1, fontSize: 16 }}>
          8 glasses done
        </DayText>
        <Icon name="chevDown" size={18} color="success" />
      </DayPressable>
    </GlassCard>
  );
}

/** Asked once, after the first glass. Whatever the answer, it never asks again. */
function ReminderQuestion({
  ready,
  beforeAsking,
}: {
  ready: boolean;
  beforeAsking?: BeforeAsking;
}) {
  const { reminders, blocked, choose } = useWaterReminderChoice(beforeAsking);
  if (!isRemindersBuildEnabled()) return null;
  if (blocked) return <RemindersBlocked />;
  if (reminders !== 'ask' || !ready) return null;
  return (
    <View style={{ gap: 10, paddingHorizontal: 4, paddingTop: 4, paddingBottom: 8 }}>
      <DayText variant="label">Want a small reminder when you fall behind?</DayText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button label="Yes, remind me" size="compact" onPress={() => void choose(true)} />
        <Button
          label="No thanks"
          size="compact"
          variant="secondary"
          onPress={() => void choose(false)}
        />
      </View>
    </View>
  );
}
