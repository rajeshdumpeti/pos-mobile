import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Action } from '@/features/workout/components/parts';
import { routes, useSafeNavigation } from '@/navigation';
import { GoneTiles } from '../components/GoneTiles';
import { OfflineBanner, Page, Small } from '../components/Page';
import { useDeletionSummary } from '../data/useProfile';
import { goneTiles } from '../logic/tiles';
import { profileRoutes } from '../routes';

/** Step one: what would be gone, in numbers. Nothing happens here yet. */
export function DeleteScreen() {
  const router = useRouter();
  const { backOrReplace } = useSafeNavigation();
  const { colors } = useTheme().daylight;
  const { summary, loading, offline, off } = useDeletionSummary();
  return (
    <Page title="Delete my account" testID="profile-delete">
      {offline ? <OfflineBanner>Deleting needs a connection.</OfflineBanner> : null}
      {off ? <Banner variant="error" message="This is not available right now." /> : null}
      <View style={{ gap: 5 }}>
        <DayText variant="title" accessibilityRole="header">
          All of this will be gone
        </DayText>
        <DayText color="textSecondary">You can’t bring it back later.</DayText>
      </View>
      {loading ? (
        <View style={{ minHeight: 216, justifyContent: 'center' }}>
          <ActivityIndicator accessibilityLabel="Counting" color={colors.accentStrong} />
        </View>
      ) : summary ? (
        <GoneTiles tiles={goneTiles(summary)} />
      ) : (
        // Without the numbers the person can still decide.
        <DayText>Your plans, workouts, water, food, focus time, reviews, name and email.</DayText>
      )}
      <Action
        kind="primary"
        label="Keep my account"
        onPress={() => backOrReplace(routes.app.index)}
      />
      <Action
        kind="danger"
        label="Continue"
        disabled={offline || off || loading}
        onPress={() => router.navigate(profileRoutes.removeConfirm)}
      />
      <Small>Only need a break? You can turn off notifications or log out instead.</Small>
    </Page>
  );
}
