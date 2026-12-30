import { Redirect, Stack } from 'expo-router';
import { isFoodBuildEnabled } from '@/config/env';
import { routes } from '@/navigation';

export default function FoodLayout() {
  if (!isFoodBuildEnabled()) return <Redirect href={routes.app.life} />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'none',
        contentStyle: { backgroundColor: 'transparent' },
      }}
    />
  );
}
