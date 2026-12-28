import type { ReactNode, Ref } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { sky } from '../art';

/** The words and buttons that stand on the sky. */
export function Title({ children, titleRef }: { children: string; titleRef?: Ref<Text> }) {
  const { type } = useTheme().daylight;
  return (
    <Text
      ref={titleRef}
      accessibilityRole="header"
      maxFontSizeMultiplier={2}
      style={[type.title, { fontSize: 25, lineHeight: 31, color: sky.white, textAlign: 'center' }]}
    >
      {children}
    </Text>
  );
}
export function Words({ children, style, ...props }: TextProps) {
  const { type } = useTheme().daylight;
  return (
    <Text {...props} style={[type.body, { color: sky.soft, textAlign: 'center' }, style]}>
      {children}
    </Text>
  );
}

/** Buttons side by side, or one below the other with very large text. */
export function Buttons({ children }: { children: ReactNode }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={{ flexDirection: fontScale > 1.25 ? 'column' : 'row', gap: 9, marginTop: 16 }}>
      {children}
    </View>
  );
}
export function SkyButton({
  label,
  spoken,
  main = false,
  disabled = false,
  busy = false,
  onPress,
}: {
  label: string;
  spoken?: string;
  main?: boolean;
  disabled?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const { type } = useTheme().daylight;
  const { fontScale } = useWindowDimensions();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityState={{ busy }}
      disabled={disabled || busy}
      onPress={onPress}
      radius={27}
      glow={main ? 'dark' : 'light'}
      outerStyle={fontScale > 1.25 ? undefined : { flexGrow: main ? 1.4 : 1, flexShrink: 1 }}
      style={{
        minHeight: 54,
        paddingVertical: 8,
        paddingHorizontal: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: main ? sky.accent : sky.glass,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={[type.button, { color: main ? sky.ink : sky.white, textAlign: 'center' }]}>
        {busy ? 'One moment' : label}
      </Text>
    </Touch>
  );
}

/** One of a few quick choices. */
export function Choice({
  label,
  spoken,
  selected,
  onPress,
}: {
  label: string;
  spoken?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { type } = useTheme().daylight;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      radius={22}
      glow={selected ? 'dark' : 'light'}
      style={{
        minHeight: 44,
        minWidth: 58,
        maxWidth: 240,
        paddingHorizontal: 15,
        paddingVertical: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? sky.white : sky.glass,
      }}
    >
      <Text
        numberOfLines={1}
        style={[type.label, { fontSize: 15, color: selected ? sky.ink : sky.white }]}
      >
        {label}
      </Text>
    </Touch>
  );
}
/** A row that can be pushed sideways, up to the edges of the screen. */
export function SideRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -20, marginTop: 12 }}
      contentContainerStyle={{
        gap: 7,
        paddingHorizontal: 20,
        flexGrow: 1,
        justifyContent: 'center',
      }}
    >
      {children}
    </ScrollView>
  );
}

export function SkyField({ label, ...props }: TextInputProps & { label: string }) {
  const { type } = useTheme().daylight;
  return (
    <TextInput
      {...props}
      accessibilityLabel={`${label} You can leave it empty.`}
      placeholder={label}
      placeholderTextColor={sky.soft}
      selectionColor={sky.white}
      returnKeyType="done"
      submitBehavior="blurAndSubmit"
      maxLength={200}
      maxFontSizeMultiplier={1.6}
      style={[
        type.label,
        {
          minHeight: 52,
          fontSize: 17,
          lineHeight: undefined,
          paddingHorizontal: 20,
          paddingVertical: 10,
          borderRadius: 26,
          borderWidth: 1.5,
          borderColor: sky.fieldEdge,
          backgroundColor: sky.field,
          color: sky.white,
          textAlign: 'center',
        },
      ]}
    />
  );
}
