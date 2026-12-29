import { useState } from 'react';
import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Banner, DayPressable, DayText } from '@/design-system/daylight';
import { APP_NAME } from '@/config/appName';
import { supportEmail } from '@/config/env';
import { Row, RowCard } from '@/features/workout/components/parts';
import { Page, Small } from '../components/Page';
import { mailLink } from '../logic/mail';
import { profileRoutes } from '../routes';

const topics = [
  { title: 'I have a question', icon: 'info', tone: 'accent' },
  { title: 'Something is broken', icon: 'alert', tone: 'accent' },
  { title: 'I have an idea', icon: 'sun', tone: 'success' },
] as const;

/** Writing to us, and the version. */
export function HelpScreen() {
  const router = useRouter();
  const address = supportEmail();
  const [failed, setFailed] = useState(false);
  const version = Constants.expoConfig?.version ?? '–';
  const write = async (topic: string) => {
    if (!address) return;
    setFailed(false);
    const system = `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Platform.Version}`;
    try {
      await Linking.openURL(mailLink(address, topic, version, system));
    } catch {
      setFailed(true);
    }
  };
  return (
    <Page title="Help and about" testID="profile-help">
      {address ? (
        <>
          <RowCard>
            {topics.map(({ title, icon, tone }, index) => (
              <Row
                key={title}
                icon={icon}
                tone={tone}
                title={title}
                last={index === topics.length - 1}
                onPress={() => void write(title)}
              />
            ))}
          </RowCard>
          <Small>
            Opens your mail app. We add only the app version and the version of your phone’s system.
          </Small>
          {failed ? (
            <Banner
              variant="error"
              alert
              message="We couldn’t open your mail app."
              detail={`Our address: ${address}`}
            />
          ) : null}
        </>
      ) : null}
      <RowCard>
        <Row icon="phone" tone="quiet" title="Version" value={`${APP_NAME} ${version}`} last />
      </RowCard>
      {/* Quiet on purpose. The free tools in POS ask that their license stays with the app. */}
      <DayPressable
        accessibilityRole="link"
        accessibilityLabel="Licenses"
        onPress={() => router.navigate(profileRoutes.licenses)}
        style={({ pressed }) => ({
          alignSelf: 'center',
          minHeight: 44,
          paddingHorizontal: 16,
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <DayText variant="caption" color="textSecondary">
          Licenses
        </DayText>
      </DayPressable>
    </Page>
  );
}
