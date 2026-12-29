import { DayText } from '@/design-system/daylight';
import { APP_NAME } from '@/config/appName';
import { Row, RowCard } from '@/features/workout/components/parts';
import { Page } from '../components/Page';
import { licenses } from '../data/licenses';

/** The free tools inside the app. No thank-you page: their licenses ask to be named. */
export function LicensesScreen() {
  return (
    <Page title="Licenses" testID="profile-licenses">
      <DayText color="textSecondary">{`The tools inside ${APP_NAME}, and their licenses.`}</DayText>
      <RowCard>
        {licenses.map(({ name, license }, index) => (
          <Row key={name} title={name} line={license} last={index === licenses.length - 1} />
        ))}
      </RowCard>
    </Page>
  );
}
