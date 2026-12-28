import type { ReactNode } from 'react';
import { StateCard } from '@/design-system/daylight';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { TabScreen } from '@/features/app-shell/TabScreen';
import { LifeProgramsCard } from '../components/ProgramCards';

/** Life while Programs is on: Programs first, then what is still to come. */
export function LifeWithPrograms({ soon, first }: { soon: string; first?: ReactNode }) {
  return (
    <TabScreen testID="life-screen" headerOrnament>
      <ShellHeader title="Life" />
      {first}
      <LifeProgramsCard />
      <StateCard tone="notice" icon="grid" title="Coming soon" body={soon} />
    </TabScreen>
  );
}
