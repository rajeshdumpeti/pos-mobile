import React, { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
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

import { useTheme } from '@/design-system/theme';

export type BottomSheetProps = {
  visible: boolean;
  /** Spoken name of the sheet. */
  accessibilityLabel: string;
  /** Hardware back and an optional backdrop tap. Omit to make the sheet non-dismissible. */
  onRequestClose?: () => void;
  dismissOnBackdrop?: boolean;
  /**
   * "current" is today's look and the default, so the Voice sheet is unchanged. "daylight" is the
   * Daylight Pro restyle (28 radius, grab handle, Pro scrim); Voice switches in RD-M3. Behavior is
   * identical in both.
   */
  look?: 'current' | 'daylight';
  children: ReactNode;
  testID?: string;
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
  look = 'current',
  children,
  testID,
}: BottomSheetProps) {
  const theme = useTheme();
  const daylight = look === 'daylight';
  const { colors: day, radii: dayRadii, elevation } = theme.daylight;
  const insets = useSafeAreaInsets();
  // A percentage has nothing to resolve against inside the keyboard-avoiding wrapper, so the
  // sheet could grow past the screen and clip its last button. Use the window height instead.
  const { height: windowHeight } = useWindowDimensions();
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
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: daylight ? day.scrim : theme.colors.modalScrim },
          ]}
        />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel}
            style={{
              maxHeight: Math.round(windowHeight * 0.92),
              backgroundColor: daylight ? day.surface : theme.colors.surfacePrimary,
              borderTopLeftRadius: daylight ? dayRadii.sheet : theme.radii.large,
              borderTopRightRadius: daylight ? dayRadii.sheet : theme.radii.large,
              paddingTop: theme.spacing.md,
              paddingHorizontal: theme.spacing.md,
              paddingBottom: Math.max(insets.bottom, theme.spacing.md),
              ...(daylight ? elevation.sheet : theme.shadows.elevated),
            }}
          >
            {daylight ? (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                testID="bottom-sheet-grab-handle"
                style={{
                  alignSelf: 'center',
                  width: 36,
                  height: 5,
                  borderRadius: 3,
                  marginBottom: theme.spacing.sm,
                  backgroundColor: day.circleRing,
                }}
              />
            ) : null}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xs }}
            >
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, justifyContent: 'flex-end' } });
