import { View } from 'react-native';
import { Chip, DayText, TextField } from '@/design-system/daylight';
import { goalKeys, goalRules, LABEL_CALORIES, LABEL_FIBER, type GoalKey } from '../logic/goals';

export type GoalTexts = Record<GoalKey, string>;

/** Three numbers. POS offers one for each, and only a tap uses it. */
export function GoalFields({
  texts,
  problems,
  protein,
  onChange,
}: {
  texts: GoalTexts;
  problems: Partial<Record<GoalKey, string>>;
  /** A general estimate from "About you", when the weight is there. */
  protein?: number;
  onChange: (key: GoalKey, text: string) => void;
}) {
  const offers: Record<GoalKey, { value?: number; hint: string }> = {
    calories: {
      value: LABEL_CALORIES,
      hint: 'No idea? 2,000 is the example on US food labels.',
    },
    protein: {
      value: protein,
      hint: protein
        ? 'A general estimate from your weight.'
        : 'Ask your doctor or dietitian if you are not sure.',
    },
    fiber: { value: LABEL_FIBER, hint: 'The daily value on US food labels.' },
  };
  return (
    <>
      {goalKeys.map((key) => {
        const { value, hint } = offers[key];
        const { unit } = goalRules[key];
        const name = key.charAt(0).toUpperCase() + key.slice(1);
        return (
          <View key={key} style={{ gap: 8 }}>
            <TextField
              label={`${name}, ${unit} a day`}
              placeholder="Your goal"
              formField
              keyboardType="number-pad"
              value={texts[key]}
              maxLength={5}
              hint={hint}
              error={problems[key]}
              onChangeText={(text) => onChange(key, text)}
            />
            {value !== undefined && texts[key] !== String(value) ? (
              <View style={{ flexDirection: 'row' }}>
                <Chip
                  label={`Use ${value.toLocaleString('en-US')} ${unit}`}
                  accessibilityLabel={`Use ${value} for ${key}`}
                  onPress={() => onChange(key, String(value))}
                />
              </View>
            ) : null}
          </View>
        );
      })}
      <DayText variant="support" color="textSecondary">
        Carbs: POS shows the amount. No goal needed.
      </DayText>
    </>
  );
}
