import type { ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { DayPressable, DayText, Icon, daylightHaptics } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { isWaterBuildEnabled } from '@/config/env';
import { useWaterDay } from '../data/useWater';
import { GLASS_COUNT, GLASS_NUMBERS } from '../types';

/** Water in Quick Log: one tap, one glass. Shows `soon` while Water is off or not loaded. */
export function WaterLogTile({ soon }: { soon: ReactNode }) {
  return isWaterBuildEnabled() ? <Tile soon={soon} /> : soon;
}

function Tile({ soon }: { soon: ReactNode }) {
  const { colors } = useTheme().daylight;
  const { glasses, count, toggle, problem } = useWaterDay();
  if (!glasses) return soon;
  const done = count === GLASS_COUNT;
  const line = problem ? 'Not saved' : done ? 'All 8 done' : `${count} of ${GLASS_COUNT}`;
  const add = () => {
    const glass = GLASS_NUMBERS.find((number) => !glasses.has(number));
    if (!glass || !toggle(glass)) return;
    daylightHaptics.lightImpact();
    AccessibilityInfo.announceForAccessibility(`${count + 1} of ${GLASS_COUNT} glasses`);
  };
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={`Add a glass of water, ${line}`}
      accessibilityState={{ disabled: done }}
      disabled={done}
      onPress={add}
      testID="log-tile-water"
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
          backgroundColor: colors.duskSoft,
        }}
      >
        <Icon name={done ? 'check' : 'drop'} size={21} color={done ? 'success' : 'textPrimary'} />
      </View>
      <DayText variant="label" style={{ textAlign: 'center' }}>
        Water
      </DayText>
      <DayText variant="caption" color={problem ? 'danger' : 'textSecondary'}>
        {line}
      </DayText>
    </DayPressable>
  );
}
