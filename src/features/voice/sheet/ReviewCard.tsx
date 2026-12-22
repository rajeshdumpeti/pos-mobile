import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  TextInput as NativeTextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Banner,
  Button,
  Chip,
  DayText,
  Icon,
  RoundButton,
  DayPressable,
  SwitchRow,
  useSheetScrollTo,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ScheduleFields } from '@/features/today/ScheduleFields';
import { dayButtonLabel } from '@/features/today/dayButton';
import { TitleField } from '@/features/today/TitleField';
import type { Clarification } from '../parser';
import { clarificationPrompt, hintCopy, voiceCopy } from '../copy';
import type { VoiceSessionController } from '../session/controller';
import { pendingClarifications } from '../session/draft';
import type { VoiceSessionState } from '../session/types';

/**
 * The middle of the review sheet (the part that scrolls). Every value can be edited with the same fields the manual form uses.
 * Add stays disabled until each clarification is resolved. While saving the card locks.
 */
export function ReviewCard({
  state,
  controller,
}: {
  state: VoiceSessionState;
  controller: VoiceSessionController;
}) {
  const { daylight } = useTheme();
  const draft = state.draft;
  const saving = state.phase === 'saving';
  const pending = pendingClarifications(state);
  const titleInput = useRef<NativeTextInput>(null);
  const [openRequest, setOpenRequest] = useState<{ field: 'date' | 'start'; nonce: number }>();
  const needsTitle = pending.some((c) => c.kind === 'title_missing');
  const askedForTitle = useRef(false);
  const shownQuestion = useRef<string>(undefined);
  const scheduleTop = useRef(0);
  const scrollTo = useSheetScrollTo();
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

  const shortened = state.hints.includes('title_truncated') ? state.heard : undefined;
  return (
    <View style={{ gap: 16 }}>
      <YouSaid heard={state.heard} />
      {pending.map((clarification, index) => (
        <View
          key={clarification.kind}
          onLayout={
            index === 0
              ? (event) => {
                  // A waiting question: bring it into view once for each new question.
                  if (shownQuestion.current !== clarification.kind) {
                    shownQuestion.current = clarification.kind;
                    scrollTo?.(Math.max(0, event.nativeEvent.layout.y - 8));
                  }
                }
              : undefined
          }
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
      {state.hints
        .filter((hint) => hint !== 'title_truncated')
        .map((hint) => (
          <Banner key={hint} variant="notice" announce={false} message={hintCopy[hint]} />
        ))}
      <View onLayout={(event) => (scheduleTop.current = event.nativeEvent.layout.y)}>
        <ScheduleFields
          draft={draft}
          disabled={saving}
          errors={state.fieldErrors}
          onChange={(patch) => controller.edit(patch)}
          openRequest={openRequest}
          header={
            <TitleField
              errorPrefix="Error: "
              inputRef={titleInput}
              label="Title"
              value={draft.title}
              shortened={shortened}
              onFocus={() => scrollTo?.(Math.max(0, scheduleTop.current - 8))}
              onChangeText={(title) => controller.edit({ title })}
              error={state.fieldErrors.title}
              editable={!saving}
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
      </View>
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
    </View>
  );
}

/** "You said": 16 regular, two lines, then Show all / Show less when the text really is cut. */
export function YouSaid({ heard }: { heard: string }) {
  const [expanded, setExpanded] = useState(false);
  const [cut, setCut] = useState(false);
  const quoted = `“${heard}”`;
  const style = { fontSize: 16, lineHeight: 23 } as const;
  return (
    <View style={{ gap: 2 }}>
      <DayText variant="support" color="textSecondary">
        {voiceCopy.review.youSaid}
      </DayText>
      {/* The same words with no line limit, unseen, to find out whether two lines cut them. */}
      <DayText
        variant="body"
        testID="you-said-measure"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onTextLayout={(event) => setCut(event.nativeEvent.lines.length > 2)}
        style={[style, { position: 'absolute', opacity: 0, left: 0, right: 0 }]}
      >
        {quoted}
      </DayText>
      <DayText
        variant="body"
        testID="you-said"
        numberOfLines={expanded ? undefined : 2}
        accessibilityLabel={`${voiceCopy.review.heard}: ${heard}`}
        style={style}
      >
        {quoted}
      </DayText>
      {cut ? (
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Show less' : 'Show all'}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
        >
          <DayText variant="label" color="accentStrong">
            {expanded ? 'Show less' : 'Show all'}
          </DayText>
        </DayPressable>
      ) : null}
    </View>
  );
}

/** The fixed top of the sheet: the round X and the title. While saving the X is gone. */
export function ReviewHeader({
  state,
  onCancel,
}: {
  state: VoiceSessionState;
  onCancel: () => void;
}) {
  const saving = state.phase === 'saving';
  return (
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
  );
}

/** True while the keyboard is up. Changes state only when the answer changes. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () =>
      setOpen(true),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/**
 * The fixed bottom of the sheet: Add (named for the day), then Say it again and Type it side by
 * side (stacked at large text). While saving only Add shows, in its loading state.
 */
export function ReviewFooter({
  state,
  controller,
  onTypeInstead,
  onSayAgain,
}: {
  state: VoiceSessionState;
  controller: VoiceSessionController;
  onTypeInstead: () => void;
  onSayAgain: () => void;
}) {
  const { fontScale } = useWindowDimensions();
  const keyboardOpen = useKeyboardOpen();
  const draft = state.draft;
  if (!draft) return null;
  const saving = state.phase === 'saving';
  const pending = pendingClarifications(state);
  const stacked = fontScale > 1.3;
  return (
    <View style={{ gap: 10 }}>
      <Button
        label={saving ? voiceCopy.saving : dayButtonLabel(draft.date, draft.timezone)}
        loading={saving}
        disabled={pending.length > 0 || saving}
        onPress={() => controller.save()}
      />
      {!saving && !keyboardOpen && (
        <View
          testID="review-secondary-buttons"
          style={{ flexDirection: stacked ? 'column' : 'row', gap: 10 }}
        >
          <View style={{ flex: stacked ? undefined : 1 }}>
            <Button
              label={voiceCopy.review.sayAgain}
              variant="secondary"
              leadingIcon="mic"
              onPress={onSayAgain}
            />
          </View>
          <View style={{ flex: stacked ? undefined : 1 }}>
            <Button
              label={voiceCopy.review.typeIt}
              accessibilityLabel={voiceCopy.typeInstead}
              variant="secondary"
              leadingIcon="type"
              onPress={onTypeInstead}
            />
          </View>
        </View>
      )}
    </View>
  );
}
