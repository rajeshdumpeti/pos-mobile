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

import { BlurView } from 'expo-blur';

import { useTheme } from '@/design-system/theme';

import { useGlassBlur } from './GlassCard';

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
              maxHeight: Math.round(windowHeight * 0.92),
              backgroundColor: frosted ? layered.sheetFill : day.surface,
              borderTopLeftRadius: dayRadii.sheet,
              borderTopRightRadius: dayRadii.sheet,
              paddingTop: theme.daylight.spacing.md,
              paddingHorizontal: theme.daylight.spacing.md,
              paddingBottom: Math.max(insets.bottom, theme.daylight.spacing.md),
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
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                gap: theme.daylight.spacing.md,
                paddingBottom: theme.daylight.spacing.xs,
              }}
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
