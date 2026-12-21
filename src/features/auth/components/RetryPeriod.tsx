import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

export function RetryPeriod() {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        gap: 8,
        padding: 20,
        borderRadius: daylight.radii.card,
        borderWidth: 1,
        borderColor: daylight.colors.border,
        backgroundColor: daylight.colors.surface,
      }}
    >
      <DayText variant="label">Retry period</DayText>
      <DayText accessibilityLabel="Retry time unavailable" variant="metric" color="accentStrong">
        — : —
      </DayText>
      <DayText variant="caption" color="textSecondary">
        Please wait before trying again.
      </DayText>
    </View>
  );
}
