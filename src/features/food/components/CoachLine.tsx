import { useState } from 'react';
import { View } from 'react-native';
import { DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import type { FoodCoach } from '../logic/coach';
import { valueOf, wholeNumber } from '../logic/numbers';
import type { Food } from '../types';
import { FoodPicture } from './FoodPicture';

/** The Coach in one line: what is left, two ideas at most, and why when you ask. */
export function CoachLine({ coach, onIdea }: { coach: FoodCoach; onIdea: (food: Food) => void }) {
  const { daylight } = useTheme();
  const { colors, layered } = daylight;
  const [why, setWhy] = useState(false);
  return (
    <View
      style={{
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.coachBorder,
        backgroundColor: colors.coach,
        ...layered.shadows.coach,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="sun" size={20} color="accent" />
        <DayText variant="label" color="coachText" style={{ flex: 1 }}>
          {coach.line}
        </DayText>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={why ? 'Hide why' : 'Why?'}
          accessibilityState={{ expanded: why }}
          onPress={() => setWhy(!why)}
          radius={16}
          glow="light"
          style={{ minHeight: 44, minWidth: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <DayText variant="link" color="coachTextSecondary">
            {why ? 'Hide' : 'Why?'}
          </DayText>
        </Touch>
      </View>
      {why ? (
        <DayText variant="support" color="coachTextSecondary" accessibilityLiveRegion="polite">
          {coach.why}
        </DayText>
      ) : null}
      {coach.ideas.length && coach.about ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {coach.ideas.map((food) => {
            const grams = wholeNumber(
              valueOf({ nutrients: food.nutrients, quantity_milli: 1000 }, coach.about!) ?? 0,
            );
            return (
              <Touch
                key={food.reference}
                accessibilityRole="button"
                accessibilityLabel={`${food.name}, ${grams} grams ${coach.about}. Choose it`}
                onPress={() => onIdea(food)}
                radius={18}
                glow="light"
                outerStyle={{ flexGrow: 1, flexBasis: 130 }}
                style={{
                  minHeight: 50,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 9,
                  paddingVertical: 6,
                  paddingHorizontal: 10,
                  backgroundColor: 'rgba(255,255,255,0.13)',
                }}
              >
                <FoodPicture picture={food.picture} size={26} />
                <View style={{ flex: 1 }}>
                  <DayText variant="link" color="coachText">
                    {food.name}
                  </DayText>
                  <DayText variant="caption" color="coachTextSecondary">
                    {`${grams} g`}
                  </DayText>
                </View>
              </Touch>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
