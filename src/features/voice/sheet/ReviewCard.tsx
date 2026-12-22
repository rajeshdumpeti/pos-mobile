import { useEffect, useRef, useState } from 'react';
import { TextInput as NativeTextInput, View } from 'react-native';
import { Banner, Button, Chip, DayText, TextField } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ScheduleFields } from '@/features/today/ScheduleFields';
import type { Clarification } from '../parser';
import { clarificationPrompt, hintCopy, voiceCopy } from '../copy';
import type { VoiceSessionController } from '../session/controller';
import { pendingClarifications } from '../session/draft';
import type { VoiceSessionState } from '../session/types';

/**
 * The review card. Every value can be edited with the same fields the manual form uses.
 * Add stays disabled until each clarification is resolved. While saving the card locks.
 */
export function ReviewCard({
  state,
  controller,
  onCancel,
  onTypeInstead,
}: {
  state: VoiceSessionState;
  controller: VoiceSessionController;
  onCancel: () => void;
  onTypeInstead: () => void;
}) {
  const { daylight } = useTheme();
  const draft = state.draft;
  const saving = state.phase === 'saving';
  const pending = pendingClarifications(state);
  const titleInput = useRef<NativeTextInput>(null);
  const [openRequest, setOpenRequest] = useState<{ field: 'date' | 'start'; nonce: number }>();
  const needsTitle = pending.some((c) => c.kind === 'title_missing');
  const askedForTitle = useRef(false);
  useEffect(() => {
    if (needsTitle && !askedForTitle.current) {
      askedForTitle.current = true;
      titleInput.current?.focus();
    }
  }, [needsTitle]);
  if (!draft) return null;

  const pick = (field: 'date' | 'start') => {
    if (field === 'start') controller.edit({ scheduled: true });
    setOpenRequest((previous) => ({ field, nonce: (previous?.nonce ?? 0) + 1 }));
  };

  const choices = (clarification: Clarification) => {
    switch (clarification.kind) {
      case 'meridiem':
        return clarification.options.map((option, index) => (
          <Chip
            key={option.label}
            label={option.label}
            onPress={() => controller.chooseMeridiem(index)}
          />
        ));
      case 'next_weekday':
        return clarification.options.map((option, index) => (
          <Chip
            key={option.date}
            label={option.label}
            onPress={() => controller.chooseWeekday(index)}
          />
        ));
      case 'time_ambiguous_offset':
        return clarification.options.map((option, index) => (
          <Chip
            key={option.offset}
            label={`${index === 0 ? 'Earlier' : 'Later'} · ${option.label}`}
            onPress={() => controller.chooseOffset(index)}
          />
        ));
      case 'time_passed':
        return [
          <Chip
            key="keep"
            label={clarification.options[0].label}
            onPress={() => controller.keepToday()}
          />,
          <Chip
            key="move"
            label={clarification.options[1].label}
            onPress={() => controller.moveToTomorrow()}
          />,
        ];
      case 'midnight':
      case 'time_nonexistent':
        return [<Chip key="time" label="Pick a time" onPress={() => pick('start')} />];
      case 'date_invalid':
      case 'date_unsupported':
        return [<Chip key="date" label="Pick a date" onPress={() => pick('date')} />];
      case 'title_missing':
        return [];
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <DayText variant="heading" accessibilityRole="header">
        Review the task
      </DayText>
      <DayText variant="caption" color="textSecondary" accessibilityLabel={`Heard: ${state.heard}`}>
        {voiceCopy.review.heard}: “{state.heard}”
      </DayText>
      <TextField
        errorPrefix="Error: "
        inputRef={titleInput}
        label="Title"
        value={draft.title}
        onChangeText={(title) => controller.edit({ title })}
        error={state.fieldErrors.title}
        editable={!saving}
        maxLength={200}
        autoCapitalize="sentences"
        returnKeyType="done"
      />
      {pending.map((clarification) => (
        <View
          key={clarification.kind}
          style={{
            gap: 10,
            padding: 14,
            borderRadius: daylight.radii.banner,
            backgroundColor: daylight.colors.accentSoft,
          }}
        >
          <DayText accessibilityRole="alert" variant="label" color="accentStrong">
            {clarificationPrompt(clarification)}
          </DayText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {choices(clarification)}
          </View>
        </View>
      ))}
      {state.hints.map((hint) => (
        <Banner key={hint} variant="notice" announce={false} message={hintCopy[hint]} />
      ))}
      <ScheduleFields
        draft={draft}
        disabled={saving}
        errors={state.fieldErrors}
        onChange={(patch) => controller.edit(patch)}
        openRequest={openRequest}
        layout="chips"
        trailingChip={
          <Chip
            role="checkbox"
            label={draft.priority ? 'Priority on' : 'Priority off'}
            accessibilityLabel="Mark as a priority"
            selected={draft.priority}
            disabled={saving}
            compact
            onPress={() => controller.edit({ priority: !draft.priority })}
          />
        }
        onPicked={(field) => {
          if (field === 'date' || field === 'endDate') controller.markDatePicked();
        }}
      />
      {state.notice && <Banner variant="error" alert announce={false} message={state.notice} />}
      {saving && state.replays > 0 && (
        <DayText variant="caption" color="textTertiary">
          {voiceCopy.stillTrying}
        </DayText>
      )}
      <View style={{ gap: 10 }}>
        <Button
          label={saving ? voiceCopy.saving : voiceCopy.review.add}
          accessibilityLabel={saving ? voiceCopy.saving : voiceCopy.review.add}
          loading={saving}
          disabled={pending.length > 0 || saving}
          onPress={() => controller.save()}
        />
        {!saving && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Button label={voiceCopy.review.cancel} variant="text" onPress={onCancel} />
            </View>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Button label={voiceCopy.typeInstead} variant="text" onPress={onTypeInstead} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
