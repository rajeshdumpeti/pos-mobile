import { Stack, useRouter } from 'expo-router';
import { View } from 'react-native';

import { StateCard } from '@/design-system/daylight';
import {
  NavigationRestoringScreen,
  resolveUnknownRouteDestination,
  useNavigationAccess,
} from '@/navigation';

export default function NotFoundRoute() {
  const access = useNavigationAccess();
  const router = useRouter();
  if (access === 'checking') return <NavigationRestoringScreen />;
  const destination = resolveUnknownRouteDestination(access);

  return (
    <>
      <Stack.Screen options={{ title: 'Not found', headerShown: true }} />
      <View style={{ flex: 1, justifyContent: 'center', padding: 22 }}>
        <StateCard
          tone="notice"
          title="This page is unavailable"
          body="Return to a safe POS starting point."
          actionLabel={access === 'signedIn' ? 'Return to POS' : 'Return to Welcome'}
          actionVariant="primary"
          onAction={() => router.replace(destination)}
        />
      </View>
    </>
  );
}
