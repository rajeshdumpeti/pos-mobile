import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

// A local length guide, deliberately not a security score or server validation.
export function PasswordProgress({ password }: { password: string }) {
  const { daylight } = useTheme();
  const length = Array.from(password).length;
  const filled = Math.min(4, Math.ceil(length / 6));
  return (
    <View style={{ gap: 8 }}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Password length guide"
        accessibilityValue={{ min: 0, max: 4, now: filled, text: 'Local length guide only' }}
        style={{ flexDirection: 'row', gap: 6 }}
      >
        {[0, 1, 2, 3].map((index) => (
          <View
            key={index}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: index < filled ? daylight.colors.accent : daylight.colors.track,
            }}
          />
        ))}
      </View>
      <DayText variant="caption" color="textSecondary">
        Choose a long, unique password. This length guide does not confirm password acceptance.
      </DayText>
    </View>
  );
}
