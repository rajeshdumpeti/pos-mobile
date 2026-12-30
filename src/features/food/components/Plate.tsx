import { useId } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/design-system/theme';
import { piecesOf, wedge, type Slice } from '../logic/plate';
import { Textures, textureOf } from './FoodPicture';

/** A plate that fills with what was eaten. The numbers next to it say the same in words. */
export function Plate({
  slices,
  goal,
  size = 84,
}: {
  slices: readonly Slice[];
  goal?: number;
  size?: number;
}) {
  const { colors } = useTheme().daylight;
  const name = useId();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Textures name={name} pictures={slices.map((slice) => slice.picture)} />
      <Circle cx={60} cy={60} r={58} fill={colors.surface} stroke={colors.track} strokeWidth={2} />
      <Circle cx={60} cy={60} r={47} fill={colors.surfaceMuted} />
      {piecesOf(slices, goal).map((piece) => (
        <Path
          key={piece.id}
          d={wedge(piece.from, piece.to, 46)}
          fill={textureOf(name, piece.picture)}
          stroke={colors.surface}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
