import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { DayText, Icon, useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import type { Tile } from '../logic/tiles';

export const FLIGHT_MS = 1_100;
export const FLIGHT_STEP_MS = 220;

/** Everything an account holds, one tile each. After a deletion they float away. */
export function GoneTiles({ tiles, flying = false }: { tiles: readonly Tile[]; flying?: boolean }) {
  const { width, fontScale } = useWindowDimensions();
  const columns = fontScale > 1.3 ? (width < 360 ? 1 : 2) : 3;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>
      {tiles.map((tile, index) => (
        <Floating key={tile.small} index={index} flying={flying} width={`${100 / columns}%`}>
          <One tile={tile} />
        </Floating>
      ))}
    </View>
  );
}

function One({ tile: { icon, big, small } }: { tile: Tile }) {
  const { colors } = useTheme().daylight;
  return (
    <View
      accessible
      accessibilityLabel={`${big} ${small}`}
      style={{
        flex: 1,
        minHeight: 104,
        padding: 10,
        gap: 3,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Icon name={icon} size={21} color="accentStrong" />
      <DayText variant="cardTitle" numberOfLines={1} adjustsFontSizeToFit>
        {big}
      </DayText>
      <DayText variant="caption" color="textSecondary" style={{ textAlign: 'center' }}>
        {small}
      </DayText>
    </View>
  );
}

function Floating({
  index,
  flying,
  width,
  children,
}: {
  index: number;
  flying: boolean;
  width: `${number}%`;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const gone = useSharedValue(0);
  useEffect(() => {
    if (!flying) return;
    gone.value = withDelay(
      reduced ? 0 : 350 + index * FLIGHT_STEP_MS,
      withTiming(1, {
        duration: reduced ? 400 : FLIGHT_MS,
        easing: Easing.inOut(Easing.cubic),
      }),
    );
  }, [flying, gone, index, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - gone.value,
    transform: reduced
      ? []
      : [
          { translateY: gone.value * -190 },
          { rotate: `${gone.value * (index % 2 ? 9 : -9)}deg` },
          { scale: 1 - gone.value * 0.25 },
        ],
  }));
  return <Animated.View style={[{ width, padding: 4 }, style]}>{children}</Animated.View>;
}
