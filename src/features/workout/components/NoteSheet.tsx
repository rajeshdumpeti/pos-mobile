import { useState } from 'react';
import { BottomSheet, TextField } from '@/design-system/daylight';
import { Action } from './parts';

export const NOTE_LIMIT = 300;

/** A few own words about a workout. */
export function NoteSheet({
  open,
  note,
  onClose,
  onSave,
}: {
  open: boolean;
  note: string | null;
  onClose: () => void;
  onSave: (note: string | null) => void;
}) {
  return (
    <BottomSheet
      visible={open}
      glass
      dismissOnBackdrop
      accessibilityLabel="Note"
      onRequestClose={onClose}
    >
      <Words
        key={String(open)}
        note={note}
        onSave={(next) => {
          onClose();
          if (next !== note) onSave(next);
        }}
      />
    </BottomSheet>
  );
}
function Words({ note, onSave }: { note: string | null; onSave: (note: string | null) => void }) {
  const [text, setText] = useState(note ?? '');
  return (
    <>
      <TextField
        label="How did it feel?"
        hint="Only you can see it."
        formField
        autoFocus
        autoGrow={5}
        value={text}
        maxLength={NOTE_LIMIT}
        onChangeText={setText}
      />
      <Action kind="primary" label="Save note" onPress={() => onSave(text.trim() || null)} />
    </>
  );
}
