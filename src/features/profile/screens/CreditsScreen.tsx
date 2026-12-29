import { DayText } from '@/design-system/daylight';
import { APP_NAME } from '@/config/appName';
import { Row, RowCard } from '@/features/workout/components/parts';
import { Page } from '../components/Page';
import { credits } from '../data/credits';

/** Everyone whose work is inside the app. */
export function CreditsScreen() {
  return (
    <Page title="Credits" testID="profile-credits">
      <DayText color="textSecondary">
        {`${APP_NAME} stands on the work of many people. Thank you.`}
      </DayText>
      <RowCard>
        {credits.map(({ name, license }, index) => (
          <Row key={name} title={name} line={license} last={index === credits.length - 1} />
        ))}
      </RowCard>
    </Page>
  );
}
