import { useEffect, useRef, type ReactNode, type Ref, type RefObject } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { DayPressable, DayText, GlassCard, Icon, useReducedMotion } from '@/design-system/daylight';
import { withFade, withMove } from '@/design-system/daylight/motion/animation';
import { useTheme } from '@/design-system/theme';
import { Tile, type Tone } from '@/features/workout/components/parts';
import { BodyPicture } from '@/features/workout/components/BodyPicture';
import { Touch } from '@/features/workout/components/Touch';
import type { Area } from '@/features/workout/types';
import type { DaylightIconName } from '@/design-system/daylight';
import { timeRange } from '../../presentation';
import type { PlanItem } from '../../types';
import { sunColors, type SunKind } from '../art';
import { Pill } from './Pill';

/** The one list of the day. Every row does its main thing with one tap. */
export function MyDayCard({ children }: { children: ReactNode }) {
  return (
    <GlassCard radius={24} testID="my-day" style={{ paddingVertical: 5, paddingHorizontal: 6 }}>
      {children}
    </GlassCard>
  );
}

function RowFrame({
  lifted = false,
  faded = false,
  lead,
  trailing,
  title,
  starred = false,
  tag,
  line,
  below,
  spoken,
  hint,
  onPress,
}: {
  /** The coach talks about this one now. */
  lifted?: boolean;
  faded?: boolean;
  lead: ReactNode;
  trailing?: ReactNode;
  title: string;
  /** A priority. */
  starred?: boolean;
  tag?: string;
  line: string;
  below?: ReactNode;
  spoken?: string;
  hint?: string;
  onPress?: () => void;
}) {
  const { daylight } = useTheme();
  const { colors, layered } = daylight;
  const words = (
    <View style={{ flex: 1, gap: 2, paddingVertical: 11 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <DayText
          variant="label"
          color={faded ? 'textSecondary' : 'textPrimary'}
          style={{ fontSize: 16, lineHeight: 21, flexShrink: 1 }}
        >
          {title}
        </DayText>
        {starred ? (
          <View testID="priority-star" style={{ marginLeft: -3 }}>
            <Icon name="star" size={15} color="accent" filled />
          </View>
        ) : null}
        {tag ? (
          <View
            style={{
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 9,
              backgroundColor: colors.accentSoft,
            }}
          >
            <DayText variant="tag" color="accentStrong">
              {tag}
            </DayText>
          </View>
        ) : null}
      </View>
      <DayText variant="support" color="textSecondary">
        {line}
      </DayText>
      {below}
    </View>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 64,
        gap: 8,
        paddingHorizontal: 8,
        borderRadius: 20,
        ...(lifted
          ? { backgroundColor: layered.raisedFill, ...layered.shadows.raised, marginVertical: 2 }
          : null),
      }}
    >
      {lead}
      {onPress ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={
            spoken ?? [title, starred && 'Priority', tag, line].filter(Boolean).join(', ')
          }
          accessibilityHint={hint}
          onPress={onPress}
          outerStyle={{ flex: 1 }}
          radius={14}
          style={{
            minHeight: 60,
            paddingHorizontal: 4,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          {words}
        </Touch>
      ) : (
        <View accessible style={{ flex: 1, paddingHorizontal: 4, flexDirection: 'row' }}>
          {words}
        </View>
      )}
      {trailing}
    </View>
  );
}

export function TaskRow({
  item,
  about,
  tag,
  also,
  canFinish = true,
  onToggle,
  onOpen,
}: {
  item: PlanItem;
  about: boolean;
  tag?: string;
  /** One more fact after the time, for example how long someone focused on it. */
  also?: string;
  /** False when the account may not finish tasks: the circle is only a picture. */
  canFinish?: boolean;
  onToggle: (item: PlanItem, from: RefObject<View | null>) => void;
  onOpen: (item: PlanItem) => void;
}) {
  const circle = useRef<View>(null);
  const done = Boolean(item.completed_at);
  return (
    <RowFrame
      lifted={about}
      faded={done}
      title={item.title}
      starred={item.is_priority && !done}
      tag={tag}
      line={[
        done
          ? 'Done'
          : item.scheduled_start_at
            ? timeRange(item.scheduled_start_at, item.scheduled_end_at, item.timezone)
            : 'Any time',
        also,
      ]
        .filter(Boolean)
        .join(' · ')}
      hint="Opens what you can do with it"
      onPress={() => onOpen(item)}
      lead={
        <Check
          circleRef={circle}
          done={done}
          priority={item.is_priority}
          label={`${done ? 'Not done yet' : 'Done'}: ${item.title}`}
          disabled={!canFinish}
          onPress={() => onToggle(item, circle)}
        />
      }
    />
  );
}

/** A circle that can be filled and emptied again. */
function Check({
  done,
  priority,
  label,
  disabled,
  circleRef,
  onPress,
}: {
  done: boolean;
  priority: boolean;
  label: string;
  disabled: boolean;
  circleRef: RefObject<View | null>;
  onPress: () => void;
}) {
  const { colors } = useTheme().daylight;
  const reduced = useReducedMotion();
  const fill = useSharedValue(done ? 1 : 0);
  const press = useSharedValue(1);
  useEffect(() => {
    fill.value = reduced
      ? withFade(done ? 1 : 0, 'quick', true)
      : withMove(done ? 1 : 0, 'snappy', false);
  }, [done, fill, reduced]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const inside = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: reduced ? 1 : 0.4 + 0.6 * fill.value }],
  }));
  return (
    <DayPressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: done, disabled }}
      disabled={disabled}
      onPressIn={() => {
        if (!reduced) press.value = withMove(0.86, 'snappy', false);
      }}
      onPressOut={() => {
        press.value = withMove(1, 'snappy', reduced);
      }}
      onPress={onPress}
      style={{ width: 44, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View
        ref={circleRef}
        collapsable={false}
        style={[
          {
            width: 28,
            height: 28,
            borderRadius: 14,
            borderWidth: 2,
            borderColor: done ? colors.success : priority ? colors.accentStrong : colors.circleRing,
          },
          ring,
        ]}
      >
        <Animated.View
          style={[
            {
              flex: 1,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.success,
            },
            inside,
          ]}
        >
          <Icon name="check" size={16} strokeWidth={3.2} color="onSuccess" />
        </Animated.View>
      </Animated.View>
    </DayPressable>
  );
}

/** Water, food, a workout, or a part that could not load. */
export function PartRow({
  icon,
  tone,
  title,
  line,
  about = false,
  done = false,
  progress,
  progressKind = 'water',
  onPress,
  areas,
  leadRef,
  action,
}: {
  icon: DaylightIconName;
  tone?: Tone;
  title: string;
  line: string;
  about?: boolean;
  done?: boolean;
  /** 0 to 1, in the colour this part has in the sun. The line says the same in words. */
  progress?: number;
  progressKind?: SunKind;
  onPress?: () => void;
  /** The parts of the body a workout trains, in place of the icon. */
  areas?: readonly Area[];
  /** The picture in front, so a light can leave from it. */
  leadRef?: Ref<View>;
  action?: {
    label?: string;
    spoken: string;
    icon?: DaylightIconName;
    /** Gets the button, so a light can leave from it. */
    onPress: (from: RefObject<View | null>) => void;
  };
}) {
  const button = useRef<View>(null);
  const { daylight } = useTheme();
  return (
    <RowFrame
      lifted={about}
      faded={done}
      title={title}
      tag={about ? 'NOW' : undefined}
      line={line}
      onPress={onPress}
      lead={
        <View ref={leadRef} collapsable={false} style={{ width: 44, alignItems: 'center' }}>
          {areas && !done ? (
            <BodyPicture areas={areas} size={40} />
          ) : (
            <Tile icon={done ? 'check' : icon} tone={done ? 'success' : tone} />
          )}
        </View>
      }
      below={
        progress === undefined ? undefined : (
          <View
            style={{
              marginTop: 5,
              maxWidth: 180,
              height: 6,
              borderRadius: 3,
              overflow: 'hidden',
              backgroundColor: daylight.colors.track,
            }}
          >
            <View
              style={{
                height: 6,
                borderRadius: 3,
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: sunColors[daylight.mode][progressKind],
              }}
            />
          </View>
        )
      }
      trailing={
        action ? (
          <View ref={button} collapsable={false}>
            <Pill
              label={action.label}
              spoken={action.spoken}
              icon={action.icon}
              onPress={() => action.onPress(button)}
            />
          </View>
        ) : null
      }
    />
  );
}

/** "3 from before" and other quiet lines at the end of the list. */
export function MoreRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { daylight } = useTheme();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      radius={16}
      style={{
        minHeight: 50,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        borderTopWidth: 1,
        borderTopColor: daylight.layered.divider,
      }}
    >
      <DayText variant="label" color="textSecondary" style={{ flexShrink: 1 }}>
        {label}
      </DayText>
      <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" />
    </Touch>
  );
}
