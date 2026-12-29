import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Banner,
  DayScreen,
  DayText,
  ModalGlassField,
  RoundButton,
  SwitchRow,
  Toast,
  type DaylightIconName,
} from '@/design-system/daylight';
import { PageHeader, Tile, type Tone } from '@/features/workout/components/parts';
import { useTheme } from '@/design-system/theme';
import { routes, useSafeNavigation } from '@/navigation';

/** One short message at the bottom of a page. */
export function useSay() {
  const [said, setSaid] = useState<{ words: string; count: number }>();
  const [visible, setVisible] = useState(false);
  return {
    say: (words: string) => {
      setSaid((last) => ({ words, count: (last?.count ?? 0) + 1 }));
      setVisible(true);
    },
    toast: said ? (
      <Toast
        key={said.count}
        visible={visible}
        message={said.words}
        bottom={34}
        onDismiss={() => setVisible(false)}
      />
    ) : null,
  };
}

/**
 * Every Profile page. It has its own background, so a page that slides in covers the one below.
 */
export function Page({
  title,
  close = false,
  toast,
  testID,
  onShown,
  children,
}: {
  title: string;
  /** The first page is closed with an X, the others go back. */
  close?: boolean;
  toast?: ReactNode;
  testID?: string;
  onShown?: () => void;
  children: ReactNode;
}) {
  const { backOrReplace } = useSafeNavigation();
  const back = () => backOrReplace(routes.app.index);
  useFocusEffect(onShown ?? nothing);
  return (
    <ModalGlassField>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <DayScreen tabBar={false} testID={testID} overlay={toast}>
          {close ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
              <RoundButton icon="close" accessibilityLabel={`Close ${title}`} onPress={back} />
              <DayText
                variant="title"
                accessibilityRole="header"
                style={{ flex: 1, fontSize: 23, lineHeight: 28 }}
              >
                {title}
              </DayText>
            </View>
          ) : (
            <PageHeader title={title} onBack={back} />
          )}
          {children}
        </DayScreen>
      </KeyboardAvoidingView>
    </ModalGlassField>
  );
}
const nothing = () => undefined;

/** A switch with the picture tile the other rows have. */
export function SwitchLine({
  icon,
  tone,
  last = false,
  ...props
}: Parameters<typeof SwitchRow>[0] & { icon: DaylightIconName; tone?: Tone; last?: boolean }) {
  const { daylight } = useTheme();
  return (
    <View style={{ paddingHorizontal: 16 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 62,
          paddingVertical: 4,
        }}
      >
        <Tile icon={icon} tone={tone} />
        <View style={{ flex: 1 }}>
          <SwitchRow {...props} />
        </View>
      </View>
      {last ? null : <View style={{ height: 1, backgroundColor: daylight.layered.divider }} />}
    </View>
  );
}

export function OfflineBanner({ children }: { children: string }) {
  return <Banner variant="offline" message={`No internet. ${children}`} />;
}
export const CHANGE_LATER = 'You can change this when you are back online.';

/** A quiet line in the middle, under the buttons. */
export function Small({ children }: { children: string }) {
  return (
    <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
      {children}
    </DayText>
  );
}

/** The person's initials. Decorative: the name is always written next to it. */
export function Initials({ text, size }: { text: string; size: number }) {
  const { daylight } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: daylight.colors.dusk,
      }}
    >
      <DayText
        variant="heading"
        color="onDusk"
        maxFontSizeMultiplier={1.2}
        style={{ fontSize: size * 0.35, lineHeight: size * 0.44 }}
      >
        {text}
      </DayText>
    </View>
  );
}
