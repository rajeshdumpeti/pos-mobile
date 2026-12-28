import { DayText, Icon, type DaylightIconName } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';

/** A small round-ended button on a card or in a sheet. */
export function Pill({
  label,
  spoken,
  icon,
  onPress,
}: {
  /** Leave out for a round button with only an icon; then `spoken` is needed. */
  label?: string;
  spoken?: string;
  icon?: DaylightIconName;
  onPress: () => void;
}) {
  const { colors } = useTheme().daylight;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      onPress={onPress}
      radius={22}
      style={{
        minHeight: 44,
        minWidth: 44,
        paddingHorizontal: label ? 16 : 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: colors.surfaceMuted,
      }}
    >
      {icon ? <Icon name={icon} size={18} strokeWidth={2.4} color="textPrimary" /> : null}
      {label ? <DayText variant="buttonCompact">{label}</DayText> : null}
    </Touch>
  );
}
