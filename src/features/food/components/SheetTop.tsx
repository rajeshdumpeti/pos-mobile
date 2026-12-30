import { View } from 'react-native';
import { DayText, RoundButton } from '@/design-system/daylight';

/** Close or Back at the left, and the title in the middle. */
export function SheetTop({
  title,
  onClose,
  onBack,
}: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <RoundButton
        icon={onBack ? 'back' : 'close'}
        tone="soft"
        accessibilityLabel={onBack ? 'Back' : 'Close'}
        onPress={onBack ?? onClose}
      />
      <DayText
        variant="heading"
        accessibilityRole="header"
        style={{ flex: 1, textAlign: 'center' }}
      >
        {title}
      </DayText>
      <View style={{ width: 44 }} />
    </View>
  );
}
