import { memo, useEffect, useRef, type RefObject } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { DayText, GlassCard, Icon, useReducedMotion, withMove } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import type { LastSet, TrainingExercise, TrainingSet } from '../logic/training';
import { amountText, amountWord, distanceUnit, shownDistance, shownLoad } from '../logic/units';
import { setSpoken } from '../logic/words';
import type { Measure, WeightUnit } from '../types';
import { Touch } from './Touch';

/** Up to this text size there is room for "Last time" in the table. */
export const WIDEST_TABLE_TEXT = 1.2;
/** What stands in the first number column. Exercises without a weight have none. */
type Column = 'load' | 'distance' | undefined;
const columnOf = (measure: Measure): Column =>
  measure === 'load_reps' ? 'load' : measure === 'minutes' ? 'distance' : undefined;
const first = (column: Column, set: LastSet, unit: WeightUnit) =>
  column === 'load'
    ? set.loadGrams === null
      ? '–'
      : String(shownLoad(set.loadGrams, unit))
    : set.distanceMeters === null
      ? '–'
      : String(shownDistance(set.distanceMeters, unit));

/**
 * One exercise, set by set. The numbers are filled in already: the round button marks a set as
 * done, a tap on a number changes it.
 */
export function SetTable({
  exercise,
  unit,
  current,
  onNumbers,
  onDone,
}: {
  exercise: TrainingExercise;
  unit: WeightUnit;
  /** The set that comes next. */
  current: number;
  onNumbers: (index: number) => void;
  /** Gets the round button, so a light can leave from it. */
  onDone: (index: number, done: boolean, from: RefObject<View | null>) => void;
}) {
  const { fontScale } = useWindowDimensions();
  // With large text the numbers need the room. Last time then stands above the table.
  const wide = fontScale <= WIDEST_TABLE_TEXT;
  const column = columnOf(exercise.measure);
  const head = (text: string, flex: number) => (
    <DayText
      variant="support"
      color="textSecondary"
      numberOfLines={1}
      maxFontSizeMultiplier={1.3}
      style={{ flex, textAlign: 'center' }}
    >
      {text}
    </DayText>
  );
  return (
    <GlassCard radius={24} style={{ paddingVertical: 8, paddingHorizontal: 8 }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 4 }}
      >
        <View style={{ width: 30, alignItems: 'center' }}>{head('Set', 0)}</View>
        {wide ? head('Last time', 1.15) : null}
        {column ? head(column === 'load' ? unit : distanceUnit(unit), 1) : null}
        {head(amountWord(exercise.measure), 1)}
        <View style={{ width: 48 }}>{head('Done', 0)}</View>
      </View>
      {exercise.sets.map((set, index) => (
        <SetRow
          key={index}
          index={index}
          set={set}
          last={wide ? (exercise.last[index] ?? null) : undefined}
          column={column}
          measure={exercise.measure}
          unit={unit}
          current={index === current}
          onNumbers={onNumbers}
          onDone={onDone}
        />
      ))}
    </GlassCard>
  );
}

const SetRow = memo(function SetRow({
  index,
  set,
  last,
  column,
  measure,
  unit,
  current,
  onNumbers,
  onDone,
}: {
  index: number;
  set: TrainingSet;
  /** Nothing last time is `null`. Left out when there is no room for it. */
  last?: LastSet | null;
  column: Column;
  measure: Measure;
  unit: WeightUnit;
  current: boolean;
  onNumbers: (index: number) => void;
  onDone: (index: number, done: boolean, from: RefObject<View | null>) => void;
}) {
  const spot = useRef<View>(null);
  const { colors } = useTheme().daylight;
  const spoken = `Set ${index + 1}, ${setSpoken(measure, set, unit)}`;
  const number = (text: string, key: string, label: string) => (
    <Touch
      key={key}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Changes the numbers"
      onPress={() => onNumbers(index)}
      radius={14}
      outerStyle={{ flex: 1 }}
      style={{
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: set.done ? 'transparent' : colors.surfaceMuted,
      }}
    >
      <DayText
        variant="label"
        maxFontSizeMultiplier={1.5}
        style={{ fontSize: 18, lineHeight: 24, fontVariant: ['tabular-nums'] }}
      >
        {text}
      </DayText>
    </Touch>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
        borderRadius: 18,
        backgroundColor: set.done
          ? colors.successSoft
          : current
            ? colors.accentSoft
            : 'transparent',
        marginTop: 3,
      }}
    >
      <DayText
        variant="label"
        accessibilityElementsHidden
        importantForAccessibility="no"
        maxFontSizeMultiplier={1.4}
        color={set.done ? 'success' : current ? 'accentStrong' : 'textSecondary'}
        style={{ width: 30, textAlign: 'center' }}
      >
        {String(index + 1)}
      </DayText>
      {last === undefined ? null : (
        <DayText
          variant="support"
          color="textSecondary"
          accessibilityLabel={
            last ? `Last time ${setSpoken(measure, last, unit)}` : 'Nothing last time'
          }
          style={{ flex: 1.15, textAlign: 'center' }}
        >
          {!last
            ? 'New'
            : column === 'load' && last.loadGrams
              ? `${shownLoad(last.loadGrams, unit)} × ${last.amount}`
              : amountText(measure, last.amount)}
        </DayText>
      )}
      {column
        ? number(
            first(column, set, unit),
            'first',
            `Set ${index + 1} ${column === 'load' ? 'weight' : 'distance'}, ${
              first(column, set, unit) === '–'
                ? 'not set'
                : `${first(column, set, unit)} ${column === 'load' ? unit : distanceUnit(unit)}`
            }`,
          )
        : null}
      {number(
        amountText(measure, set.amount),
        'amount',
        `Set ${index + 1} ${amountWord(measure)}, ${set.amount}`,
      )}
      <Touch
        accessibilityRole="checkbox"
        accessibilityLabel={`${spoken}, done`}
        accessibilityState={{ checked: set.done }}
        onPress={() => onDone(index, !set.done, spot)}
        radius={24}
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <View ref={spot} collapsable={false}>
          <Tick done={set.done} current={current} />
        </View>
      </Touch>
    </View>
  );
});

function Tick({ done, current }: { done: boolean; current: boolean }) {
  const { colors } = useTheme().daylight;
  const reduced = useReducedMotion();
  const size = useSharedValue(done ? 1 : 0);
  const before = useRef(done);
  useEffect(() => {
    if (before.current === done) return;
    before.current = done;
    size.value = withMove(done ? 1 : 0, 'soft', reduced);
  }, [done, reduced, size]);
  const fill = useAnimatedStyle(() => ({
    opacity: Math.min(1, size.value * 1.4),
    transform: [{ scale: 0.5 + 0.5 * size.value }],
  }));
  return (
    <View
      style={{
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: done ? colors.success : current ? colors.accentStrong : colors.circleRing,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.success,
          },
          fill,
        ]}
      >
        <Icon name="check" size={18} strokeWidth={3} color="onSuccess" />
      </Animated.View>
    </View>
  );
}
