import { useEffect, useRef, useState } from 'react';
import { TextInput as NativeTextInput, View } from 'react-native';
import {
  Banner,
  Button,
  Chip,
  DayText,
  Icon,
  RoundButton,
  SwitchRow,
  TextField,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ScheduleFields } from '@/features/today/ScheduleFields';
import { dayButtonLabel } from '@/features/today/dayButton';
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
  onSayAgain,
}: {
  state: VoiceSessionState;
  controller: VoiceSessionController;
  onCancel: () => void;
  onTypeInstead: () => void;
  onSayAgain: () => void;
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
        {saving ? (
          <View style={{ width: 44 }} />
        ) : (
          <RoundButton
            icon="close"
            tone="soft"
            accessibilityLabel={voiceCopy.review.cancel}
            onPress={onCancel}
          />
        )}
        <DayText
          variant="heading"
          accessibilityRole="header"
          style={{ flex: 1, textAlign: 'center' }}
        >
          {voiceCopy.review.title}
        </DayText>
        <View style={{ width: 44 }} />
      </View>
      <View style={{ gap: 4 }}>
        <DayText variant="support" color="textSecondary">
          {voiceCopy.review.youSaid}
        </DayText>
        <DayText
          variant="cardTitle"
          accessibilityLabel={`${voiceCopy.review.heard}: ${state.heard}`}
        >
          “{state.heard}”
        </DayText>
      </View>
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
        header={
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
            style={{ paddingVertical: 8 }}
          />
        }
        footer={
          <SwitchRow
            label="Priority"
            value={draft.priority}
            disabled={saving}
            onChange={(priority) => controller.edit({ priority })}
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
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <Icon name="shield" size={18} color="textSecondary" />
        <DayText variant="support" color="textSecondary" style={{ flex: 1 }}>
          {voiceCopy.review.privacy}
        </DayText>
      </View>
      <View style={{ gap: 10 }}>
        <Button
          label={saving ? voiceCopy.saving : dayButtonLabel(draft.date, draft.timezone)}
          loading={saving}
          disabled={pending.length > 0 || saving}
          onPress={() => controller.save()}
        />
        {!saving && (
          <>
            <Button
              label={voiceCopy.review.sayAgain}
              variant="secondary"
              leadingIcon="mic"
              onPress={onSayAgain}
            />
            <Button
              label={voiceCopy.typeInstead}
              variant="text"
              size="compact"
              onPress={onTypeInstead}
            />
          </>
        )}
      </View>
    </View>
  );
}
