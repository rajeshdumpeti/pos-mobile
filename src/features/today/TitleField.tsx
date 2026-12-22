import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import { DayText, TextField, type TextFieldProps } from '@/design-system/daylight';

export const TITLE_LIMIT = 200;
/** The tip appears over this many characters, the counter from COUNTER_FROM. */
export const TITLE_TIP_OVER = 80;
export const TITLE_COUNTER_FROM = 160;
export const titleTip = 'That’s long for a task. A short title is easier to read later.';
export const titleShortened = 'The title was shortened to 200 characters.';

/**
 * The title field of New item, Edit item and the voice review card: grows from one line to three
 * and then scrolls, never takes a line break, shows a counter from 160 characters and a tip over
 * 80. An error replaces the tip. `shortened` announces once that the title was cut to 200.
 */
// The last cut title that was announced, so a re-render or remount of the card never repeats it.
let lastAnnounced: string | undefined;

export function TitleField({
  value,
  shortened,
  hint,
  ...props
}: Omit<TextFieldProps, 'autoGrow' | 'labelAccessory' | 'maxLength'> & {
  value: string;
  /** Set when the title was cut to 200 characters (any text that identifies this cut): announced once, in place of a banner. */
  shortened?: string;
}) {
  useEffect(() => {
    if (shortened && shortened !== lastAnnounced) {
      lastAnnounced = shortened;
      AccessibilityInfo.announceForAccessibility?.(titleShortened);
    }
  }, [shortened]);
  const length = value.length;
  return (
    <TextField
      {...props}
      value={value}
      maxLength={TITLE_LIMIT}
      autoGrow={3}
      hint={length > TITLE_TIP_OVER ? titleTip : hint}
      labelAccessory={
        length >= TITLE_COUNTER_FROM ? (
          <DayText
            variant="buttonCompact"
            color="accentStrong"
            accessibilityLabel={`${length} of ${TITLE_LIMIT} characters`}
          >
            {`${length} of ${TITLE_LIMIT}`}
          </DayText>
        ) : undefined
      }
    />
  );
}
