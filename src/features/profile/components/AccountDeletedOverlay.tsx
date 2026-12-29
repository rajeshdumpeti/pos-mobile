import { useEffect, useState } from 'react';
import { AccessibilityInfo, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayText, Icon, ModalGlassField, useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { APP_NAME } from '@/config/appName';
import { isProfileBuildEnabled } from '@/config/env';
import { Action } from '@/features/workout/components/parts';
import { farewell, useFarewell } from '../data/farewell';
import type { Tile } from '../logic/tiles';
import { FLIGHT_MS, FLIGHT_STEP_MS, GoneTiles } from './GoneTiles';

const DELETING = 'Deleting your data';
const DELETED = 'Your account is deleted';

/**
 * Mounted once at the root, above everything. The session ends the moment the account is gone, so
 * the goodbye cannot live inside the signed-in app. Welcome is already waiting below it.
 */
export function AccountDeletedOverlay() {
  const tiles = useFarewell();
  return isProfileBuildEnabled() && tiles ? <Goodbye tiles={tiles} /> : null;
}

function Goodbye({ tiles }: { tiles: readonly Tile[] }) {
  const { daylight } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(
      () => setGone(true),
      reduced ? 900 : 700 + FLIGHT_MS + tiles.length * FLIGHT_STEP_MS,
    );
    // The page below belongs to nobody any more: Back does nothing here.
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      clearTimeout(timer);
      back.remove();
    };
  }, [reduced, tiles.length]);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(gone ? DELETED : DELETING);
  }, [gone]);
  return (
    <View
      accessibilityViewIsModal
      testID="account-deleted"
      style={[StyleSheet.absoluteFill, { zIndex: 10 }]}
    >
      <ModalGlassField>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: gone ? 'center' : 'flex-start',
            gap: 18,
            paddingHorizontal: daylight.spacing.screen,
            paddingTop: insets.top + (gone ? 24 : 64),
            paddingBottom: insets.bottom + 24,
          }}
        >
          {gone ? (
            <Animated.View
              entering={reduced ? undefined : FadeIn.duration(500)}
              style={{ alignItems: 'center', gap: 14 }}
            >
              <View
                style={{
                  width: 92,
                  height: 92,
                  borderRadius: 46,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: daylight.colors.successSoft,
                }}
              >
                <Icon name="check" size={42} strokeWidth={2.4} color="success" />
              </View>
              <Heading>{DELETED}</Heading>
              <DayText color="textSecondary" style={{ textAlign: 'center' }}>
                Nothing of yours is left on this phone or in the app. Safety copies on our side are
                gone within 30 days.
              </DayText>
              <DayText color="textSecondary" style={{ textAlign: 'center' }}>
                {`You get one short email about it. Thank you for trying ${APP_NAME}.`}
              </DayText>
              <View style={{ alignSelf: 'stretch', marginTop: 10 }}>
                <Action kind="primary" label="Done" onPress={farewell.end} />
              </View>
            </Animated.View>
          ) : (
            <>
              <Heading>{DELETING}</Heading>
              <GoneTiles tiles={tiles} flying />
            </>
          )}
        </ScrollView>
      </ModalGlassField>
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <DayText variant="title" accessibilityRole="header" style={{ textAlign: 'center', zIndex: 1 }}>
      {children}
    </DayText>
  );
}
