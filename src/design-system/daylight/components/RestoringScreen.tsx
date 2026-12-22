import React, { type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

<<<<<<< HEAD
=======
import { useTheme } from '@/design-system/theme';

>>>>>>> origin/develop
import { DayText } from './DayText';
import { SunArcMark } from './SunArcMark';

export type RestoringScreenProps = {
  /** The spoken name, for example "Restoring access". */
  accessibilityLabel: string;
  /** An optional visible line under the wordmark, for example "Preparing POS…". */
  text?: string;
  /** Skeleton shapes where the content will appear. Leave out for the launch look alone. */
  children?: ReactNode;
  testID?: string;
};

/**
 * A static screen for the moments before the app can draw real content: the launch background,
 * the sun mark and wordmark, and optional skeleton shapes. It never shows a spinner and never
 * moves, so it needs no Reduce Motion handling.
 */
export function RestoringScreen({
  accessibilityLabel,
  text,
  children,
  testID,
}: RestoringScreenProps) {
<<<<<<< HEAD
  return (
    <SafeAreaView edges={['top', 'bottom']} testID={testID} style={{ flex: 1 }}>
=======
  const { daylight } = useTheme();
  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      testID={testID}
      style={{ flex: 1, backgroundColor: daylight.colors.background }}
    >
>>>>>>> origin/develop
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        accessibilityLiveRegion="polite"
        style={{ flex: 1, paddingHorizontal: 22 }}
      >
        <View
          style={{
            alignItems: 'center',
            gap: 10,
            paddingTop: children ? 36 : 0,
            flex: children ? 0 : 1,
            justifyContent: children ? 'flex-start' : 'center',
          }}
        >
          <SunArcMark width={96} sunAt={0.5} />
          <DayText variant="heading">POS</DayText>
          {text ? (
            <DayText variant="caption" color="textSecondary">
              {text}
            </DayText>
          ) : null}
        </View>
        {children ? <View style={{ gap: 14, marginTop: 28 }}>{children}</View> : null}
      </View>
    </SafeAreaView>
  );
}
