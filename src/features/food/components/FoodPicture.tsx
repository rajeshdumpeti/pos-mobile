import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { useTheme } from '@/design-system/theme';
import { artFor, pictureKey } from './art';

function Marks({ picture }: { picture: string }) {
  return artFor(picture).marks.flatMap((mark, index) =>
    'path' in mark ? (
      <Path
        key={index}
        d={mark.path}
        stroke={mark.color}
        strokeWidth={mark.width}
        strokeLinecap="round"
        fill="none"
      />
    ) : (
      mark.dots.map(([x, y]) => (
        <Circle key={`${index}-${x}-${y}`} cx={x} cy={y} r={mark.radius} fill={mark.color} />
      ))
    ),
  );
}

/** A round picture of one food. Decorative: the name is always next to it. */
export function FoodPicture({ picture, size = 38 }: { picture: string; size?: number }) {
  const { colors } = useTheme().daylight;
  const round = useId();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size + 4,
        height: size + 4,
        borderRadius: size,
        borderWidth: 2,
        borderColor: colors.track,
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 44 44">
        <Defs>
          <ClipPath id={round}>
            <Circle cx={22} cy={22} r={22} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${round})`}>
          <Rect width={44} height={44} fill={artFor(picture).fill} />
          <Marks picture={picture} />
        </G>
      </Svg>
    </View>
  );
}

/** The textures a plate needs, once each. The name keeps two plates apart. */
export function Textures({ name, pictures }: { name: string; pictures: readonly string[] }) {
  return (
    <Defs>
      {[...new Set(pictures.map(pictureKey))].map((picture) => (
        <Pattern
          key={picture}
          id={`${name}-${picture}`}
          width={44}
          height={44}
          patternUnits="userSpaceOnUse"
        >
          <Rect width={44} height={44} fill={artFor(picture).fill} />
          <Marks picture={picture} />
        </Pattern>
      ))}
    </Defs>
  );
}
export const textureOf = (name: string, picture: string) => `url(#${name}-${pictureKey(picture)})`;
