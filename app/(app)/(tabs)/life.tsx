import { isProgramsBuildEnabled } from '@/config/env';
import { ComingSoonScreen } from '@/features/app-shell/ShellScreens';
import { LifeWithPrograms } from '@/features/programs/screens/LifeWithPrograms';
const soon = 'Your life areas will live here: nutrition, workout, money, health and focus.';
export default function Life() {
  if (isProgramsBuildEnabled()) return <LifeWithPrograms soon={soon} />;
  return <ComingSoonScreen title="Life" icon="grid" body={soon} />;
}
