import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon, type DaylightIconName } from '../icons';
import { useReducedMotion } from '../motion/hooks';
import { Banner } from './Banner';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';
import { useRegisterOpenSheet } from './openSheets';

type Outcome = void | string | false | undefined;
/** iOS cannot open or leave a page while the pop-up is still leaving. */
const POP_UP_LEAVES_MS = 350;

export type Question = {
  /** For example "Delete “Call mom”?". */
  title: string;
  /** One line: what is gone, and what stays. */
  body?: string;
  /** Names what happens, for example "Delete". */
  action: string;
  keep?: string;
  icon?: DaylightIconName;
  /**
   * Does it. A returned sentence is what went wrong: the pop-up stays open and says it. `false`
   * means it went wrong and the page behind says so.
   */
  run: () => Outcome | Promise<Outcome>;
  /** Goes on once the pop-up is gone, for example back to the page before. Only when it worked. */
  after?: () => void;
};

/**
 * Asks before something is deleted. Every delete in POS uses this one pop-up:
 * `const { ask, dialog } = useConfirm()`, then `ask({...})` and draw `{dialog}` once on the page.
 * iOS can't open it while a sheet is leaving, so a sheet is closed first (`useAfterSheet`).
 */
export function useConfirm() {
  const [question, setQuestion] = useState<Question>();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string>();
  const mounted = useRef(true);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(wait.current);
    };
  }, []);
  const yes = async () => {
    if (!question || busy) return;
    setWrong(undefined);
    const work = question.run();
    if (work instanceof Promise) setBusy(true);
    const problem = work instanceof Promise ? await work : work;
    if (!mounted.current) return;
    setBusy(false);
    if (problem) {
      setWrong(problem);
      AccessibilityInfo.announceForAccessibility(problem);
    } else {
      setVisible(false);
      if (problem !== false && question.after)
        wait.current = setTimeout(question.after, POP_UP_LEAVES_MS);
    }
  };
  return {
    ask: (next: Question) => {
      setWrong(undefined);
      setQuestion(next);
      setVisible(true);
    },
    dialog: (
      <ConfirmDialog
        question={question}
        visible={visible}
        busy={busy}
        wrong={wrong}
        onYes={() => void yes()}
        onKeep={() => {
          if (!busy) setVisible(false);
        }}
      />
    ),
  };
}

function ConfirmDialog({
  question,
  visible,
  busy,
  wrong,
  onYes,
  onKeep,
}: {
  question?: Question;
  visible: boolean;
  busy: boolean;
  wrong?: string;
  onYes: () => void;
  onKeep: () => void;
}) {
  const { colors, elevation } = useTheme().daylight;
  const reduced = useReducedMotion();
  useRegisterOpenSheet(visible);
  if (!question) return null;
  const button = (label: string, danger: boolean, onPress: () => void) => (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy: danger && busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 54,
        borderRadius: 27,
        paddingHorizontal: 18,
        paddingVertical: 8,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: danger ? colors.danger : colors.border,
        backgroundColor: danger ? colors.danger : colors.surface,
        opacity: busy ? 0.6 : pressed ? 0.82 : 1,
      })}
    >
      <DayText
        variant="button"
        style={{ textAlign: 'center', color: danger ? colors.surface : colors.textPrimary }}
      >
        {danger && busy ? 'One moment' : label}
      </DayText>
    </DayPressable>
  );
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={onKeep}
      accessibilityViewIsModal
      statusBarTranslucent
      testID="confirm-dialog"
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 26 }}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={onKeep}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 340,
            borderRadius: 30,
            padding: 20,
            paddingTop: 24,
            gap: 10,
            backgroundColor: colors.surface,
            ...elevation.sheet,
          }}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              alignSelf: 'center',
              width: 56,
              height: 56,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.dangerSoft,
            }}
          >
            <Icon name={question.icon ?? 'trash'} size={26} color="danger" />
          </View>
          <DayText
            variant="cardTitle"
            accessibilityRole="header"
            numberOfLines={4}
            style={{ textAlign: 'center' }}
          >
            {question.title}
          </DayText>
          {question.body ? (
            <DayText color="textSecondary" style={{ textAlign: 'center', marginBottom: 6 }}>
              {question.body}
            </DayText>
          ) : null}
          {wrong ? <Banner variant="error" alert message={wrong} /> : null}
          {button(question.action, true, onYes)}
          {button(question.keep ?? 'Keep it', false, onKeep)}
        </View>
      </View>
    </Modal>
  );
}
