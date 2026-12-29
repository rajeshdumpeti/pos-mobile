import { useRouter } from 'expo-router';
import type { PlanContext } from '@/features/plan/calendar';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, DayText, RoundButton } from '@/design-system/daylight';
import { routes, useSafeNavigation } from '@/navigation';
import type { PlanningFailure } from './failure';
export function PlanItemPage({
  title,
  busy = false,
  children,
  footer,
  overlay,
  context,
  closeButton = false,
  trailing,
}: {
  title: string;
  busy?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  /** Drawn over the page, for example a toast. */
  overlay?: ReactNode;
  context?: PlanContext;
  /** A round X instead of the back arrow (the New item and Edit item screens). */
  closeButton?: boolean;
  /** A control on the right of the header, for example Edit. */
  trailing?: ReactNode;
}) {
  const navigation = useSafeNavigation(),
    router = useRouter(),
    { fontScale } = useWindowDimensions();
  // With very large text the header scrolls with the form, so the fields keep the screen.
  const scrollsWithContent = fontScale > 1.4;
  const header = (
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
        icon={closeButton ? 'close' : 'back'}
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
        variant="title"
        accessibilityRole="header"
        style={{ flex: 1, fontSize: 23, lineHeight: 28 }}
      >
        {title}
      </DayText>
      {trailing}
    </View>
  );
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scrollsWithContent ? null : header}
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 24, gap: 18 }}
        >
          {scrollsWithContent ? header : null}
          {children}
        </ScrollView>
        {footer ? (
          <View
            style={{
              paddingHorizontal: 22,
              paddingTop: 10,
              paddingBottom: 16,
            }}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
      {overlay}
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
