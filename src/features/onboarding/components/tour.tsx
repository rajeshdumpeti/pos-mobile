import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import {
  DayText,
  Icon,
  MicCore,
  ProgressBar,
  SegmentedControl,
  useReducedMotion,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { FoodRow } from '@/features/food/components/FoodRow';
import { Plate } from '@/features/food/components/Plate';
import { foodFor } from '@/features/food/foods/catalog';
import { amountLabel, portionOf, valueOf, wholeNumber } from '@/features/food/logic/numbers';
import { Action, Row } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { WaterGlass } from '@/features/water/components/WaterGlass';
import { GLASS_COUNT } from '@/features/water/types';
import type { Area } from '@/features/workout/types';
import { partWords } from '../logic/about';
import type { LifePart, StepId } from '../logic/steps';
import type { UnitSystem } from '../types';
import { ExampleCard, Hint, Said } from './Scaffold';

/** What the tour pages say above their example. */
export const tourWords = {
  today: {
    eyebrow: 'Today',
    title: 'Start here every morning',
    line: 'Today shows what comes now and what comes next.',
  },
  plan: {
    eyebrow: 'Plan',
    title: 'See where you have time',
    line: 'Plan shows your day hour by hour, with the free time in between.',
  },
  voice: {
    eyebrow: 'Voice',
    title: 'No time to type? Say it',
    line: 'Tap the microphone and speak. You check it, then it is added.',
  },
  life: {
    eyebrow: 'Life',
    title: 'Take care of yourself too',
    line: 'POS is more than to-dos. Tap to look inside.',
  },
  review: {
    eyebrow: 'Review',
    title: 'See how your week went',
    line: 'Once a week you see what worked, and pick one change.',
  },
} as const satisfies Partial<Record<StepId, { eyebrow: string; title: string; line: string }>>;
export type TourId = keyof typeof tourWords;
export const isTour = (step: StepId): step is TourId => step in tourWords;

/** One tour page. Everything in it is an example: nothing is saved, sent or heard. */
export function TourPage({
  page,
  parts,
  unit,
}: {
  page: TourId;
  parts: readonly LifePart[];
  unit: UnitSystem;
}) {
  switch (page) {
    case 'today':
      return <TodayTour />;
    case 'plan':
      return <PlanTour />;
    case 'voice':
      return <VoiceTour />;
    case 'life':
      return <LifeTour parts={parts} unit={unit} />;
    case 'review':
      return <ReviewTour />;
  }
}

const tasks = [
  { title: 'Send the report', line: '9:00 AM, priority' },
  { title: 'Buy groceries', line: '5:30 PM' },
  { title: 'Call my parents', line: 'This evening' },
] as const;

function TodayTour() {
  const { daylight } = useTheme();
  const [done, setDone] = useState<number[]>([]);
  const next = tasks.findIndex((_, index) => !done.includes(index));
  return (
    <>
      <ExampleCard>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <DayText variant="heading">My day</DayText>
            <DayText variant="label">{`${done.length} of ${tasks.length}`}</DayText>
          </View>
          <ProgressBar
            value={done.length / tasks.length}
            height={8}
            accessibilityLabel="Example day"
            valueText={`${done.length} of ${tasks.length} done`}
          />
        </View>
        <View>
          {tasks.map(({ title, line }, index) => {
            const checked = done.includes(index);
            const flip = () =>
              setDone((all) => (checked ? all.filter((one) => one !== index) : [...all, index]));
            return (
              <Pressable
                key={title}
                accessibilityRole="checkbox"
                accessibilityLabel={`${title}, ${line}`}
                accessibilityState={{ checked }}
                onPress={flip}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 62,
                  borderTopWidth: index ? 1 : 0,
                  borderTopColor: daylight.layered.divider,
                }}
              >
                <Circle checked={checked} />
                <View style={{ flex: 1 }}>
                  <DayText
                    variant="label"
                    color={checked ? 'textSecondary' : 'textPrimary'}
                    style={{
                      fontSize: 16,
                      lineHeight: 21,
                      textDecorationLine: checked ? 'line-through' : 'none',
                    }}
                  >
                    {title}
                  </DayText>
                  <DayText variant="support" color="textSecondary">
                    {line}
                  </DayText>
                </View>
                {index === next ? (
                  <DayText variant="overline" color="accentStrong">
                    {done.length ? 'NEXT' : 'NOW'}
                  </DayText>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ExampleCard>
      {done.length === tasks.length ? (
        <Said words="Everything done. Nice day." />
      ) : done.length ? (
        <Said words="Done. The next one moves up." />
      ) : (
        <Hint>Try it: tap a circle.</Hint>
      )}
    </>
  );
}

function Circle({ checked }: { checked: boolean }) {
  const { colors } = useTheme().daylight;
  return (
    <View
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: checked ? 0 : 2,
        borderColor: colors.circleRing,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: checked ? colors.success : 'transparent',
      }}
    >
      {checked ? <Icon name="check" size={15} strokeWidth={2.6} color="onSuccess" /> : null}
    </View>
  );
}

function PlanTour() {
  const { colors } = useTheme().daylight;
  const reduced = useReducedMotion();
  const [added, setAdded] = useState(false);
  const block = (time: string, words: string, color: string) => (
    <Line time={time}>
      <View
        style={{
          minHeight: 48,
          justifyContent: 'center',
          paddingHorizontal: 14,
          borderRadius: 14,
          borderLeftWidth: 5,
          borderLeftColor: color,
          backgroundColor: colors.surfaceMuted,
        }}
      >
        <DayText variant="label">{words}</DayText>
      </View>
    </Line>
  );
  return (
    <>
      <ExampleCard>
        <View style={{ gap: 8 }}>
          {block('9 AM', 'Send the report', colors.accent)}
          {added ? (
            <Animated.View entering={reduced ? undefined : FadeInDown.duration(380)}>
              {block('10 AM', 'Buy groceries', colors.accent)}
            </Animated.View>
          ) : (
            <Line time="10 AM">
              <Touch
                accessibilityRole="button"
                accessibilityLabel="Free until 12. Add something"
                onPress={() => setAdded(true)}
                radius={14}
                style={{
                  minHeight: 48,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 12,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: colors.fieldBorder,
                }}
              >
                <Icon name="plus" size={18} color="accentStrong" />
                <DayText variant="label" color="accentStrong" style={{ flexShrink: 1 }}>
                  Free until 12. Add something
                </DayText>
              </Touch>
            </Line>
          )}
          {block('12 PM', 'Lunch with Sam', colors.dusk)}
          {block('5:30 PM', 'Walk', colors.success)}
        </View>
      </ExampleCard>
      {added ? (
        <Said words="It’s in the plan." more="No time today? Move it to later or to tomorrow." />
      ) : (
        <Hint>Try it: tap the free time.</Hint>
      )}
    </>
  );
}

const Line = ({ time, children }: { time: string; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <DayText variant="support" color="textSecondary" style={{ width: 54 }}>
      {time}
    </DayText>
    <View style={{ flex: 1 }}>{children}</View>
  </View>
);

const LISTEN_MS = 1500;

/** It only plays the moment. The real microphone is never used here. */
function VoiceTour() {
  const [state, setState] = useState<'still' | 'listening' | 'heard'>('still');
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const play = () => {
    clearTimeout(wait.current);
    setState('listening');
    wait.current = setTimeout(() => setState('heard'), LISTEN_MS);
  };
  return (
    <>
      <ExampleCard>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Play the voice example"
            disabled={state === 'listening'}
            onPress={play}
          >
            <MicCore active={state === 'listening'} />
          </Pressable>
          <DayText variant="label" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
            {state === 'heard'
              ? '“Call the bank tomorrow at 3”'
              : state === 'listening'
                ? 'Listening…'
                : 'Tap and see what happens'}
          </DayText>
        </View>
        {state === 'heard' ? (
          <Row icon="check" tone="success" title="Call the bank" line="Tomorrow, 3:00 PM" last />
        ) : null}
      </ExampleCard>
      {state === 'heard' ? (
        <Said words="POS found the day and the time." more="Your voice stays on your phone." />
      ) : null}
    </>
  );
}

const lifts: { name: string; area: Area; load: Record<UnitSystem, string> }[] = [
  { name: 'Bench press', area: 'chest', load: { metric: '40 kg', imperial: '90 lb' } },
  { name: 'Seated row', area: 'back', load: { metric: '35 kg', imperial: '75 lb' } },
  { name: 'Shoulder press', area: 'shoulders', load: { metric: '20 kg', imperial: '45 lb' } },
];
const where: Record<LifePart, string> = {
  workout: 'POS makes the plan, or you bring your own. You find it in Life.',
  food: 'Say or search what you ate, then add it. You find it in Life.',
  water: 'Tap a glass, that’s all. You find it on Today.',
  focus: 'From 5 minutes to 2 hours, then a break. You find it in Life.',
};

function LifeTour({ parts, unit }: { parts: readonly LifePart[]; unit: UnitSystem }) {
  const [open, setOpen] = useState<LifePart>(parts[0]!);
  const [glasses, setGlasses] = useState(2);
  return (
    <>
      {parts.length > 1 ? (
        <SegmentedControl
          options={parts.map((part) => ({ key: part, label: partWords[part].label }))}
          selectedKey={open}
          onSelect={setOpen}
        />
      ) : null}
      <ExampleCard key={open}>
        {open === 'workout' ? (
          <View style={{ marginHorizontal: -16 }}>
            {lifts.map(({ name, area, load }, index) => (
              <Row
                key={name}
                areas={[area]}
                title={name}
                line="Last time 10 reps"
                value={`${load[unit]} × 11`}
                valueLine="1 rep more"
                valueUp
                last={index === lifts.length - 1}
              />
            ))}
          </View>
        ) : open === 'food' ? (
          <FoodExample />
        ) : open === 'water' ? (
          <View style={{ gap: 10 }}>
            <DayText variant="heading">{`${glasses} of ${GLASS_COUNT}`}</DayText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
              {Array.from({ length: GLASS_COUNT }, (_, index) => (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityLabel={`Glass ${index + 1}`}
                  accessibilityState={{ selected: index < glasses }}
                  onPress={() => setGlasses(index < glasses ? index : index + 1)}
                  style={{ width: '25%', alignItems: 'center' }}
                >
                  <WaterGlass size={52} level={index < glasses ? 1 : 0} quick />
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <FocusPicture />
        )}
        <DayText variant="support" color="textSecondary">
          {where[open]}
        </DayText>
      </ExampleCard>
    </>
  );
}

const said = [
  ['pos:egg', 2000],
  ['pos:whole-wheat-toast', 1000],
] as const;
const PROTEIN_GOAL = 110;

/** The same picture as in Food. The button only plays the example: nothing is heard. */
function FoodExample() {
  const [done, setDone] = useState(false);
  const eaten = said.flatMap(([key, quantity]) => {
    const food = foodFor(key);
    return food ? [portionOf(food, quantity)] : [];
  });
  // Whole grams, so the example adds up.
  const grams = (index: number) => Math.round(valueOf(eaten[index]!, 'protein') ?? 0);
  const total = eaten.reduce((sum, _, index) => sum + grams(index), 0);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Plate
          size={92}
          goal={PROTEIN_GOAL}
          slices={
            done
              ? eaten.map(({ name, picture }, index) => ({
                  id: name,
                  picture,
                  value: grams(index),
                }))
              : []
          }
        />
        <View accessible accessibilityLiveRegion="polite" style={{ flex: 1, gap: 2 }}>
          <DayText variant="heading">{`${done ? wholeNumber(total) : 0} of ${PROTEIN_GOAL} g`}</DayText>
          <DayText color="textSecondary">protein today</DayText>
        </View>
      </View>
      {done ? (
        <View>
          {eaten.map((portion, index) => (
            <FoodRow
              key={portion.name}
              first={index === 0}
              picture={portion.picture}
              title={portion.name}
              lines={[`${amountLabel(portion)} · ${wholeNumber(grams(index))} g protein`]}
            />
          ))}
        </View>
      ) : null}
      <Action
        icon={done ? undefined : 'mic'}
        label={done ? 'Again' : '“Two eggs and toast”'}
        onPress={() => setDone(!done)}
      />
    </View>
  );
}

function FocusPicture() {
  const { colors } = useTheme().daylight;
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 6 }}>
      <View
        style={{
          width: 164,
          height: 164,
          borderRadius: 82,
          borderWidth: 10,
          borderColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.accentSoft,
        }}
      >
        <DayText variant="metric" maxFontSizeMultiplier={1.3}>
          25:00
        </DayText>
      </View>
      <DayText variant="heading">One thing, phone away</DayText>
    </View>
  );
}

const week = [
  ['Mon', 3],
  ['Tue', 5],
  ['Wed', 4],
  ['Thu', 6],
  ['Fri', 2],
  ['Sat', 5],
  ['Sun', 4],
] as const;
const best = 6;

function ReviewTour() {
  const { colors } = useTheme().daylight;
  return (
    <>
      <ExampleCard>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Things done each day of an example week. Thursday was the best day with 6."
          style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 150 }}
        >
          {week.map(([day, count]) => (
            <View key={day} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
              <DayText variant="support" color="textSecondary" maxFontSizeMultiplier={1.2}>
                {String(count)}
              </DayText>
              <View
                style={{
                  width: '80%',
                  maxWidth: 30,
                  height: count * 16,
                  borderRadius: 8,
                  backgroundColor: count === best ? colors.accent : colors.dusk,
                  opacity: count === best ? 1 : 0.55,
                }}
              />
              <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.2}>
                {day}
              </DayText>
            </View>
          ))}
        </View>
      </ExampleCard>
      <Said words="Thursday was the best day." more="Pictures first. Tap one for the details." />
    </>
  );
}
