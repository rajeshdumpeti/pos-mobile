import { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DayText, RoundButton, SunArcMark } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes } from '@/navigation/routes';
import type { SafeFallbackRoute } from '@/navigation/routes';
import { useSafeNavigation } from '@/navigation/useSafeNavigation';
import { AuthEntrance } from './AuthEntrance';

export function AuthScaffold({
  title,
  subtitle,
  mark = false,
  welcome = false,
  modal = false,
  children,
  footer,
  backFallback,
  onBack,
}: PropsWithChildren<{
  title: string;
  subtitle: string;
  /** Draws the sun and arch (decorative) above the title. */
  mark?: boolean;
  welcome?: boolean;
  modal?: boolean;
  footer?: ReactNode;
  backFallback?: SafeFallbackRoute;
  onBack?: () => void;
}>) {
  const { daylight } = useTheme();
  const { backOrReplace, dismissOrReplace } = useSafeNavigation();
  const centered = mark || welcome;
  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      testID="auth-scaffold"
      style={{ flex: 1, backgroundColor: daylight.colors.background }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingBottom: 16 }}
        >
          <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', flexGrow: 1, gap: 22 }}>
            {!welcome && (
              <View style={{ alignSelf: modal ? 'flex-end' : 'flex-start', paddingTop: 8 }}>
                <RoundButton
                  icon={modal ? 'close' : 'back'}
                  tone={modal ? 'soft' : 'outlined'}
                  accessibilityLabel={modal ? 'Close' : 'Back'}
                  onPress={() => {
                    onBack?.();
                    const fallback =
                      backFallback ?? (modal ? routes.auth.signIn : routes.auth.welcome);
                    if (modal) dismissOrReplace(fallback);
                    else backOrReplace(fallback);
                  }}
                />
              </View>
            )}
            <AuthEntrance>
              <View style={{ gap: 22, paddingTop: welcome ? 40 : 0 }}>
                {welcome && (
                  <DayText variant="overline" color="accentStrong" style={{ textAlign: 'center' }}>
                    PERSONAL OPERATING SYSTEM
                  </DayText>
                )}
                {mark && (
                  <AuthEntrance artwork>
                    <View style={{ alignItems: 'center' }}>
                      <SunArcMark width={welcome ? 190 : 110} testID="auth-mark" />
                    </View>
                  </AuthEntrance>
                )}
                <View style={{ gap: 10 }}>
                  <DayText
                    accessibilityRole="header"
                    variant={welcome ? 'display' : 'title'}
                    style={{ textAlign: centered ? 'center' : 'left' }}
                  >
                    {title}
                  </DayText>
                  <DayText
                    variant="bodyLarge"
                    color="textSecondary"
                    style={{ textAlign: centered ? 'center' : 'left' }}
                  >
                    {subtitle}
                  </DayText>
                </View>
                {children}
              </View>
            </AuthEntrance>
            {footer && (
              <View testID="auth-footer" style={{ marginTop: 'auto', paddingTop: 22, gap: 10 }}>
                {footer}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
