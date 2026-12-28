import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toast } from '@/design-system/daylight';
import { usePlanDraft } from '../PlanDraftProvider';

/** "Bench press removed" with Undo. It follows you to the next screen, so nothing gets lost. */
export function UndoToast({ bottom }: { bottom?: number }) {
  const insets = useSafeAreaInsets();
  const { removed, undo, forgetRemoved } = usePlanDraft();
  // Screens behind this one stay mounted. Only the one in front says it.
  const focused = useIsFocused();
  return removed && focused ? (
    <Toast
      key={removed.id}
      visible
      message={removed.text}
      actionLabel="Undo"
      onAction={undo}
      onDismiss={forgetRemoved}
      duration={6000}
      bottom={bottom ?? Math.max(insets.bottom, 16)}
    />
  ) : null;
}
