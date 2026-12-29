import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import {
  DayText,
  Icon,
  type DaylightColorToken,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';

/** The words and buttons of the Focus stage. The stage is always dark, so they read the dark theme. */
export function Title({ children }: { children: string }) {
  return (
    <DayText
      variant="title"
      accessibilityRole="header"
      style={{ fontSize: 24, lineHeight: 30, textAlign: 'center' }}
    >
      {children}
    </DayText>
  );
}
export function Words({ children, style, ...props }: TextProps) {
  return (
    <DayText
      {...props}
      color="textSecondary"
      style={[{ fontSize: 16, textAlign: 'center' }, style]}
    >
      {children}
    </DayText>
  );
}

const LARGE_TEXT = 1.3;
/** Two buttons side by side, or one below the other with very large text. */
export function Pair({ children }: { children: ReactNode }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={{ flexDirection: fontScale > LARGE_TEXT ? 'column' : 'row', gap: 10 }}>
      {children}
    </View>
  );
}

export function StageButton({
  label,
  spoken,
  main = false,
  disabled = false,
  busy = false,
  onPress,
}: {
  label: string;
  spoken?: string;
  /** The orange one. At most one on the page. */
  main?: boolean;
  disabled?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const { fontScale } = useWindowDimensions();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityState={{ busy }}
      disabled={disabled || busy}
      onPress={onPress}
      radius={32}
      glow={main ? 'dark' : 'light'}
      outerStyle={fontScale > LARGE_TEXT ? undefined : { flexGrow: 1, flexShrink: 1 }}
      style={{
        minHeight: 64,
        paddingVertical: 10,
        paddingHorizontal: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: main ? colors.accent : daylight.layered.cardBorder,
        backgroundColor: main ? colors.accent : colors.surface,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <DayText
        variant="button"
        color={main ? 'onAccent' : 'textPrimary'}
        style={{ fontSize: 18, lineHeight: 23, textAlign: 'center' }}
      >
        {busy ? 'One moment' : label}
      </DayText>
    </Touch>
  );
}

/** A round button with an icon, 48 points. */
export function RoundTouch({
  icon,
  label,
  color = 'textPrimary',
  onPress,
}: {
  icon: DaylightIconName | 'minus';
  label: string;
  color?: DaylightColorToken;
  onPress: () => void;
}) {
  const { daylight } = useTheme();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      radius={24}
      glow="light"
      style={{
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: daylight.layered.cardBorder,
        backgroundColor: daylight.colors.surface,
      }}
    >
      {icon === 'minus' ? (
        <View
          style={{
            width: 14,
            height: 2.4,
            borderRadius: 2,
            backgroundColor: daylight.colors[color],
          }}
        />
      ) : (
        <Icon name={icon} size={21} strokeWidth={2.2} color={color} />
      )}
    </Touch>
  );
}

/** A small offer under the buttons. */
export function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 16,
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <DayText variant="label" style={{ textAlign: 'center', textDecorationLine: 'underline' }}>
        {label}
      </DayText>
    </Pressable>
  );
}

export function StageField({ label, ...props }: TextInputProps & { label: string }) {
  const { daylight } = useTheme();
  const { colors, type } = daylight;
  return (
    <TextInput
      {...props}
      accessibilityLabel={`${label} You can leave it empty.`}
      placeholder={label}
      placeholderTextColor={colors.textSecondary}
      selectionColor={colors.accent}
      keyboardAppearance="dark"
      returnKeyType="done"
      submitBehavior="blurAndSubmit"
      maxLength={200}
      maxFontSizeMultiplier={1.6}
      style={[
        type.label,
        {
          minHeight: 54,
          fontSize: 17,
          lineHeight: undefined,
          paddingHorizontal: 20,
          paddingVertical: 10,
          borderRadius: 27,
          borderWidth: 1,
          borderColor: colors.fieldBorder,
          backgroundColor: colors.surface,
          color: colors.textPrimary,
          textAlign: 'center',
        },
      ]}
    />
  );
}

/** Today's tasks and words from before, one tap away while someone writes. */
export function Suggestions({
  titles,
  chosen,
  onChoose,
}: {
  titles: readonly string[];
  chosen: string;
  onChoose: (title: string) => void;
}) {
  const { colors } = useTheme().daylight;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -20 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
    >
      {titles.map((title) => {
        const selected = title === chosen;
        return (
          <Touch
            key={title}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityState={{ selected }}
            onPress={() => onChoose(selected ? '' : title)}
            radius={22}
            glow="light"
            style={{
              minHeight: 44,
              maxWidth: 240,
              paddingHorizontal: 16,
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: selected ? colors.accent : colors.border,
              backgroundColor: selected ? colors.accentSoft : colors.surface,
            }}
          >
            <DayText variant="label" numberOfLines={1}>
              {title}
            </DayText>
          </Touch>
        );
      })}
    </ScrollView>
  );
}
