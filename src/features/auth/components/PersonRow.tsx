import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

/** Who Google says it is. */
export function PersonRow({ name, email }: { name?: string; email: string }) {
  const { colors } = useTheme().daylight;
  return (
    <View
      accessible
      accessibilityLabel={name ? `${name}, ${email}` : email}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.accentSoft,
        }}
      >
        <DayText variant="label" color="accentStrong" maxFontSizeMultiplier={1.2}>
          {Array.from(name ?? email)[0]?.toUpperCase()}
        </DayText>
      </View>
      <View style={{ flex: 1 }}>
        {name ? <DayText variant="label">{name}</DayText> : null}
        <DayText variant="caption" color="textSecondary">
          {email}
        </DayText>
      </View>
    </View>
  );
}
