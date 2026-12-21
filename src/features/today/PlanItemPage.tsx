import { useRouter } from 'expo-router';
import type { PlanContext } from '@/features/plan/calendar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, DayText, RoundButton } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes, useSafeNavigation } from '@/navigation';
import type { PlanningFailure } from './failure';
export function PlanItemPage({
  title,
  busy = false,
  children,
  footer,
  context,
}: {
  title: string;
  busy?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  context?: PlanContext;
}) {
  const { daylight } = useTheme(),
    navigation = useSafeNavigation(),
    router = useRouter();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: daylight.colors.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          collapsable={false}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 22,
            paddingTop: 8,
            paddingBottom: 12,
          }}
        >
          <RoundButton
            icon="back"
            accessibilityLabel={`Back from ${title}`}
            disabled={busy}
            onPress={() => {
              if (context && !router.canGoBack())
                router.replace({
                  pathname: routes.app.plan,
                  params: { selectedDate: context.selectedDate },
                });
              else navigation.backOrReplace(routes.app.index);
            }}
          />
          <DayText
            variant="heading"
            accessibilityRole="header"
            style={{ flex: 1, textAlign: 'center' }}
          >
            {title}
          </DayText>
          <View style={{ width: 44 }} />
        </View>
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 24, gap: 18 }}
        >
          {children}
        </ScrollView>
        {footer ? (
          <View
            style={{
              paddingHorizontal: 22,
              paddingTop: 10,
              paddingBottom: 16,
              backgroundColor: daylight.colors.background,
            }}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function FailureNotice({ failure }: { failure: PlanningFailure | undefined }) {
  if (!failure) return null;
  return (
    <View accessibilityLiveRegion="assertive" style={{ gap: 6 }}>
      <Banner
        variant="error"
        alert
        announce={false}
        message={failure.message}
        detail={failure.requestId ? `Support ID: ${failure.requestId}` : undefined}
      />
      {failure.retryAfterSeconds ? (
        <DayText color="textSecondary">
          Wait at least {failure.retryAfterSeconds} seconds before retrying.
        </DayText>
      ) : null}
    </View>
  );
}
