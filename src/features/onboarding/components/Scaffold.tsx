import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, DayPressable, DayText, GlassCard, RoundButton } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Appear } from '@/features/workout/components/Appear';

/** One page: back, how far you are, one quiet way on, the content, and the buttons at the foot. */
export function Scaffold({
  page,
  title,
  line,
  eyebrow,
  centered = false,
  art,
  at,
  of,
  onBack,
  side,
  foot,
  children,
}: {
  /** The page's name. A new one starts at the top and is announced. */
  page: string;
  title: string;
  line?: string;
  eyebrow?: string;
  centered?: boolean;
  art?: ReactNode;
  at: number;
  of: number;
  onBack?: () => void;
  side?: { label: string; onPress: () => void; disabled?: boolean };
  foot: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useTheme().daylight;
  const scroll = useRef<ScrollView>(null);
  const spoken = `${title}. Page ${at} of ${of}`;
  useEffect(() => {
    scroll.current?.scrollTo?.({ y: 0, animated: false });
    AccessibilityInfo.announceForAccessibility?.(spoken);
    // Only when the page changes, not when its words do.
  }, [page]);
  const align = { textAlign: centered ? 'center' : 'left' } as const;
  return (
    <SafeAreaView edges={['top', 'bottom']} testID="onboarding-screen" style={{ flex: 1 }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 56,
            paddingHorizontal: 22,
            paddingTop: 8,
          }}
        >
          {onBack ? <RoundButton icon="back" accessibilityLabel="Back" onPress={onBack} /> : null}
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Page ${at} of ${of}`}
            accessibilityValue={{ min: 1, max: of, now: at }}
            style={{ flex: 1, flexDirection: 'row', gap: 4 }}
          >
            {Array.from({ length: of }, (_, index) => (
              <View
                key={index}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: index < at ? colors.accent : colors.circleRing,
                  // The pages ahead are quiet, but can be seen on every background.
                  opacity: index < at ? 1 : 0.35,
                }}
              />
            ))}
          </View>
          {side ? (
            <DayPressable
              accessibilityRole="button"
              accessibilityLabel={side.label}
              accessibilityState={{ disabled: Boolean(side.disabled) }}
              disabled={side.disabled}
              onPress={side.onPress}
              style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
            >
              <DayText variant="label" color="accentStrong" style={{ textAlign: 'right' }}>
                {side.label}
              </DayText>
            </DayPressable>
          ) : null}
        </View>
        <ScrollView
          ref={scroll}
          showsVerticalScrollIndicator={false}
          // Number pads have no Done key: scrolling closes them, and a button works at once.
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 22,
            paddingTop: 12,
            paddingBottom: 16,
          }}
        >
          <View key={page} style={{ flexGrow: 1, gap: 16 }}>
            <View
              style={
                centered
                  ? { flexGrow: 1, justifyContent: 'center', gap: 12, paddingVertical: 24 }
                  : { gap: 6 }
              }
            >
              {art ? <Appear style={{ alignItems: 'center', paddingTop: 12 }}>{art}</Appear> : null}
              <Appear order={1} style={{ gap: 6 }}>
                {eyebrow ? (
                  <DayText variant="caption" color="accentStrong">
                    {eyebrow}
                  </DayText>
                ) : null}
                <DayText
                  accessibilityRole="header"
                  variant={centered ? 'display' : 'title'}
                  style={align}
                >
                  {title}
                </DayText>
                {line ? (
                  <DayText variant="bodyLarge" color="textSecondary" style={align}>
                    {line}
                  </DayText>
                ) : null}
              </Appear>
            </View>
            {children}
          </View>
        </ScrollView>
        <View style={{ paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12, gap: 8 }}>
          {foot}
        </View>
      </View>
    </SafeAreaView>
  );
}

/** A card of an example day. It always says that it is one. */
export function ExampleCard({ children, order = 2 }: { children: ReactNode; order?: number }) {
  const { colors } = useTheme().daylight;
  return (
    <Appear order={order}>
      <GlassCard radius={26} style={{ padding: 16, gap: 12 }}>
        <View
          style={{
            alignSelf: 'flex-start',
            borderRadius: 10,
            paddingHorizontal: 9,
            paddingVertical: 3,
            backgroundColor: colors.surfaceMuted,
          }}
        >
          <DayText variant="caption" color="textSecondary">
            Example
          </DayText>
        </View>
        {children}
      </GlassCard>
    </Appear>
  );
}

/** What just happened, said kindly. */
export function Said({ words, more }: { words: string; more?: string }) {
  return (
    <Appear key={words}>
      <View accessibilityLiveRegion="polite">
        <Banner variant="success" message={words} detail={more} />
      </View>
    </Appear>
  );
}

export function Hint({ children }: { children: string }) {
  return (
    <DayText variant="label" color="textSecondary" style={{ textAlign: 'center' }}>
      {children}
    </DayText>
  );
}
