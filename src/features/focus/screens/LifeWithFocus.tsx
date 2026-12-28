import type { ReactNode } from 'react';
import { StateCard } from '@/design-system/daylight';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { TabScreen } from '@/features/app-shell/TabScreen';
import { FocusCard } from '../components/FocusRows';

/** Life while Focus is on and Programs is off. */
export function LifeWithFocus({ soon, first }: { soon: string; first?: ReactNode }) {
  return (
    <TabScreen testID="life-screen" headerOrnament>
      <ShellHeader title="Life" />
      {first}
      <FocusCard />
      <StateCard tone="notice" icon="grid" title="Coming soon" body={soon} />
    </TabScreen>
  );
}
