import { useIsFocused } from 'expo-router';
import { Toast } from '@/design-system/daylight';
import { useTraining } from '../TrainingContext';

/** "Swapped" or "Workout deleted" with Undo. Only the page in front says it. */
export function TrainingToast({ bottom }: { bottom: number }) {
  const { undo, takeBack, forgetUndo } = useTraining();
  const focused = useIsFocused();
  return undo && focused ? (
    <Toast
      key={undo.id}
      visible
      message={undo.text}
      actionLabel="Undo"
      onAction={takeBack}
      onDismiss={forgetUndo}
      duration={6000}
      bottom={bottom}
    />
  ) : null;
}
