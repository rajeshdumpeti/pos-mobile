import { useState } from 'react';
import { DayText, GlassCard, SegmentedControl } from '@/design-system/daylight';
import { isWaterBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { usePlanning } from '@/features/today/PlanningProvider';
import { useWaterPreferences } from '@/features/water/data/preferences';
import { RowCard, SectionTitle } from '@/features/workout/components/parts';
import { defaultWeightUnit, loadLabel } from '@/features/workout/logic/units';
import type { WeightUnit } from '@/features/workout/types';
import { LookPicker } from '../components/LookPicker';
import { CHANGE_LATER, OfflineBanner, Page, SwitchLine, useSay } from '../components/Page';
import { useProfile, useProfileActions } from '../data/useProfile';

const EXAMPLE_GRAMS = 42_500;

/** How the app looks and counts. */
export function AppSettingsScreen() {
  const { say, toast } = useSay();
  return (
    <Page title="App settings" toast={toast} testID="profile-app">
      <SectionTitle title="Look" />
      <LookPicker />
      {isWorkoutBuildEnabled() ? <Weight say={say} /> : null}
      {isWaterBuildEnabled() ? <WaterOnToday say={say} /> : null}
    </Page>
  );
}

function Weight({ say }: { say: (words: string) => void }) {
  const { profile, offline } = useProfile();
  const { change, mounted } = useProfileActions();
  const [wanted, setWanted] = useState<WeightUnit>();
  const unit = wanted ?? profile?.weight_unit ?? defaultWeightUnit();
  const choose = async (next: WeightUnit) => {
    if (next === unit || wanted) return;
    setWanted(next);
    const problem = await change({ weight_unit: next });
    if (!mounted()) return;
    setWanted(undefined);
    if (problem) say(problem.message);
  };
  return (
    <>
      <SectionTitle title="Weight" />
      {offline ? <OfflineBanner>{CHANGE_LATER}</OfflineBanner> : null}
      <GlassCard radius={24} style={{ padding: 16, gap: 12 }}>
        <SegmentedControl
          options={[
            { key: 'kg', label: 'Kilograms' },
            { key: 'lb', label: 'Pounds' },
          ]}
          selectedKey={unit}
          disabled={offline || !profile}
          onSelect={(next) => void choose(next)}
        />
        <DayText variant="cardTitle" accessibilityLiveRegion="polite">
          {loadLabel(EXAMPLE_GRAMS, unit)}
        </DayText>
        <DayText variant="support" color="textSecondary">
          Only the way it is shown. Your records stay the same.
        </DayText>
      </GlassCard>
    </>
  );
}

function WaterOnToday({ say }: { say: (words: string) => void }) {
  const { account } = usePlanning();
  const { ready, hidden, change } = useWaterPreferences(account);
  if (!ready) return null;
  return (
    <>
      <SectionTitle title="More" />
      <RowCard>
        <SwitchLine
          icon="drop"
          tone="success"
          label="Water on Today"
          caption="Your eight glasses"
          value={!hidden}
          onChange={(on) => {
            change({ hidden: !on });
            say(on ? 'Water is back on Today' : 'Hidden. Your glasses are kept');
          }}
          last
        />
      </RowCard>
    </>
  );
}
