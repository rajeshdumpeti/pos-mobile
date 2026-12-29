import { useEffect, useRef } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { DayText, Icon, useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { kindOf, kinds, type Kind } from '../logic/kinds';
import { MINUTE, breakFor } from '../logic/timer';

const GAP = 10;
const SIDE = 20;
const timeLine = ({ minutes }: Kind) =>
  `${minutes < 120 ? `${minutes} min` : `${minutes / 60} hours`}, ${breakFor(minutes) / MINUTE} min break`;

/** The five kinds of focus, side by side. Own minutes light up the kind they belong to. */
export function KindCards({
  minutes,
  onChoose,
}: {
  minutes: number;
  onChoose: (minutes: number) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const list = useRef<ScrollView>(null);
  const card = Math.min(width - 2 * SIDE, 168 * Math.min(1.5, Math.max(1, fontScale)));
  const index = kinds.indexOf(kindOf(minutes));
  const shown = useRef(false);
  useEffect(() => {
    list.current?.scrollTo({
      x: Math.max(0, SIDE + index * (card + GAP) - (width - card) / 2),
      animated: shown.current && !reduced,
    });
    shown.current = true;
  }, [card, index, reduced, width]);
  return (
    <ScrollView
      ref={list}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityRole="radiogroup"
      accessibilityLabel="Kind of focus"
      style={{ flexGrow: 0, marginHorizontal: -SIDE }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: SIDE }}
      contentOffset={{ x: Math.max(0, SIDE + index * (card + GAP) - (width - card) / 2), y: 0 }}
    >
      {kinds.map((kind, position) => (
        <Card
          key={kind.id}
          kind={kind}
          width={card}
          chosen={position === index}
          onPress={() => onChoose(kind.minutes)}
        />
      ))}
    </ScrollView>
  );
}

function Card({
  kind,
  width,
  chosen,
  onPress,
}: {
  kind: Kind;
  width: number;
  chosen: boolean;
  onPress: () => void;
}) {
  const { daylight } = useTheme();
  const { colors, layered } = daylight;
  return (
    <Touch
      accessibilityRole="radio"
      accessibilityLabel={`${kind.name}, ${timeLine(kind)}. ${kind.about}`}
      accessibilityState={{ checked: chosen }}
      onPress={onPress}
      radius={22}
      glow="light"
      style={{
        width,
        flexGrow: 1,
        minHeight: 136,
        padding: 14,
        gap: 2,
        borderWidth: 1.5,
        borderColor: chosen ? colors.accent : layered.cardBorder,
        backgroundColor: chosen ? colors.accentSoft : colors.surface,
      }}
    >
      <View style={{ marginBottom: 5 }}>
        <Icon name={kind.icon} size={23} color={chosen ? 'accentStrong' : 'textSecondary'} />
      </View>
      <DayText variant="heading" style={{ fontSize: 17, lineHeight: 22 }}>
        {kind.name}
      </DayText>
      <DayText variant="caption" color="accentStrong">
        {timeLine(kind)}
      </DayText>
      <DayText variant="support" color="textSecondary" style={{ marginTop: 3 }}>
        {kind.about}
      </DayText>
    </Touch>
  );
}
