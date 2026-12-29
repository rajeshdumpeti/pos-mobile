import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlurView } from 'expo-blur';

import { useTheme } from '@/design-system/theme';

import { useGlassBlur } from './GlassCard';
import { useRegisterOpenSheet } from './openSheets';

/** Lets content inside a fixed-header sheet scroll itself into view, for example a question. */
const SheetScrollContext = createContext<((y: number) => void) | undefined>(undefined);
export function useSheetScrollTo() {
  return useContext(SheetScrollContext);
}

export type BottomSheetProps = {
  visible: boolean;
  /** Spoken name of the sheet. */
  accessibilityLabel: string;
  /** Hardware back and an optional backdrop tap. Omit to make the sheet non-dismissible. */
  onRequestClose?: () => void;
  dismissOnBackdrop?: boolean;
  /** Called after the sheet has finished leaving (iOS), so focus can be restored then. */
  onDismiss?: () => void;
  children: ReactNode;
  testID?: string;
  /** A frosted sheet over the screen. Reduce Transparency and non-iOS fall back to solid `surface`. */
  glass?: boolean;
  /**
   * Fixed top and bottom parts: only the middle scrolls. A hairline separates each from the
   * content, the scroll area reaches the sheet edges (the side padding is inside it, so shadows
   * are not clipped) and the footer sits above the home indicator and the keyboard. A sheet that
   * passes neither looks and works as before.
   */
  header?: ReactNode;
  footer?: ReactNode;
};

/**
 * A modal sheet anchored to the bottom edge. Built on React Native's Modal and the design
 * tokens only. The slide animation is replaced by a fade when Reduce Motion is on.
 */
export function BottomSheet({
  visible,
  accessibilityLabel,
  onRequestClose,
  dismissOnBackdrop = false,
  onDismiss,
  children,
  testID,
  glass = false,
  header,
  footer,
}: BottomSheetProps) {
  const theme = useTheme();
  const { colors: day, radii: dayRadii, elevation } = theme.daylight;
  const { layered } = theme.daylight;
  const blur = useGlassBlur();
  const frosted = glass && blur;
  const insets = useSafeAreaInsets();
  // A percentage has nothing to resolve against inside the keyboard-avoiding wrapper, so the
  // sheet could grow past the screen and clip its last button. Use the window height instead.
  const { height: windowHeight } = useWindowDimensions();
  const sheetSide = 22;
  const fixed = header !== undefined || footer !== undefined;
  const scroller = useRef<ScrollView>(null);
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    if (!fixed) return;
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (event) => setKeyboard(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboard(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [fixed]);
  useRegisterOpenSheet(visible);
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduceMotion(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'fade' : 'slide'}
      onRequestClose={onRequestClose}
      onDismiss={onDismiss}
      accessibilityViewIsModal
      statusBarTranslucent
      testID={testID}
    >
      <View style={styles.root}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          disabled={!dismissOnBackdrop || !onRequestClose}
          onPress={onRequestClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: day.scrim }]}
        />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel}
            style={{
              // 92% of the window; with the keyboard open, no taller than what is left above it.
              maxHeight: fixed
                ? Math.min(
                    Math.round(windowHeight * 0.92),
                    Math.max(240, windowHeight - keyboard - insets.top - 8),
                  )
                : Math.round(windowHeight * 0.92),
              backgroundColor: frosted ? layered.sheetFill : day.surface,
              borderTopLeftRadius: dayRadii.sheet,
              borderTopRightRadius: dayRadii.sheet,
              paddingTop: theme.daylight.spacing.md,
              paddingHorizontal: fixed ? 0 : theme.daylight.spacing.md,
              paddingBottom: fixed ? 0 : Math.max(insets.bottom, theme.daylight.spacing.md),
              ...elevation.sheet,
            }}
          >
            {frosted ? (
              <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                testID="bottom-sheet-blur"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderTopLeftRadius: dayRadii.sheet,
                    borderTopRightRadius: dayRadii.sheet,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderBottomWidth: 0,
                    borderColor: layered.sheetBorder,
                  },
                ]}
              >
                <BlurView
                  intensity={layered.blurIntensity}
                  tint={layered.blurTint}
                  style={StyleSheet.absoluteFill}
                />
              </View>
            ) : null}
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="bottom-sheet-grab-handle"
              style={{
                alignSelf: 'center',
                width: 36,
                height: 5,
                borderRadius: 3,
                marginBottom: theme.daylight.spacing.sm,
                backgroundColor: day.circleRing,
              }}
            />
            {fixed ? (
              <>
                {header !== undefined ? (
                  <View
                    testID="bottom-sheet-header"
                    style={{
                      paddingHorizontal: sheetSide,
                      paddingBottom: theme.daylight.spacing.sm,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: layered.divider,
                    }}
                  >
                    {header}
                  </View>
                ) : null}
                <SheetScrollContext.Provider
                  value={(y) => scroller.current?.scrollTo({ y, animated: !reduceMotion })}
                >
                  <ScrollView
                    ref={scroller}
                    testID="bottom-sheet-scroll"
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    style={{ flexShrink: 1 }}
                    contentContainerStyle={{
                      gap: theme.daylight.spacing.md,
                      paddingHorizontal: sheetSide,
                      paddingTop: theme.daylight.spacing.md,
                      paddingBottom: theme.daylight.spacing.md,
                    }}
                  >
                    {children}
                  </ScrollView>
                </SheetScrollContext.Provider>
                {footer !== undefined ? (
                  <View
                    testID="bottom-sheet-footer"
                    style={{
                      paddingHorizontal: sheetSide,
                      paddingTop: theme.daylight.spacing.md,
                      paddingBottom:
                        keyboard > 0
                          ? theme.daylight.spacing.md
                          : Math.max(insets.bottom, theme.daylight.spacing.md),
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: layered.divider,
                    }}
                  >
                    {footer}
                  </View>
                ) : null}
              </>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                testID="bottom-sheet-content"
                // The scroll area reaches the edges of the sheet, so it can't cut a card's shadow.
                style={{ marginHorizontal: -theme.daylight.spacing.md }}
                contentContainerStyle={{
                  gap: theme.daylight.spacing.md,
                  paddingHorizontal: theme.daylight.spacing.md,
                  paddingBottom: theme.daylight.spacing.lg,
                }}
              >
                {children}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, justifyContent: 'flex-end' } });
