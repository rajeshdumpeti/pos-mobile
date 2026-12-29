import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from './Touch';

/** Reads "42.5" and "42,5". Nothing for anything else, so a typo is never guessed. */
export function readNumber(text: string, decimals: boolean): number | undefined {
  const clean = text.trim().replace(',', '.');
  if (!(decimals ? /^\d{1,4}(\.\d{1,2})?$/ : /^\d{1,5}$/).test(clean)) return undefined;
  return Number(clean);
}

/** One number with − and +. It can also be typed, and the words say what it counts. */
export function NumberStep({
  label,
  text,
  onChange,
  step = 1,
  min,
  max,
  decimals = false,
}: {
  label: string;
  /** What is in the box, exactly as typed. */
  text: string;
  onChange: (text: string) => void;
  step?: number;
  min: number;
  max: number;
  decimals?: boolean;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const [focused, setFocused] = useState(false);
  const value = readNumber(text, decimals);
  const change = (by: number) => {
    const next = Math.min(max, Math.max(min, (value ?? min) + by));
    onChange(String(Math.round(next * 100) / 100));
  };
  const button = (sign: 'less' | 'more') => {
    const by = sign === 'more' ? step : -step;
    const disabled = value !== undefined && (sign === 'more' ? value >= max : value <= min);
    return (
      <Touch
        accessibilityRole="button"
        accessibilityLabel={`${sign === 'more' ? 'More' : 'Less'} ${label}`}
        disabled={disabled}
        onPress={() => change(by)}
        radius={26}
        style={{
          width: 52,
          height: 52,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceMuted,
          opacity: disabled ? 0.4 : 1,
        }}
      >
        {sign === 'more' ? (
          <Icon name="plus" size={20} strokeWidth={2.4} />
        ) : (
          <View
            style={{ width: 15, height: 2.4, borderRadius: 2, backgroundColor: colors.textPrimary }}
          />
        )}
      </Touch>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {button('less')}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <TextInput
          accessibilityLabel={label}
          value={text}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectTextOnFocus
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          keyboardAppearance={daylight.mode}
          selectionColor={colors.accent}
          maxLength={7}
          maxFontSizeMultiplier={1.4}
          style={[
            daylight.type.title,
            {
              width: '100%',
              minHeight: 48,
              paddingVertical: 0,
              textAlign: 'center',
              color: colors.textPrimary,
              borderBottomWidth: 2,
              borderBottomColor: focused ? colors.accent : 'transparent',
            },
          ]}
        />
        <DayText variant="support" color="textSecondary" accessibilityElementsHidden>
          {label}
        </DayText>
      </View>
      {button('more')}
    </View>
  );
}
