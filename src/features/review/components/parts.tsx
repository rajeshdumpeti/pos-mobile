import { useId, type ReactNode, type Ref } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { DayText, GlassCard, Icon, type DaylightIconName } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { STAGE_GLOW, calmStage } from '@/features/today/board/art';
import { Touch } from '@/features/workout/components/Touch';
import type { Line } from '../logic/line';

/** The coach in one line. */
export function CoachLine({ line, onPress }: { line: Line; onPress: () => void }) {
  const { daylight } = useTheme();
  const { colors, layered } = daylight;
  return (
    <View
      testID="review-coach"
      style={{
        borderRadius: 26,
        backgroundColor: line.calm ? calmStage.gradient[1] : layered.coachGradient[1],
        ...layered.shadows.coach,
      }}
    >
      <CoachLight calm={line.calm} radius={26} />
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 14,
          paddingLeft: 18,
          paddingRight: 14,
        }}
      >
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 120, gap: 1 }}>
          <DayText variant="support" color="coachTextSecondary">
            {line.small}
          </DayText>
          <DayText
            variant="title"
            color="coachText"
            accessibilityRole="header"
            style={{ fontSize: 21, lineHeight: 27 }}
          >
            {line.title}
          </DayText>
        </View>
        {line.button ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={line.button.spoken}
            onPress={onPress}
            radius={27}
            style={{
              minHeight: 54,
              paddingHorizontal: 20,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.accent,
            }}
          >
            <DayText variant="button" color="onAccent">
              {line.button.label}
            </DayText>
          </Touch>
        ) : null}
      </View>
    </View>
  );
}

/** The dark coach surface with its light in the corner. Also behind the four pictures. */
export function CoachLight({ calm = false, radius = 0 }: { calm?: boolean; radius?: number }) {
  const { colors, layered } = useTheme().daylight;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [top, bottom] = calm ? calmStage.gradient : layered.coachGradient;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    >
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${id}fill`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset={0} stopColor={top} />
            <Stop offset={1} stopColor={bottom} />
          </LinearGradient>
          <RadialGradient id={`${id}glow`} cx="100%" cy="0%" rx="80%" ry="80%" fx="100%" fy="0%">
            <Stop
              offset={0}
              stopColor={calm ? calmStage.glow : colors.accent}
              stopOpacity={STAGE_GLOW}
            />
            <Stop offset={1} stopColor={calm ? calmStage.glow : colors.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}fill)`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}glow)`} />
      </Svg>
    </View>
  );
}

/** One card of the board: a picture, a number and a few words. */
export function Tile({
  title,
  number,
  line,
  children,
  onPress,
  spoken,
  tileRef,
}: {
  title: string;
  number?: string;
  line?: string;
  children: ReactNode;
  onPress?: () => void;
  /** The whole fact in words. The picture itself is hidden from screen readers. */
  spoken: string;
  tileRef?: Ref<View>;
}) {
  const body = (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
        <DayText variant="label" color="textSecondary" style={{ flexShrink: 1 }}>
          {title}
        </DayText>
        {onPress ? <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" /> : null}
      </View>
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 10,
          minHeight: 116,
        }}
      >
        {children}
      </View>
      {number ? (
        <View>
          <DayText variant="title" numberOfLines={1} style={{ fontSize: 22, lineHeight: 27 }}>
            {number}
          </DayText>
          {line ? (
            <DayText variant="support" color="textSecondary" numberOfLines={1}>
              {line}
            </DayText>
          ) : null}
        </View>
      ) : null}
    </>
  );
  const box: ViewStyle = { flexGrow: 1, paddingHorizontal: 15, paddingVertical: 14 };
  return (
    <GlassCard radius={26} style={{ flex: 1, minHeight: 190 }}>
      {onPress ? (
        <Touch
          pressableRef={tileRef}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${spoken}`}
          onPress={onPress}
          radius={26}
          outerStyle={{ flexGrow: 1 }}
          style={box}
        >
          {body}
        </Touch>
      ) : (
        <View accessible accessibilityLabel={`${title}. ${spoken}`} style={box}>
          {body}
        </View>
      )}
    </GlassCard>
  );
}

/** A choice you tap once. */
export function Choice({
  label,
  selected = false,
  icon,
  onPress,
  disabled,
  spoken,
  role = 'button',
  onDark = false,
}: {
  label: string;
  selected?: boolean;
  icon?: DaylightIconName;
  onPress: () => void;
  disabled?: boolean;
  spoken?: string;
  role?: 'button' | 'radio';
  /** On the dark pictures. */
  onDark?: boolean;
}) {
  const { colors } = useTheme().daylight;
  const color = selected ? 'onInk' : 'textPrimary';
  return (
    <Touch
      accessibilityRole={role}
      accessibilityLabel={spoken ?? label}
      accessibilityState={role === 'radio' ? { checked: selected } : { selected }}
      disabled={disabled}
      onPress={onPress}
      radius={23}
      glow={selected !== onDark ? 'light' : 'dark'}
      style={{
        minHeight: 46,
        paddingHorizontal: 16,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: onDark ? 0 : 1,
        borderColor: selected ? colors.ink : colors.border,
        backgroundColor: selected ? colors.ink : onDark ? 'rgba(255,255,255,0.13)' : colors.surface,
      }}
    >
      {icon ? <Icon name={icon} size={17} strokeWidth={2.1} color={color} /> : null}
      <DayText variant="label" color={color} style={{ flexShrink: 1 }}>
        {label}
      </DayText>
    </Touch>
  );
}
export const Choices = ({ children, center }: { children: ReactNode; center?: boolean }) => (
  <View
    style={{
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: center ? 'center' : 'flex-start',
    }}
  >
    {children}
  </View>
);
