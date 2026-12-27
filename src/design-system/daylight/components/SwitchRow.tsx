import React from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { DayPressable } from './DayPressable';
import { DayText } from './DayText';
import { InfoTip } from './InfoTip';

export type SwitchRowProps = {
  /** The row's words and its spoken name, for example "Set a time". */
  label: string;
  /** A small line under the label, for example "Shown first on Today". Spoken as the hint. */
  caption?: string;
  /** A tooltip beside the label that explains what the switch does. */
  info?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
};

/** A labelled switch row, at least 58 high. Green when on (success), a 52 x 32 switch, spoken as a switch. */
export function SwitchRow({
  label,
  caption,
  info,
  value,
  onChange,
  disabled,
  testID,
}: SwitchRowProps) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const words = (
    <>
      <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
        {label}
      </DayText>
      {caption ? (
        <DayText variant="support" color="textSecondary">
          {caption}
        </DayText>
      ) : null}
    </>
  );
  const row = {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    opacity: disabled ? 0.55 : 1,
  } as const;
  const toggle = () => onChange(!value);
  const control = {
    accessibilityRole: 'switch',
    accessibilityLabel: label,
    accessibilityHint: caption,
    accessibilityState: { checked: value, disabled: Boolean(disabled) },
    disabled,
    onPress: toggle,
    testID,
  } as const;
  const track = (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="switch-track"
      style={{
        width: 52,
        height: 32,
        borderRadius: 16,
        padding: 3,
        justifyContent: 'center',
        alignItems: value ? 'flex-end' : 'flex-start',
        backgroundColor: value ? colors.success : colors.circleRing,
      }}
    >
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface }} />
    </View>
  );
  if (!info)
    return (
      <DayPressable {...control} style={row}>
        <View style={{ flex: 1, gap: 1 }}>{words}</View>
        {track}
      </DayPressable>
    );
  // The tip needs its own touch target, so it sits between the words and the switch. A tap on the
  // words still turns the switch; VoiceOver reads the switch and the tip, and not the words twice.
  return (
    <View style={row}>
      <Pressable
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        disabled={disabled}
        onPress={toggle}
        style={{
          flexShrink: 1,
          minHeight: 58,
          paddingVertical: 7,
          justifyContent: 'center',
          gap: 1,
        }}
      >
        {words}
      </Pressable>
      <InfoTip about={label} text={info} />
      <DayPressable
        {...control}
        style={{
          flexGrow: 1,
          minWidth: 52,
          minHeight: 58,
          alignItems: 'flex-end',
          justifyContent: 'center',
        }}
      >
        {track}
      </DayPressable>
    </View>
  );
}
