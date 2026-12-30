import { useRouter } from 'expo-router';
import { isWorkoutBuildEnabled } from '@/config/env';
import { LegalLinkFailure, useLegalLinks } from '@/features/app-shell/LegalLinks';
import { Action, Row, RowCard } from '@/features/workout/components/parts';
import { Page } from '../components/Page';
import { profileRoutes } from '../routes';

/** Short facts, the two documents, and the way to leave for good. */
export function PrivacyScreen() {
  const router = useRouter();
  const links = useLegalLinks();
  return (
    <Page title="Privacy and data" testID="profile-privacy">
      <RowCard>
        <Row
          icon="mic"
          title="Your voice"
          line="Turned into text on your phone. We never keep the sound"
        />
        <Row
          icon="lock"
          tone="success"
          title="Your days"
          line="Kept with your account. Other users can’t see them"
        />
        <Row
          icon="user"
          title="About you"
          line="Height, weight and age, only if you gave them. Delete them in Profile, About you"
        />
        {isWorkoutBuildEnabled() ? (
          <Row
            icon="phone"
            title="This phone"
            line="A copy of your workout plan, until you log out"
          />
        ) : null}
        <Row icon="heart" title="Never sold" line="And never used for ads" last />
      </RowCard>
      {links.rows.length > 0 ? (
        <RowCard>
          {links.rows.map(({ label, url, icon }, index) => (
            <Row
              key={label}
              icon={icon}
              tone="quiet"
              title={label}
              last={index === links.rows.length - 1}
              onPress={() => void links.open(url)}
            />
          ))}
        </RowCard>
      ) : null}
      <LegalLinkFailure links={links} />
      <Action
        kind="danger"
        icon="trash"
        label="Delete my account"
        onPress={() => router.navigate(profileRoutes.remove)}
      />
    </Page>
  );
}
