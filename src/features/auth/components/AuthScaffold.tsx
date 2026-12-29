import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DayText, RoundButton } from '@/design-system/daylight';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import type { SafeFallbackRoute } from '@/navigation/routes';
import { useSafeNavigation } from '@/navigation/useSafeNavigation';
import { AuthSun } from './AuthSun';

/** One login page: back and the small sun on top, the title, the content, quiet links at the foot. */
export function AuthScaffold({
  title,
  subtitle,
  sun,
  welcome = false,
  modal = false,
  children,
  footer,
  backFallback,
  onBack,
}: PropsWithChildren<{
  title: string;
  subtitle: ReactNode;
  /** How far the sun has come on this page, 0 to 1. */
  sun: number;
  welcome?: boolean;
  modal?: boolean;
  footer?: ReactNode;
  backFallback?: SafeFallbackRoute;
  onBack?: () => void;
}>) {
  const { backOrReplace, dismissOrReplace } = useSafeNavigation();
  const align = { textAlign: welcome ? 'center' : 'left' } as const;
  const heading = (
    <DayText accessibilityRole="header" variant={welcome ? 'display' : 'title'} style={align}>
      {title}
    </DayText>
  );
  const words = (
    <DayText variant="bodyLarge" color="textSecondary" style={align}>
      {subtitle}
    </DayText>
  );
  return (
    <SafeAreaView edges={['top', 'bottom']} testID="auth-scaffold" style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingBottom: 16 }}
        >
          <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', flexGrow: 1, gap: 20 }}>
            {welcome ? (
              <View style={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 32, gap: 12 }}>
                <Appear style={{ alignItems: 'center', marginBottom: 16 }}>
                  <AuthSun to={sun} from={0.1} width={190} />
                </Appear>
                <Appear order={1}>{heading}</Appear>
                <Appear order={2}>{words}</Appear>
              </View>
            ) : (
              <>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: 8,
                  }}
                >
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
                  <AuthSun to={sun} />
                </View>
                <Appear style={{ gap: 8 }}>
                  {heading}
                  {words}
                </Appear>
              </>
            )}
            {children}
            {footer ? (
              <View testID="auth-footer" style={{ marginTop: 'auto', paddingTop: 12, gap: 8 }}>
                {footer}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
