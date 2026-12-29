import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import {
  DayText,
  GlassCard,
  Skeleton,
  SkeletonGroup,
  daylightSpacing,
  type DaylightIconName,
} from '@/design-system/daylight';
import { Tile, type Tone } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { ShellHeader } from './ShellHeader';
import { TabScreen } from './TabScreen';

const GAP = 12;
/** The side padding of every page. */
const SIDE = daylightSpacing.screen;
/** Up to this text size two squares fit beside each other. */
const WIDEST_PAIR_TEXT = 1.3;

/** Life: every module is a square, two in a row. A module that is switched off is not there. */
export function LifeScreen({ children }: { children: ReactNode }) {
  return (
    <TabScreen testID="life-screen" headerOrnament>
      <ShellHeader title="Life" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>{children}</View>
    </TabScreen>
  );
}

/** Half of the row, and as high as it is wide. With large text it takes the whole row. */
function useSquare() {
  const { width, fontScale } = useWindowDimensions();
  const side = Math.floor((width - 2 * SIDE - GAP) / 2);
  return fontScale > WIDEST_PAIR_TEXT
    ? { width: width - 2 * SIDE, minHeight: 120 }
    : { width: side, minHeight: side };
}

/** One module: its icon, one small picture of how it goes, its name and a line or two. */
export function LifeTile({
  icon,
  tone,
  title,
  line,
  picture,
  spoken,
  onPress,
}: {
  icon: DaylightIconName;
  tone?: Tone;
  title: string;
  line: string;
  /** Decorative: the line and `spoken` say the same. */
  picture?: ReactNode;
  spoken?: string;
  onPress: () => void;
}) {
  const square = useSquare();
  return (
    <GlassCard radius={26} style={{ width: square.width }}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={spoken ?? `${title}, ${line.replace('\n', '. ')}`}
        onPress={onPress}
        radius={26}
        style={{
          minHeight: square.minHeight,
          padding: 16,
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Tile icon={icon} tone={tone} large />
          {picture ? (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ flexShrink: 1 }}
            >
              {picture}
            </View>
          ) : null}
        </View>
        <View style={{ gap: 3 }}>
          <DayText variant="label" style={{ fontSize: 18, lineHeight: 23 }}>
            {title}
          </DayText>
          <DayText variant="support" color="textSecondary">
            {line}
          </DayText>
        </View>
      </Touch>
    </GlassCard>
  );
}

export function LifeTileLoading({ title }: { title: string }) {
  const square = useSquare();
  return (
    <SkeletonGroup accessibilityLabel={`Loading ${title}`} style={{ width: square.width }}>
      <Skeleton height={square.minHeight} radius="summary" />
    </SkeletonGroup>
  );
}

/** A number with two or three words under it, for example "4 days to go". */
export function TileNumber({ value, words }: { value: string; words: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <DayText variant="cardTitle" maxFontSizeMultiplier={1.3}>
        {value}
      </DayText>
      <DayText
        variant="support"
        color="textSecondary"
        maxFontSizeMultiplier={1.2}
        style={{ fontSize: 11, lineHeight: 14 }}
      >
        {words}
      </DayText>
    </View>
  );
}
