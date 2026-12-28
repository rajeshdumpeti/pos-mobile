import { useState } from 'react';
import { View } from 'react-native';
import { BottomSheet, Chip, DayText, GlassCard, TextField } from '@/design-system/daylight';
import { usePlanActions } from '../data/useWorkout';
import { longDate } from '../logic/dates';
import type { RestFeeling, RestNote } from '../types';
import { NOTE_LIMIT } from './NoteSheet';
import { Action, FailureBanner, Tile } from './parts';

const feelings: { key: RestFeeling; label: string }[] = [
  { key: 'fresh', label: 'Fresh' },
  { key: 'a_bit_sore', label: 'A bit sore' },
  { key: 'very_sore', label: 'Very sore' },
];
export const feelingLabel = (feeling: RestFeeling | null) =>
  feelings.find((item) => item.key === feeling)?.label;

/** A rest day of today or before: how the body feels, and a few own words. Both are optional. */
export function RestDay({ date, rest }: { date: string; rest?: RestNote }) {
  const { run, busy, failure, clearFailure } = usePlanActions();
  // Shown at once, and taken back when it could not be saved.
  const [chosen, setChosen] = useState<RestFeeling | null>();
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const feeling = chosen === undefined ? (rest?.feeling ?? null) : chosen;
  const save = async (next: Pick<RestNote, 'feeling' | 'note'>) => {
    const saved = await run({ type: 'rest', rest: { local_date: date, ...next } });
    setChosen(undefined);
    return saved;
  };
  return (
    <GlassCard radius={24} style={{ padding: 16, gap: 13 }}>
      <View style={{ flexDirection: 'row', gap: 13 }}>
        <Tile icon="moon" tone="quiet" />
        <View style={{ flex: 1, gap: 2 }}>
          <DayText variant="label" style={{ fontSize: 16 }} accessibilityRole="header">
            Rest day
          </DayText>
          <DayText variant="support" color="textSecondary">
            How does your body feel?
          </DayText>
        </View>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="How your body feels"
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
      >
        {feelings.map(({ key, label }) => (
          <Chip
            key={key}
            role="radio"
            label={label}
            selected={feeling === key}
            disabled={busy}
            onPress={() => {
              const next = feeling === key ? null : key;
              setChosen(next);
              void save({ feeling: next, note: rest?.note ?? null });
            }}
          />
        ))}
      </View>
      {feeling === 'very_sore' ? (
        <DayText variant="support" color="textSecondary">
          Noted. Take it easy next time.
        </DayText>
      ) : null}
      {rest?.note ? <DayText>{rest.note}</DayText> : null}
      {writing ? null : <FailureBanner failure={failure} />}
      <Action
        label={rest?.note ? 'Change the note' : 'Add a note'}
        disabled={busy}
        onPress={() => {
          clearFailure();
          setText(rest?.note ?? '');
          setWriting(true);
        }}
      />
      <BottomSheet
        visible={writing}
        glass
        dismissOnBackdrop
        accessibilityLabel="Note about your rest day"
        onRequestClose={() => setWriting(false)}
      >
        <TextField
          label={longDate(date)}
          hint="Only you can see it."
          formField
          autoFocus
          autoGrow={5}
          value={text}
          maxLength={NOTE_LIMIT}
          onChangeText={setText}
        />
        <FailureBanner failure={failure} />
        <Action
          kind="primary"
          label="Save note"
          busy={busy}
          onPress={() =>
            void save({ feeling: rest?.feeling ?? null, note: text.trim() || null }).then(
              (saved) => saved && setWriting(false),
            )
          }
        />
      </BottomSheet>
    </GlassCard>
  );
}

/** The same question from the coach on Today, as the content of its sheet. */
export function FeelSheet({
  onPick,
  onClose,
}: {
  onPick: (feeling: RestFeeling) => void;
  onClose: () => void;
}) {
  return (
    <>
      <DayText variant="cardTitle" accessibilityRole="header">
        How does your body feel?
      </DayText>
      <DayText color="textSecondary">
        When you are very sore, I remind you to go lighter. Only you can see it.
      </DayText>
      {feelings.map(({ key, label }) => (
        <Action key={key} label={label} onPress={() => onPick(key)} />
      ))}
      <Action label="Close" onPress={onClose} />
    </>
  );
}
