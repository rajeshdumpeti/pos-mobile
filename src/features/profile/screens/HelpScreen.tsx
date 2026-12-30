import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Banner, DayPressable, DayText, Icon } from '@/design-system/daylight';
import { APP_NAME } from '@/config/appName';
import { supportEmail } from '@/config/env';
import { buildFeatures } from '@/features/onboarding/logic/features';
import { Row, RowCard, SectionTitle } from '@/features/workout/components/parts';
import { Page, Small } from '../components/Page';
import { mailLink } from '../logic/mail';
import { questionsFor } from '../logic/questions';
import { profileRoutes } from '../routes';

const topics = [
  { title: 'I have a question', icon: 'info', tone: 'accent' },
  { title: 'Something is broken', icon: 'alert', tone: 'accent' },
  { title: 'I have an idea', icon: 'sun', tone: 'success' },
] as const;

/** The tour again, common questions, writing to us, and the version. */
export function HelpScreen() {
  const router = useRouter();
  const address = supportEmail();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string>();
  const [questions] = useState(() => questionsFor(buildFeatures()));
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
      <RowCard>
        <Row
          icon="sunrise"
          title="Show me the tour again"
          line="How POS works, in a minute"
          last
          onPress={() => router.navigate(profileRoutes.tour)}
        />
      </RowCard>
      <SectionTitle title="Questions people ask" />
      <RowCard>
        {questions.map(({ ask, answer }, index) => {
          const shown = open === ask;
          const last = index === questions.length - 1;
          return (
            <View key={ask}>
              <Row
                title={ask}
                spoken={shown ? `${ask}, open` : `${ask}, closed`}
                trailing={
                  <Icon name={shown ? 'chevUp' : 'chevDown'} size={16} color="textSecondary" />
                }
                last={last || shown}
                onPress={() => setOpen(shown ? undefined : ask)}
              />
              {shown ? (
                <View
                  accessibilityLiveRegion="polite"
                  style={{ paddingHorizontal: 16, paddingBottom: 14 }}
                >
                  <DayText color="textSecondary">{answer}</DayText>
                </View>
              ) : null}
            </View>
          );
        })}
      </RowCard>
      {address ? (
        <>
          <SectionTitle title="Write to us" />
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
