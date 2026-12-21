import { Toast, floatingChromeLayout } from '@/design-system/daylight';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { voiceCopy } from '../copy';

export type VoiceToastValue = { message: string; itemId?: string };

/** A short, plain confirmation shown only after the server has confirmed the result. */
export function VoiceToast({
  toast,
  onView,
  onDismiss,
}: {
  toast: VoiceToastValue | null;
  onView: (itemId: string) => void;
  onDismiss: () => void;
}) {
  const insets = useSafeAreaInsets();
  const chrome = floatingChromeLayout(insets.bottom);
  const itemId = toast?.itemId;
  return (
    <Toast
      visible={Boolean(toast)}
      message={toast?.message ?? ''}
      icon="check"
      actionLabel={itemId ? voiceCopy.view : undefined}
      onAction={itemId ? () => onView(itemId) : undefined}
      onDismiss={onDismiss}
      duration={5500}
      bottom={chrome.actionsBottom + 62}
    />
  );
}
