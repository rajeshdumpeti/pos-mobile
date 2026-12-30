import { Icon, type DaylightIconName } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';

/** The round grey plus (or trash) at the end of a row. */
export function SmallButton({
  icon = 'plus',
  label,
  onPress,
}: {
  icon?: DaylightIconName;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme().daylight;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      radius={22}
      style={{
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceMuted,
      }}
    >
      <Icon name={icon} size={19} strokeWidth={2.2} />
    </Touch>
  );
}
