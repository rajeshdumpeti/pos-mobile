import { View } from 'react-native';
import { DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { amountLabel, gramsOf, quantityLabel, stepped } from '../logic/numbers';
import type { FoodPortion } from '../types';

/** − n + in one row. The number in the middle opens the exact amount. */
export function AmountStep({
  portion,
  onChange,
  onOpen,
}: {
  portion: FoodPortion;
  /** Zero means: take it away. */
  onChange: (quantityMilli: number) => void;
  onOpen: () => void;
}) {
  const { colors } = useTheme().daylight;
  const button = (by: 1 | -1) => (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={`${by === 1 ? 'More' : 'Less'} ${portion.name}`}
      onPress={() =>
        onChange(
          stepped(
            {
              quantityMilli: portion.quantity_milli,
              inGrams: portion.is_in_grams,
              unitMilligrams: portion.unit_milligrams,
            },
            by,
          ),
        )
      }
      radius={20}
      hitSlop={{ top: 2, bottom: 2 }}
      style={{ width: 40, height: 42, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={by === 1 ? 'plus' : 'minus'} size={17} strokeWidth={2.2} />
    </Touch>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 21,
        backgroundColor: colors.surfaceMuted,
      }}
    >
      {button(-1)}
      <Touch
        accessibilityRole="button"
        accessibilityLabel={`${amountLabel(portion)} ${portion.name}. Type the amount`}
        onPress={onOpen}
        radius={12}
        style={{ minWidth: 26, height: 42, alignItems: 'center', justifyContent: 'center' }}
      >
        <DayText
          variant="label"
          maxFontSizeMultiplier={1.3}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {portion.is_in_grams ? `${gramsOf(portion)}g` : quantityLabel(portion.quantity_milli)}
        </DayText>
      </Touch>
      {button(1)}
    </View>
  );
}
