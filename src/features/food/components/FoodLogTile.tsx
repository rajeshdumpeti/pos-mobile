import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { DayPressable, DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useOptionalFood } from '../FoodContext';
import { foodRoutes } from '../routes';

/** Food in Quick Log: straight to adding, or to the goals first. Shows `soon` while Food is off. */
export function FoodLogTile({ soon }: { soon: ReactNode }) {
  const router = useRouter();
  const { colors } = useTheme().daylight;
  const food = useOptionalFood();
  if (!food?.overview) return soon;
  const ready = Boolean(food.overview.settings);
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={ready ? 'Add food' : 'Food. Set your goals first'}
      onPress={() => {
        // The Food page goes under it, so Back and Add both end there.
        router.navigate(foodRoutes.home);
        if (ready) router.navigate(foodRoutes.add);
      }}
      testID="log-tile-nutrition"
      style={({ pressed }) => ({
        width: '31.5%',
        flexGrow: 1,
        minHeight: 92,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        paddingHorizontal: 6,
        paddingVertical: 8,
        borderRadius: 22,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.accentStrong,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.successSoft,
        }}
      >
        <Icon name="meal" size={21} color="success" />
      </View>
      <DayText variant="label" style={{ textAlign: 'center' }}>
        Food
      </DayText>
      <DayText variant="caption" color="textSecondary">
        {ready ? 'Add' : 'Set goals'}
      </DayText>
    </DayPressable>
  );
}
