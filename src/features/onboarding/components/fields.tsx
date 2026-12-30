import { View, useWindowDimensions } from 'react-native';
import {
  DayText,
  GlassCard,
  Icon,
  SegmentedControl,
  daylightSpacing,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Tile } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import {
  DAY,
  activityLevels,
  activityWords,
  ageFrom,
  ageScale,
  birthYearFor,
  goalWords,
  heightFrom,
  heightLabel,
  heightScale,
  heightTo,
  mainGoals,
  minuteLabel,
  partWords,
  sleepOnSlider,
  sleepScale,
  wakeScale,
  weightFrom,
  weightLabel,
  weightScale,
  weightTo,
} from '../logic/about';
import type { AboutYou, AboutYouChange, AppPart, UnitSystem } from '../types';
import { Slide } from './Slide';

type FieldProps = { about: Partial<AboutYou>; onChange: (change: AboutYouChange) => void };

/** Height, weight and age. Used in onboarding and in Profile. */
export function BodyFields({ about, unit, onChange }: FieldProps & { unit: UnitSystem }) {
  const now = new Date();
  const { height_mm: height, weight_grams: weight, birth_year: year } = about;
  return (
    <View style={{ gap: 22 }}>
      <Slide
        label="Height"
        scale={heightScale[unit]}
        value={height == null ? null : heightFrom(height, unit)}
        words={(value) => heightLabel(value, unit)}
        onChange={(value) => onChange({ height_mm: heightTo(value, unit) })}
      />
      <Slide
        label="Weight"
        scale={weightScale[unit]}
        value={weight == null ? null : weightFrom(weight, unit)}
        words={(value) => weightLabel(value, unit)}
        onChange={(value) => onChange({ weight_grams: weightTo(value, unit) })}
      />
      <Slide
        label="Age"
        scale={ageScale}
        value={year == null ? null : ageFrom(year, now)}
        words={String}
        onChange={(value) => onChange({ birth_year: birthYearFor(value, now) })}
      />
    </View>
  );
}

export function UnitChoice({
  unit,
  onChange,
}: {
  unit: UnitSystem;
  onChange: (unit: UnitSystem) => void;
}) {
  return (
    <SegmentedControl
      options={[
        { key: 'imperial', label: 'Pounds, feet' },
        { key: 'metric', label: 'Kilograms, cm' },
      ]}
      selectedKey={unit}
      onSelect={onChange}
    />
  );
}

export function GoalFields({ about, onChange }: FieldProps) {
  const { colors } = useTheme().daylight;
  return (
    <View style={{ gap: 18 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Your goal" style={{ gap: 10 }}>
        {mainGoals.map((goal) => {
          const { label, icon } = goalWords[goal];
          const chosen = about.main_goal === goal;
          return (
            <GlassCard key={goal} radius={22}>
              <Touch
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: chosen }}
                onPress={() => onChange({ main_goal: goal })}
                radius={22}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 62,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderWidth: 2,
                  borderColor: chosen ? colors.accent : 'transparent',
                }}
              >
                <Tile icon={icon} />
                <DayText variant="label" style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
                  {label}
                </DayText>
                {chosen ? <Icon name="checkCircle" size={22} color="success" /> : null}
              </Touch>
            </GlassCard>
          );
        })}
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="How active are you?"
        style={{ gap: 10 }}
      >
        <DayText variant="heading">How active are you?</DayText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {activityLevels.map((level) => {
            const chosen = about.activity_level === level;
            return (
              <Touch
                key={level}
                accessibilityRole="radio"
                accessibilityLabel={activityWords[level]}
                accessibilityState={{ checked: chosen }}
                onPress={() => onChange({ activity_level: level })}
                radius={22}
                style={{
                  minHeight: 44,
                  paddingHorizontal: 15,
                  paddingVertical: 8,
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: chosen ? colors.accent : colors.border,
                  backgroundColor: colors.surface,
                }}
              >
                <DayText variant="label">{activityWords[level]}</DayText>
              </Touch>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export function HoursFields({ about, onChange }: FieldProps) {
  const { wake_minute: wake, sleep_minute: sleep } = about;
  return (
    <View style={{ gap: 22 }}>
      <Slide
        label="I wake up"
        scale={wakeScale}
        value={wake ?? null}
        words={minuteLabel}
        onChange={(value) => onChange({ wake_minute: value })}
      />
      <Slide
        label="I go to sleep"
        scale={sleepScale}
        value={sleep == null ? null : sleepOnSlider(sleep)}
        words={minuteLabel}
        onChange={(value) => onChange({ sleep_minute: value % DAY })}
      />
    </View>
  );
}

/** Squares, as in Life. More than one can be picked. */
export function PartPicker({
  parts,
  chosen,
  onChange,
}: {
  parts: readonly AppPart[];
  chosen: readonly AppPart[];
  onChange: (parts: AppPart[]) => void;
}) {
  const { colors } = useTheme().daylight;
  const { width, fontScale } = useWindowDimensions();
  const whole = Math.min(width, 520) - 2 * daylightSpacing.screen;
  const half = Math.floor((whole - 12) / 2);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {parts.map((part, index) => {
        const { label, line, icon, tone } = partWords[part];
        const on = chosen.includes(part);
        const wide = index === parts.length - 1 && parts.length % 2 === 1;
        return (
          <GlassCard
            key={part}
            radius={24}
            // The style of the card's content decides its width.
            style={{ width: wide || fontScale > 1.3 ? whole : half }}
          >
            <Touch
              accessibilityRole="checkbox"
              accessibilityLabel={`${label}, ${line}`}
              accessibilityState={{ checked: on }}
              onPress={() =>
                onChange(on ? chosen.filter((one) => one !== part) : [...chosen, part])
              }
              radius={24}
              style={{
                minHeight: wide ? 84 : 136,
                padding: 16,
                gap: 10,
                borderWidth: 2,
                borderColor: on ? colors.accent : 'transparent',
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Tile icon={icon} tone={tone} large />
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    borderWidth: on ? 0 : 2,
                    borderColor: colors.circleRing,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.success : 'transparent',
                  }}
                >
                  {on ? <Icon name="check" size={15} strokeWidth={2.6} color="onSuccess" /> : null}
                </View>
              </View>
              <View style={{ gap: 2 }}>
                <DayText variant="label" style={{ fontSize: 17, lineHeight: 22 }}>
                  {label}
                </DayText>
                <DayText variant="support" color="textSecondary">
                  {line}
                </DayText>
              </View>
            </Touch>
          </GlassCard>
        );
      })}
    </View>
  );
}
