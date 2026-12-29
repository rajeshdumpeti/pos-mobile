import { View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { DayText, Icon, useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { APP_NAME } from '@/config/appName';
import { clockLabel } from '@/features/workout/data/reminderChoice';
import type { KindState } from '../data/useKinds';

const examples = { tasks: '09:15', water: '14:00', focus: '10:25' } as const;
const timeOf = (kind: KindState) =>
  kind.time ?? examples[kind.id as keyof typeof examples] ?? examples.tasks;

/**
 * A small lock screen: what others see when a message comes. It shows the kind that was touched
 * last, with an example, never with real content.
 */
export function LockScreen({
  kind,
  live,
  hideNames,
}: {
  kind: KindState;
  live: boolean;
  hideNames: boolean;
}) {
  const { colors } = useTheme().daylight;
  const reduced = useReducedMotion();
  const shown = live && kind.on;
  const title = hideNames ? APP_NAME : kind.title;
  const body = hideNames ? kind.hidden : kind.body;
  const quiet = live ? `${kind.label}: no message will come` : `${APP_NAME} stays quiet`;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Your lock screen. ${shown ? `Example: ${title}. ${body}` : quiet}`}
      style={{
        minHeight: 206,
        padding: 16,
        paddingTop: 18,
        gap: 14,
        borderRadius: 28,
        borderWidth: 1,
        borderColor: colors.coachBorder,
        backgroundColor: colors.coach,
        justifyContent: 'space-between',
      }}
    >
      <View style={{ alignItems: 'center' }}>
        <DayText variant="support" style={{ color: colors.coachTextSecondary }}>
          Your lock screen
        </DayText>
        <DayText
          variant="metric"
          maxFontSizeMultiplier={1.3}
          style={{ color: colors.coachText, fontSize: 44, lineHeight: 52 }}
        >
          {clockLabel(timeOf(kind)).replace(/\s?[AP]M$/i, '')}
        </DayText>
      </View>
      <Animated.View
        // A new message slides in for every change, as on the phone.
        key={`${kind.id}-${shown}-${hideNames}-${kind.time}`}
        entering={reduced ? undefined : FadeInUp.duration(420)}
        style={
          shown
            ? {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 11,
                padding: 12,
                borderRadius: 20,
                backgroundColor: colors.surface,
              }
            : { alignItems: 'center', paddingVertical: 18 }
        }
      >
        {shown ? (
          <>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.accent,
              }}
            >
              <Icon name="sunrise" size={22} color="onAccent" />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <DayText variant="label">{title}</DayText>
              <DayText variant="support" color="textSecondary">
                {body}
              </DayText>
            </View>
            <DayText variant="caption" color="textSecondary">
              now
            </DayText>
          </>
        ) : (
          <DayText style={{ color: colors.coachTextSecondary, textAlign: 'center' }}>
            {quiet}
          </DayText>
        )}
      </Animated.View>
    </View>
  );
}
