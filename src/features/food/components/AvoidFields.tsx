import { View } from 'react-native';
import { Chip, DayText } from '@/design-system/daylight';
import type { Avoided } from '../types';

const foods: readonly (readonly [Avoided, string])[] = [
  ['meat', 'All meat'],
  ['beef', 'Beef'],
  ['pork', 'Pork'],
  ['fish', 'Fish'],
  ['eggs', 'Eggs'],
  ['dairy', 'Dairy'],
  ['nuts', 'Nuts'],
  ['gluten', 'Gluten'],
];

/** What the Coach never suggests. */
export function AvoidFields({
  avoided,
  onChange,
}: {
  avoided: readonly Avoided[];
  onChange: (next: Avoided[]) => void;
}) {
  return (
    <>
      <View style={{ gap: 2 }}>
        <DayText variant="label" accessibilityRole="header">
          What do you not eat?
        </DayText>
        <DayText variant="support" color="textSecondary">
          Then the Coach does not suggest it. This is no allergy check.
        </DayText>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {foods.map(([key, label]) => (
          <Chip
            key={key}
            role="checkbox"
            label={label}
            selected={avoided.includes(key)}
            onPress={() =>
              onChange(
                avoided.includes(key) ? avoided.filter((one) => one !== key) : [...avoided, key],
              )
            }
          />
        ))}
      </View>
    </>
  );
}
