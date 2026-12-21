import { Button } from '@/design-system/daylight';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { useVoiceAvailability } from './availability';
import { voiceCopy } from './copy';
import type { VoiceEntryPoint } from './session/types';
import { useVoiceEntry } from './VoiceEntryProvider';

/**
 * Whether the mic may be shown, and what pressing it does. Used by `VoiceEntryButton` and by the
 * floating mic. `contextDate` is the selected date on Plan; elsewhere it defaults to today in the
 * device timezone.
 */
export function useVoiceEntryAction(entry: VoiceEntryPoint, contextDate?: string) {
  const availability = useVoiceAvailability();
  const voice = useVoiceEntry();
  const available = availability.enabled && Boolean(voice);
  const open = () => {
    if (!voice) return;
    const zone = resolveTimeZone();
    const date = contextDate ?? (zone ? localDate(new Date(), zone) : undefined);
    if (date) voice.open(entry, date);
  };
  return { available, open };
}

/**
 * The mic. Rendered only when voice is available (build flag, server flag, iOS, on-device
 * speech); otherwise nothing at all. `contextDate` is the selected date on Plan; elsewhere it
 * defaults to today in the device timezone.
 */
export function VoiceEntryButton({
  entry,
  contextDate,
  kind = 'icon',
}: {
  entry: VoiceEntryPoint;
  contextDate?: string;
  kind?: 'icon' | 'labeled';
}) {
  const { available, open: onPress } = useVoiceEntryAction(entry, contextDate);
  if (!available) return null;
  return kind === 'labeled' ? (
    <Button label={voiceCopy.micLabel} leadingIcon="mic" variant="secondary" onPress={onPress} />
  ) : (
    <Button
      label=""
      accessibilityLabel={voiceCopy.micLabel}
      leadingIcon="mic"
      variant="secondary"
      size="compact"
      onPress={onPress}
    />
  );
}
